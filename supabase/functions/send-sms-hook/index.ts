// Supabase Edge Function: Custom Send SMS Hook (MSG91 Delivery Only)
//
// Architecture:
//   1. Supabase Auth generates, stores, rate-limits, and verifies the OTP.
//   2. Supabase calls this Edge Function over HTTPS with a Standard Webhooks signature.
//   3. This function verifies the webhook signature, extracts `user.phone` and `sms.otp`,
//      and forwards ONLY delivery to MSG91's Flow API.
//
// Required Edge Function Secrets (configure via `supabase secrets set ...`):
//   - MSG91_AUTH_KEY        : Your MSG91 API Auth Key
//   - MSG91_TEMPLATE_ID     : Your approved DLT/MSG91 Flow Template ID (must include OTP variable)
//   - MSG91_SENDER_ID       : Your approved 6-char MSG91 Sender ID (e.g. JANUZN)
//   - SEND_SMS_HOOK_SECRET  : The Standard Webhooks secret from Supabase Dashboard -> Auth -> Hooks
//
// Deploy:
//   supabase functions deploy send-sms-hook --no-verify-jwt

const WEBHOOK_TOLERANCE_SECONDS = 300; // 5 minutes replay protection

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

async function verifyStandardWebhookSignature(
  rawBody: string,
  headers: Headers,
  secret: string
): Promise<boolean> {
  const webhookId = headers.get("webhook-id") || "";
  const webhookTimestamp = headers.get("webhook-timestamp") || "";
  const webhookSignature = headers.get("webhook-signature") || "";

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    return false;
  }

  const tsNum = Number(webhookTimestamp);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > WEBHOOK_TOLERANCE_SECONDS) {
    return false;
  }

  // Supabase hook secrets are formatted as "v1,whsec_<base64>" or "whsec_<base64>"
  const stripped = secret.replace(/^v1,/, "").replace(/^whsec_/, "").trim();
  if (!stripped) return false;

  const keyBytes = base64ToBytes(stripped);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signedPayload = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const signatureBytes = new Uint8Array(
    await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(signedPayload))
  );
  const expectedBase64 = bytesToBase64(signatureBytes);

  // Header may contain multiple space-delimited signatures like "v1,<sig1> v1,<sig2>"
  const candidates = webhookSignature.split(" ");
  for (const candidate of candidates) {
    const [version, sig] = candidate.split(",", 2);
    if (version === "v1" && sig && timingSafeEqual(sig, expectedBase64)) {
      return true;
    }
  }
  return false;
}

function normalizeMsg91Mobile(rawPhone: string): string {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: { message: "Method not allowed" } }, 405);
  }

  const hookSecret = (Deno.env.get("SEND_SMS_HOOK_SECRET") || "").trim();
  const msg91AuthKey = (Deno.env.get("MSG91_AUTH_KEY") || "").trim();
  const msg91TemplateId = (Deno.env.get("MSG91_TEMPLATE_ID") || "").trim();
  const msg91SenderId = (Deno.env.get("MSG91_SENDER_ID") || "").trim();

  if (!hookSecret || !msg91AuthKey || !msg91TemplateId || !msg91SenderId) {
    console.error("[SEND-SMS-HOOK] Missing required Edge Function secrets.");
    return jsonResponse(
      { error: { message: "SMS hook secrets are not fully configured." } },
      500
    );
  }

  const rawBody = await req.text();

  let signatureValid = false;
  try {
    signatureValid = await verifyStandardWebhookSignature(rawBody, req.headers, hookSecret);
  } catch (err) {
    console.error("[SEND-SMS-HOOK] Signature verification error:", err);
    signatureValid = false;
  }

  if (!signatureValid) {
    return jsonResponse({ error: { message: "Invalid webhook signature." } }, 401);
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: { message: "Invalid JSON payload." } }, 400);
  }

  const rawPhone = String(payload?.user?.phone || "");
  const otp = String(payload?.sms?.otp || "").trim();

  const mobiles = normalizeMsg91Mobile(rawPhone);
  if (!mobiles || mobiles.length < 10 || mobiles.length > 15) {
    return jsonResponse({ error: { message: "Invalid recipient phone number." } }, 400);
  }
  if (!otp || !/^\d{4,8}$/.test(otp)) {
    return jsonResponse({ error: { message: "Invalid OTP payload from Supabase Auth." } }, 400);
  }

  // Forward Supabase-generated OTP strictly to MSG91 Flow API for SMS delivery
  try {
    const msg91Response = await fetch("https://control.msg91.com/api/v5/flow/", {
      method: "POST",
      headers: {
        authkey: msg91AuthKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        template_id: msg91TemplateId,
        sender: msg91SenderId,
        short_url: "0",
        recipients: [
          {
            mobiles,
            otp,
            var: otp,
          },
        ],
      }),
    });

    const responseText = await msg91Response.text();
    let parsedResp: any = {};
    try {
      parsedResp = JSON.parse(responseText);
    } catch {
      parsedResp = {};
    }

    if (!msg91Response.ok || parsedResp?.type === "error") {
      console.error("[SEND-SMS-HOOK] MSG91 delivery failed:", msg91Response.status, responseText);
      return jsonResponse(
        {
          error: {
            message: parsedResp?.message || "MSG91 failed to deliver the OTP SMS.",
          },
        },
        502
      );
    }

    // Supabase expects an empty 200 JSON object on success
    return jsonResponse({}, 200);
  } catch (err: any) {
    console.error("[SEND-SMS-HOOK] MSG91 request error:", err?.message || err);
    return jsonResponse(
      { error: { message: "Unable to reach SMS gateway." } },
      502
    );
  }
});
