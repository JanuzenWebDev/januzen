import { createClient, SupabaseClient, User as SupabaseUser, Session } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const supabasePublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim();

export const isSupabaseClientConfigured = Boolean(supabaseUrl && supabasePublishableKey);

const REMEMBER_ME_KEY = "januzen_auth_remember";

function createAdaptiveStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  return {
    get length() {
      return window.localStorage.length;
    },
    clear() {
      window.localStorage.clear();
      window.sessionStorage.clear();
    },
    key(index: number) {
      return window.localStorage.key(index) ?? window.sessionStorage.key(index);
    },
    getItem(key: string) {
      return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
    },
    setItem(key: string, value: string) {
      const remember = window.localStorage.getItem(REMEMBER_ME_KEY) !== "0";
      if (remember) {
        window.sessionStorage.removeItem(key);
        window.localStorage.setItem(key, value);
      } else {
        window.localStorage.removeItem(key);
        window.sessionStorage.setItem(key, value);
      }
    },
    removeItem(key: string) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    },
  };
}

let clientInstance: SupabaseClient | null = null;

if (isSupabaseClientConfigured) {
  try {
    clientInstance = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        flowType: "pkce",
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        storage: createAdaptiveStorage(),
      },
    });
  } catch (err) {
    console.error("[SUPABASE CLIENT] Initialization failed:", err);
  }
}

export const supabase = clientInstance;

/**
 * Sets whether future Supabase auth tokens persist across browser restarts ("Remember me").
 */
export function applyAuthPersistence(rememberMe: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? "1" : "0");
  } catch {}
}

/**
 * Returns the active Supabase access token (JWT), refreshing if expired or when requested.
 */
export async function getSupabaseAccessToken(forceRefresh = false): Promise<string | null> {
  if (!supabase) return null;
  try {
    if (forceRefresh) {
      const { data, error } = await supabase.auth.refreshSession();
      if (!error && data.session?.access_token) {
        return data.session.access_token;
      }
    }
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.access_token) return null;
    return data.session.access_token;
  } catch (err) {
    console.error("[SUPABASE AUTH] Failed to retrieve access token:", err);
    return null;
  }
}

/**
 * Returns the current verified Supabase Auth user object (or null).
 */
export async function getCurrentSupabaseUser(): Promise<SupabaseUser | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user || null;
  } catch {
    return null;
  }
}

/**
 * Builds Authorization headers using the live Supabase JWT access token.
 */
export async function getAuthHeaders(
  extra: Record<string, string> = {}
): Promise<Record<string, string>> {
  const token = await getSupabaseAccessToken();
  if (!token) return { ...extra };
  return {
    ...extra,
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Authenticated fetch wrapper that automatically injects a live Supabase JWT access token.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const token = await getSupabaseAccessToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
}

export async function signOutSupabase(): Promise<void> {
  if (supabase) {
    await supabase.auth.signOut();
  }
}

export function getSupabaseUserProviders(sbUser: SupabaseUser | null): string[] {
  if (!sbUser) return [];
  const providers = new Set<string>();
  const appMeta = sbUser.app_metadata;
  if (typeof appMeta?.provider === "string" && appMeta.provider) {
    providers.add(appMeta.provider);
  }
  if (Array.isArray(appMeta?.providers)) {
    for (const p of appMeta.providers) {
      if (typeof p === "string" && p) providers.add(p);
    }
  }
  if (Array.isArray(sbUser.identities)) {
    for (const id of sbUser.identities) {
      if (typeof id?.provider === "string" && id.provider) {
        providers.add(id.provider);
      }
    }
  }
  return Array.from(providers);
}

/**
 * Checks whether the Supabase user object has a server-confirmed phone number.
 */
export function hasConfirmedPhone(sbUser: SupabaseUser | null): boolean {
  return Boolean(sbUser?.phone && sbUser?.phone_confirmed_at);
}

/**
 * Checks whether a Supabase session has expired soon and returns it safely.
 */
export function getSessionUser(session: Session | null): SupabaseUser | null {
  return session?.user || null;
}

/**
 * Maps Supabase Auth errors into clear, customer-friendly messages.
 */
export function getSupabaseErrorMessage(err: any): string {
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || "");
  const lowerMsg = msg.toLowerCase();

  if (code === "invalid_credentials" || lowerMsg.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check your details and try again.";
  }
  if (code === "email_exists" || code === "user_already_exists" || lowerMsg.includes("already registered")) {
    return "This email is already registered. Please sign in instead.";
  }
  if (code === "phone_exists" || lowerMsg.includes("phone number already registered") || lowerMsg.includes("already in use")) {
    return "This mobile number is already linked to another account. Please sign in with that account.";
  }
  if (code === "otp_expired" || lowerMsg.includes("token has expired") || lowerMsg.includes("otp expired")) {
    return "This OTP has expired or is invalid. Please request a new code.";
  }
  if (lowerMsg.includes("invalid otp") || lowerMsg.includes("token is invalid")) {
    return "The OTP you entered is incorrect. Please check and try again.";
  }
  if (code === "over_sms_send_rate_limit" || code === "over_request_rate_limit" || err?.status === 429) {
    return "Too many attempts. Please wait a moment before trying again.";
  }
  if (code === "weak_password" || lowerMsg.includes("password should be at least")) {
    return "Please choose a stronger password (at least 6 characters).";
  }
  if (code === "validation_failed" && lowerMsg.includes("phone")) {
    return "Please enter a valid mobile number including country code (e.g. +91 9876543210).";
  }
  if (code === "validation_failed" && lowerMsg.includes("email")) {
    return "Please enter a valid email address.";
  }
  if (code === "email_not_confirmed" || lowerMsg.includes("email not confirmed")) {
    return "Please confirm your email address before signing in.";
  }
  if (code === "user_banned" || lowerMsg.includes("banned")) {
    return "This account has been disabled. Please contact JANUZEN support.";
  }
  if (code === "sms_send_failed" || lowerMsg.includes("error sending sms")) {
    return "Could not send SMS OTP right now. Please check your mobile number and try again shortly.";
  }
  if (lowerMsg.includes("failed to fetch") || lowerMsg.includes("network")) {
    return "Network error. Please check your internet connection and try again.";
  }
  return msg || "Authentication failed. Please try again.";
}
