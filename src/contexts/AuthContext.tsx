import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  auth,
  isFirebaseClientConfigured,
  getFirebaseIdToken,
  signOutFirebase,
} from "../lib/firebase";
import { invalidateApiCache } from "../lib/apiCache";
import type { User } from "../types";
import { isAdminRole, isSuperadminRole } from "../types";

export interface SyncSessionResult {
  user: User | null;
  needsPhoneVerification: boolean;
  needsProfileCompletion?: boolean;
  isNewUser?: boolean;
  signupBonusAwarded?: boolean;
  conflictCode?: string;
  conflictEmail?: string;
  error?: string;
  firebaseProfile?: {
    email?: string;
    emailVerified?: boolean;
    phone?: string;
    name?: string;
    image?: string;
    providers?: string[];
  };
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  user: User | null;
  authReady: boolean;
  isConfigured: boolean;
  needsPhoneVerification: boolean;
  needsProfileCompletion: boolean;
  isAdmin: boolean;
  isSuperadmin: boolean;
  pendingProfile: SyncSessionResult["firebaseProfile"] | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  syncSession: (extra?: { name?: string; address?: string }) => Promise<SyncSessionResult>;
  refreshProfile: () => Promise<User | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function clearLegacyBrowserAuth() {
  try {
    localStorage.removeItem("januzen_token");
    localStorage.removeItem("januzen_user");
    sessionStorage.removeItem("januzen_token");
    sessionStorage.removeItem("januzen_user");
  } catch {}
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsPhoneVerification, setNeedsPhoneVerification] = useState(false);
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);
  const [pendingProfile, setPendingProfile] =
    useState<SyncSessionResult["firebaseProfile"] | null>(null);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    return getFirebaseIdToken(forceRefresh);
  }, []);

  const syncSession = useCallback(
    async (extra?: { name?: string; address?: string }): Promise<SyncSessionResult> => {
      const token = await getFirebaseIdToken(true);
      if (!token) {
        setUser(null);
        setNeedsPhoneVerification(false);
        setNeedsProfileCompletion(false);
        setPendingProfile(null);
        return { user: null, needsPhoneVerification: false };
      }

      try {
        const res = await fetch("/api/auth/session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(extra || {}),
        });

        const data = await res.json().catch(() => ({}));
        invalidateApiCache("/api/auth/profile");

        if (!res.ok) {
          if (res.status === 409) {
            return {
              user: null,
              needsPhoneVerification: false,
              conflictCode: data.code,
              conflictEmail: data.email,
              error: data.error || "Account conflict detected.",
            };
          }
          return {
            user: null,
            needsPhoneVerification: false,
            error: data.error || "Unable to verify your session.",
          };
        }

        if (data.user) {
          setUser(data.user);
          const reqPhone = Boolean(data.needsPhoneVerification);
          setNeedsPhoneVerification(reqPhone);
          setNeedsProfileCompletion(false);
          setPendingProfile(null);
          return {
            user: data.user,
            needsPhoneVerification: reqPhone,
            isNewUser: data.isNewUser,
            signupBonusAwarded: data.signupBonusAwarded,
          };
        }

        setUser(null);
        setNeedsPhoneVerification(Boolean(data.needsPhoneVerification));
        setNeedsProfileCompletion(Boolean(data.needsProfileCompletion));
        setPendingProfile(data.firebaseProfile || null);

        return {
          user: null,
          needsPhoneVerification: Boolean(data.needsPhoneVerification),
          needsProfileCompletion: Boolean(data.needsProfileCompletion),
          isNewUser: data.isNewUser,
          firebaseProfile: data.firebaseProfile,
        };
      } catch (err: any) {
        return {
          user: null,
          needsPhoneVerification: false,
          error: err?.message || "Network error while verifying session.",
        };
      }
    },
    []
  );

  const refreshProfile = useCallback(async (): Promise<User | null> => {
    const token = await getFirebaseIdToken();
    if (!token) {
      setUser(null);
      return null;
    }
    try {
      const res = await fetch("/api/auth/profile", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          setNeedsPhoneVerification(!data.user.phoneVerified || !data.user.phone);
          return data.user;
        }
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOutFirebase();
    } catch {}
    clearLegacyBrowserAuth();
    invalidateApiCache("/api/auth/profile");
    setFirebaseUser(null);
    setUser(null);
    setNeedsPhoneVerification(false);
    setNeedsProfileCompletion(false);
    setPendingProfile(null);
  }, []);

  useEffect(() => {
    // Purge legacy custom JWT tokens from browser storage so user objects are never treated as auth proof
    clearLegacyBrowserAuth();

    if (!isFirebaseClientConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUser(null);
        setNeedsPhoneVerification(false);
        setNeedsProfileCompletion(false);
        setPendingProfile(null);
        setAuthReady(true);
        return;
      }

      // Sync with backend MongoDB profile using verified Firebase ID token
      const token = await fbUser.getIdToken().catch(() => null);
      if (token) {
        try {
          const res = await fetch("/api/auth/profile", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const data = await res.json();
            if (data.user) {
              setUser(data.user);
              setNeedsPhoneVerification(!data.user.phoneVerified || !data.user.phone);
              setNeedsProfileCompletion(false);
              setPendingProfile(null);
              setAuthReady(true);
              return;
            }
          } else if (res.status === 404) {
            // Authenticated in Firebase but profile/phone verification not finished yet
            const fbPhone = fbUser.phoneNumber || "";
            setUser(null);
            setNeedsPhoneVerification(!fbPhone);
            setNeedsProfileCompletion(!!fbPhone && !fbUser.email);
            setPendingProfile({
              email: fbUser.email || undefined,
              emailVerified: fbUser.emailVerified,
              phone: fbPhone || undefined,
              name: fbUser.displayName || undefined,
              image: fbUser.photoURL || undefined,
              providers: fbUser.providerData.map((p) => p.providerId),
            });
          }
        } catch {
          // Offline or temporary network issue; leave ready
        }
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        authReady,
        isConfigured: isFirebaseClientConfigured,
        needsPhoneVerification,
        needsProfileCompletion,
        isAdmin: isAdminRole(user?.role) && user?.phoneVerified === true && user?.accountStatus === "active",
        isSuperadmin: isSuperadminRole(user?.role) && user?.phoneVerified === true && user?.accountStatus === "active",
        pendingProfile,
        setUser,
        getIdToken,
        syncSession,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return ctx;
}
