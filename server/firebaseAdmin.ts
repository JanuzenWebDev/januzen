import { initializeApp, getApps, getApp, cert, App } from "firebase-admin/app";
import { getAuth, DecodedIdToken, UserRecord } from "firebase-admin/auth";

let adminApp: App | null = null;
let initAttempted = false;
let hasServiceAccountCreds = false;
let configuredProjectId = "";

function parsePrivateKey(raw?: string): string {
  if (!raw) return "";
  return raw.replace(/\\n/g, "\n").replace(/^["']|["']$/g, "");
}

function initFirebaseAdmin(): App | null {
  if (initAttempted) return adminApp;
  initAttempted = true;

  if (getApps().length > 0) {
    adminApp = getApp();
    configuredProjectId = String((adminApp.options as any)?.projectId || process.env.FIREBASE_PROJECT_ID || "").trim();
    hasServiceAccountCreds = !!(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS
    );
    return adminApp;
  }

  // Option 1: Full service account JSON in env var
  const saJsonRaw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (saJsonRaw) {
    try {
      const parsed = JSON.parse(saJsonRaw);
      if (parsed.private_key) {
        parsed.private_key = parsePrivateKey(parsed.private_key);
      }
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        adminApp = initializeApp({
          credential: cert(parsed),
          projectId: parsed.project_id,
        });
        configuredProjectId = parsed.project_id;
        hasServiceAccountCreds = true;
        console.log("[FIREBASE ADMIN] Initialized via FIREBASE_SERVICE_ACCOUNT_JSON.");
        return adminApp;
      }
    } catch (err: any) {
      console.error("[FIREBASE ADMIN] Invalid FIREBASE_SERVICE_ACCOUNT_JSON:", err?.message || err);
    }
  }

  // Option 2: Individual env vars (recommended for Render / Cloud Run / .env)
  const projectId = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const privateKey = parsePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (projectId && clientEmail && privateKey) {
    try {
      adminApp = initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
        projectId,
      });
      configuredProjectId = projectId;
      hasServiceAccountCreds = true;
      console.log("[FIREBASE ADMIN] Initialized via FIREBASE_PROJECT_ID/CLIENT_EMAIL/PRIVATE_KEY.");
      return adminApp;
    } catch (err: any) {
      console.error("[FIREBASE ADMIN] Failed to initialize with service account env vars:", err?.message || err);
    }
  }

  // Option 3: Application Default Credentials or projectId-only verification
  // (verifyIdToken(token, false) verifies JWT signature against Google public keys with no IAM needed)
  if (projectId) {
    try {
      adminApp = initializeApp({ projectId });
      configuredProjectId = projectId;
      hasServiceAccountCreds = !!process.env.GOOGLE_APPLICATION_CREDENTIALS;
      console.log(
        `[FIREBASE ADMIN] Initialized for project "${projectId}" (IAM creds: ${hasServiceAccountCreds ? "present" : "token-verification-only"}).`
      );
      return adminApp;
    } catch (err: any) {
      console.error("[FIREBASE ADMIN] Failed to initialize with projectId:", err?.message || err);
    }
  }

  console.warn(
    "[FIREBASE ADMIN] Not configured. Set FIREBASE_PROJECT_ID (and FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY or FIREBASE_SERVICE_ACCOUNT_JSON) to enable Firebase ID token verification."
  );
  return null;
}

export function isFirebaseAdminConfigured(): boolean {
  return !!initFirebaseAdmin();
}

export function hasFirebaseIamCredentials(): boolean {
  initFirebaseAdmin();
  return hasServiceAccountCreds;
}

export function getFirebaseProjectId(): string {
  initFirebaseAdmin();
  return configuredProjectId;
}

/**
 * Verifies a Firebase ID token server-side.
 * Uses revocation checking automatically when service-account/IAM credentials are available.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
  checkRevoked?: boolean
): Promise<DecodedIdToken> {
  const app = initFirebaseAdmin();
  if (!app) {
    const err: any = new Error("Firebase Authentication is not configured on the server.");
    err.code = "FIREBASE_NOT_CONFIGURED";
    throw err;
  }

  const shouldCheckRevoked = checkRevoked ?? hasServiceAccountCreds;
  return getAuth(app).verifyIdToken(idToken, shouldCheckRevoked);
}

/**
 * Fetches full Firebase Auth user record (requires service-account/IAM credentials).
 */
export async function getFirebaseAuthUser(uid: string): Promise<UserRecord | null> {
  const app = initFirebaseAdmin();
  if (!app || !hasServiceAccountCreds) return null;
  try {
    return await getAuth(app).getUser(uid);
  } catch (err) {
    return null;
  }
}

/**
 * Revokes refresh tokens for a Firebase user (e.g. when suspended or security reset).
 */
export async function revokeFirebaseUserTokens(uid: string): Promise<boolean> {
  const app = initFirebaseAdmin();
  if (!app || !hasServiceAccountCreds) return false;
  try {
    await getAuth(app).revokeRefreshTokens(uid);
    return true;
  } catch (err) {
    console.error("[FIREBASE ADMIN] Failed to revoke refresh tokens:", err);
    return false;
  }
}
