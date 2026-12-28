import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  Auth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
  signOut,
  User as FirebaseUser,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY || "").trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "").trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID || "").trim(),
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "").trim(),
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "").trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID || "").trim(),
};

export const isFirebaseClientConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;

if (isFirebaseClientConfigured) {
  try {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    authInstance.languageCode = "en";
  } catch (err) {
    console.error("[FIREBASE CLIENT] Initialization failed:", err);
  }
}

export const firebaseApp = appInstance;
export const auth = authInstance;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

/**
 * Sets Firebase Auth session persistence based on "Remember me".
 */
export async function applyAuthPersistence(rememberMe: boolean): Promise<void> {
  if (!auth) return;
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  );
}

/**
 * Returns the active Firebase ID token (auto-refreshed by the Firebase SDK when expiring).
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch (err) {
    console.error("[FIREBASE AUTH] Failed to retrieve ID token:", err);
    return null;
  }
}

/**
 * Builds Authorization headers using the live Firebase ID token.
 */
export async function getAuthHeaders(
  extra: Record<string, string> = {}
): Promise<Record<string, string>> {
  const token = await getFirebaseIdToken();
  if (!token) return { ...extra };
  return {
    ...extra,
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Authenticated fetch wrapper that automatically injects a fresh Firebase ID token.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const token = await getFirebaseIdToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
}

export async function signOutFirebase(): Promise<void> {
  if (auth) {
    await signOut(auth);
  }
}

/**
 * Creates a clean invisible reCAPTCHA verifier bound to a container element ID.
 */
export function createRecaptchaVerifier(containerId: string): RecaptchaVerifier {
  if (!auth) {
    throw new Error("Firebase Authentication is not configured yet.");
  }
  const el = document.getElementById(containerId);
  if (el) el.innerHTML = "";
  return new RecaptchaVerifier(auth, containerId, {
    size: "invisible",
    callback: () => {},
    "expired-callback": () => {},
  });
}

export function getFirebaseUserProviders(fbUser: FirebaseUser | null): string[] {
  if (!fbUser) return [];
  return fbUser.providerData.map((p) => p.providerId).filter(Boolean);
}

/**
 * Maps Firebase Auth error codes into clear, customer-friendly messages.
 */
export function getFirebaseErrorMessage(err: any): string {
  const code = String(err?.code || "");
  switch (code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact JANUZEN support.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect email or password. Please check your details and try again.";
    case "auth/email-already-in-use":
      return "This email is already registered. Please sign in instead.";
    case "auth/weak-password":
      return "Please choose a stronger password (at least 6 characters).";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment before trying again.";
    case "auth/invalid-phone-number":
      return "Please enter a valid mobile number including country code (e.g. +91 9876543210).";
    case "auth/invalid-verification-code":
      return "The OTP you entered is incorrect. Please check and try again.";
    case "auth/code-expired":
    case "auth/session-expired":
      return "This OTP has expired. Please request a new code.";
    case "auth/quota-exceeded":
      return "SMS quota temporarily reached. Please try again shortly.";
    case "auth/credential-already-in-use":
    case "auth/phone-number-already-exists":
      return "This mobile number is already linked to another account. Please sign in with that account.";
    case "auth/provider-already-linked":
      return "This sign-in method is already linked to your account.";
    case "auth/requires-recent-login":
      return "For your security, please sign in again before completing this action.";
    case "auth/popup-closed-by-user":
      return "Sign-in window was closed before completing.";
    case "auth/popup-blocked":
      return "Pop-up was blocked by your browser. Please allow pop-ups and try again.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email using a different sign-in method. Please sign in with your original method first.";
    case "auth/captcha-check-failed":
      return "Verification check failed. Please refresh and try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection and try again.";
    default:
      return err?.message || "Authentication failed. Please try again.";
  }
}
