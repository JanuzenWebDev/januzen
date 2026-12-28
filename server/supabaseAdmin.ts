import { createClient, SupabaseClient, User as SupabaseAuthUser } from "@supabase/supabase-js";
import { createRemoteJWKSet, jwtVerify, decodeProtectedHeader, JWTPayload } from "jose";
import { normalizePhoneE164 } from "../src/utils/phone";

export interface VerifiedSupabaseIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  phone: string;
  phoneVerified: boolean;
  name: string;
  picture: string;
  providers: string[];
  rawClaims: JWTPayload;
}

const getSupabaseUrl = (): string =>
  (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");

const getSupabasePublishableKey = (): string =>
  (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim();

const getSupabaseSecretKey = (): string =>
  (process.env.SUPABASE_SECRET_KEY || "").trim();

const getSupabaseJwksUrl = (): string => {
  const explicit = (process.env.SUPABASE_JWKS_URL || "").trim();
  if (explicit) return explicit;
  const base = getSupabaseUrl();
  return base ? `${base}/auth/v1/.well-known/jwks.json` : "";
};

let jwksInstance: ReturnType<typeof createRemoteJWKSet> | null = null;
let cachedJwksUrl = "";
let adminClient: SupabaseClient | null = null;
let cachedAdminKey = "";

function getJwks(): ReturnType<typeof createRemoteJWKSet> | null {
  const url = getSupabaseJwksUrl();
  if (!url) return null;
  if (!jwksInstance || cachedJwksUrl !== url) {
    jwksInstance = createRemoteJWKSet(new URL(url));
    cachedJwksUrl = url;
  }
  return jwksInstance;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabaseSecretKey();
  if (!url || !key) return null;
  if (!adminClient || cachedAdminKey !== `${url}::${key.slice(0, 8)}`) {
    adminClient = createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
    cachedAdminKey = `${url}::${key.slice(0, 8)}`;
  }
  return adminClient;
}

export function isSupabaseAuthConfigured(): boolean {
  return Boolean(getSupabaseUrl() && (getSupabaseJwksUrl() || getSupabaseSecretKey() || getSupabasePublishableKey()));
}

export function hasSupabaseSecretKey(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseSecretKey());
}

export function getSupabaseAuthConfigInfo() {
  return {
    configured: isSupabaseAuthConfigured(),
    jwksConfigured: Boolean(getSupabaseJwksUrl()),
    adminKeyConfigured: hasSupabaseSecretKey(),
  };
}

function extractProvidersFromClaims(claims: any, adminUser?: SupabaseAuthUser | null): string[] {
  const providers = new Set<string>();

  const appMeta = adminUser?.app_metadata || claims?.app_metadata;
  if (appMeta && typeof appMeta === "object") {
    if (typeof appMeta.provider === "string" && appMeta.provider) {
      providers.add(appMeta.provider);
    }
    if (Array.isArray(appMeta.providers)) {
      for (const p of appMeta.providers) {
        if (typeof p === "string" && p) providers.add(p);
      }
    }
  }

  if (Array.isArray(adminUser?.identities)) {
    for (const id of adminUser.identities) {
      if (typeof id?.provider === "string" && id.provider) {
        providers.add(id.provider);
      }
    }
  }

  if (Array.isArray(claims?.amr)) {
    for (const entry of claims.amr) {
      if (typeof entry?.method === "string" && entry.method) {
        if (entry.method === "otp" && claims?.phone) providers.add("phone");
        else if (entry.method === "password") providers.add("email");
        else if (entry.method === "oauth") providers.add("oauth");
      }
    }
  }

  return Array.from(providers);
}

/**
 * Fetches the authoritative Supabase Auth user record using the server-only secret key.
 */
export async function getSupabaseAuthUser(supabaseUid: string): Promise<SupabaseAuthUser | null> {
  const client = getSupabaseAdminClient();
  if (!client || !supabaseUid) return null;
  try {
    const { data, error } = await client.auth.admin.getUserById(supabaseUid);
    if (error || !data?.user) return null;
    return data.user;
  } catch {
    return null;
  }
}

/**
 * Verifies a Supabase access token (JWT) server-side using JWKS (asymmetric keys)
 * and falls back to Supabase Auth's getUser(token) API only for legacy HS256 projects.
 *
 * Security guarantees:
 * - Never trusts frontend-supplied UID, email, phone, phoneVerified, or role.
 * - Never trusts client-editable user_metadata for verification status or roles.
 * - Validates issuer and audience against configured SUPABASE_URL.
 * - Confirms phone_confirmed_at via Admin API when SUPABASE_SECRET_KEY is present.
 */
export async function verifySupabaseAccessToken(
  token: string
): Promise<VerifiedSupabaseIdentity> {
  if (!isSupabaseAuthConfigured()) {
    const err: any = new Error("Supabase Authentication is not configured on the server.");
    err.code = "SUPABASE_NOT_CONFIGURED";
    throw err;
  }

  const cleanToken = String(token || "").trim();
  if (!cleanToken) {
    const err: any = new Error("Missing Supabase access token.");
    err.code = "AUTH_TOKEN_MISSING";
    throw err;
  }

  const supabaseUrl = getSupabaseUrl();
  const expectedIssuer = supabaseUrl ? `${supabaseUrl}/auth/v1` : undefined;

  let headerAlg = "";
  try {
    const header = decodeProtectedHeader(cleanToken);
    headerAlg = String(header.alg || "");
  } catch {
    const err: any = new Error("Malformed authentication token.");
    err.code = "AUTH_TOKEN_INVALID";
    throw err;
  }

  let claims: JWTPayload | null = null;
  let adminUser: SupabaseAuthUser | null = null;

  // Prefer cryptographic JWKS verification for asymmetric Supabase JWTs (ES256 / RS256 / etc.)
  const jwks = getJwks();
  if (jwks && headerAlg && headerAlg !== "HS256" && headerAlg !== "none") {
    const { payload } = await jwtVerify(cleanToken, jwks, {
      ...(expectedIssuer ? { issuer: expectedIssuer } : {}),
      audience: "authenticated",
    });
    claims = payload;
  } else {
    // Reject unsigned tokens outright
    if (!headerAlg || headerAlg === "none") {
      const err: any = new Error("Unsigned token rejected.");
      err.code = "AUTH_TOKEN_INVALID";
      throw err;
    }

    // Legacy HS256 Supabase tokens: verify authoritatively with Supabase Auth API
    const verifierClient =
      getSupabaseAdminClient() ||
      (supabaseUrl && getSupabasePublishableKey()
        ? createClient(supabaseUrl, getSupabasePublishableKey(), {
            auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
          })
        : null);

    if (!verifierClient) {
      const err: any = new Error("Supabase JWKS verification requires asymmetric signing keys or SUPABASE_SECRET_KEY.");
      err.code = "AUTH_TOKEN_INVALID";
      throw err;
    }

    const { data, error } = await verifierClient.auth.getUser(cleanToken);
    if (error || !data?.user?.id) {
      const err: any = new Error("Invalid or expired Supabase session.");
      err.code = "AUTH_TOKEN_INVALID";
      throw err;
    }

    adminUser = data.user;
    claims = {
      sub: data.user.id,
      email: data.user.email,
      phone: data.user.phone,
      aud: "authenticated",
      app_metadata: data.user.app_metadata,
      user_metadata: data.user.user_metadata,
    } as JWTPayload;
  }

  const sub = typeof claims.sub === "string" ? claims.sub.trim() : "";
  if (!sub) {
    const err: any = new Error("Token is missing subject identifier.");
    err.code = "AUTH_TOKEN_INVALID";
    throw err;
  }

  // Enrich with authoritative Supabase Auth record when secret key is configured
  // (guarantees phone_confirmed_at and email_confirmed_at are strictly server-verified)
  if (!adminUser && hasSupabaseSecretKey()) {
    adminUser = await getSupabaseAuthUser(sub);
  }

  if (adminUser && adminUser.banned_until && new Date(adminUser.banned_until).getTime() > Date.now()) {
    const err: any = new Error("This account has been disabled.");
    err.code = "ACCOUNT_SUSPENDED";
    throw err;
  }

  const rawEmail =
    typeof adminUser?.email === "string"
      ? adminUser.email
      : typeof claims.email === "string"
      ? claims.email
      : "";
  const email = rawEmail.toLowerCase().trim();

  const emailVerified = adminUser
    ? Boolean(adminUser.email_confirmed_at)
    : Boolean(
        claims.email_confirmed_at ||
          (claims.app_metadata as any)?.provider === "google"
      );

  // Authoritative phone verification check:
  // - With Admin API: ONLY trust user.phone when user.phone_confirmed_at is set.
  // - Without Admin API (JWKS-only): GoTrue writes confirmed phone to top-level `claims.phone`
  //   (pending unverified changes remain in `phone_change` inside GoTrue DB, never in `claims.phone`).
  let verifiedPhone = "";
  let phoneVerified = false;
  if (adminUser) {
    if (adminUser.phone && adminUser.phone_confirmed_at) {
      const normalized = normalizePhoneE164(adminUser.phone);
      if (normalized) {
        verifiedPhone = normalized;
        phoneVerified = true;
      }
    }
  } else if (typeof claims.phone === "string" && claims.phone.trim()) {
    const normalized = normalizePhoneE164(claims.phone);
    if (normalized) {
      verifiedPhone = normalized;
      phoneVerified = true;
    }
  }

  const meta = (adminUser?.user_metadata || claims.user_metadata || {}) as Record<string, any>;
  const nameCandidate =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    "";
  const pictureCandidate =
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    "";

  return {
    sub,
    email,
    emailVerified,
    phone: verifiedPhone,
    phoneVerified,
    name: nameCandidate.trim().slice(0, 100),
    picture: /^https?:\/\//i.test(pictureCandidate) ? pictureCandidate : "",
    providers: extractProvidersFromClaims(claims, adminUser),
    rawClaims: claims,
  };
}

/**
 * Revokes all active sessions for a Supabase user globally (e.g., on admin demotion or suspension).
 */
export async function revokeSupabaseUserSessions(supabaseUid: string): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client || !supabaseUid) return false;
  try {
    const { error } = await client.auth.admin.signOut(supabaseUid, "global");
    if (error) {
      console.error("[SUPABASE ADMIN] Failed to revoke sessions:", error.message);
      return false;
    }
    return true;
  } catch (err: any) {
    console.error("[SUPABASE ADMIN] Failed to revoke sessions:", err?.message || err);
    return false;
  }
}
