import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  supabase,
  isSupabaseClientConfigured,
  getSupabaseAccessToken,
  signOutSupabase,
  hasConfirmedPhone,
  getSupabaseUserProviders,
} from "../lib/supabase";
import { invalidateApiCache } from "../lib/apiCache";
import type { User } from "../types";
import { isAdminRole, isSuperadminRole } from "../types";

export interface SyncSessionResult {
  user: User | null;
  needsPhoneVerification: boolean;
  needsProfileCompletion?: boolean;
  isNewUser?: boolean;
  linkedExistingAccount?: boolean;
  signupBonusAwarded?: boolean;
  conflictCode?: string;
  conflictEmail?: string;
  error?: string;
  authProfile?: {
    email?: string;
    emailVerified?: boolean;
    phone?: string;
    name?: string;
    image?: string;
    providers?: string[];
  };
}

interface AuthContextValue {
  supabaseUser: SupabaseUser | null;
  user: User | null;
  authReady: boolean;
  isConfigured: boolean;
  needsPhoneVerification: boolean;
  needsProfileCompletion: boolean;
  passwordRecoveryMode: boolean;
  clearPasswordRecoveryMode: () => void;
  isAdmin: boolean;
  isSuperadmin: boolean;
  pendingProfile: SyncSessionResult["authProfile"] | null;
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
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsPhoneVerification, setNeedsPhoneVerification] = useState(false);
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [pendingProfile, setPendingProfile] =
    useState<SyncSessionResult["authProfile"] | null>(null);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    return getSupabaseAccessToken(forceRefresh);
  }, []);

  const clearPasswordRecoveryMode = useCallback(() => {
    setPasswordRecoveryMode(false);
  }, []);

  const syncSession = useCallback(
    async (extra?: { name?: string; address?: string }): Promise<SyncSessionResult> => {
      const token = await getSupabaseAccessToken(true);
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
            linkedExistingAccount: data.linkedExistingAccount,
            signupBonusAwarded: data.signupBonusAwarded,
          };
        }

        setUser(null);
        setNeedsPhoneVerification(Boolean(data.needsPhoneVerification));
        setNeedsProfileCompletion(Boolean(data.needsProfileCompletion));
        setPendingProfile(data.authProfile || null);

        return {
          user: null,
          needsPhoneVerification: Boolean(data.needsPhoneVerification),
          needsProfileCompletion: Boolean(data.needsProfileCompletion),
          isNewUser: data.isNewUser,
          authProfile: data.authProfile,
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
    const token = await getSupabaseAccessToken();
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
      await signOutSupabase();
    } catch {}
    clearLegacyBrowserAuth();
    invalidateApiCache("/api/auth/profile");
    setSupabaseUser(null);
    setUser(null);
    setNeedsPhoneVerification(false);
    setNeedsProfileCompletion(false);
    setPasswordRecoveryMode(false);
    setPendingProfile(null);
  }, []);

  useEffect(() => {
    clearLegacyBrowserAuth();

    if (!isSupabaseClientConfigured || !supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    const handleSupabaseSession = async (event: string, sbUser: SupabaseUser | null, token: string | null) => {
      if (!active) return;

      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecoveryMode(true);
      }

      setSupabaseUser(sbUser);

      if (!sbUser || !token) {
        setUser(null);
        setNeedsPhoneVerification(false);
        setNeedsProfileCompletion(false);
        setPendingProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const res = await fetch("/api/auth/profile", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;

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
          const phoneConfirmed = hasConfirmedPhone(sbUser);
          setUser(null);
          setNeedsPhoneVerification(!phoneConfirmed);
          setNeedsProfileCompletion(phoneConfirmed && !sbUser.email);
          setPendingProfile({
            email: sbUser.email || undefined,
            emailVerified: Boolean(sbUser.email_confirmed_at),
            phone: phoneConfirmed ? sbUser.phone : undefined,
            name:
              (typeof sbUser.user_metadata?.full_name === "string" && sbUser.user_metadata.full_name) ||
              (typeof sbUser.user_metadata?.name === "string" && sbUser.user_metadata.name) ||
              undefined,
            image:
              (typeof sbUser.user_metadata?.avatar_url === "string" && sbUser.user_metadata.avatar_url) ||
              (typeof sbUser.user_metadata?.picture === "string" && sbUser.user_metadata.picture) ||
              undefined,
            providers: getSupabaseUserProviders(sbUser),
          });
        }
      } catch {
        // Offline or temporary network issue; still mark authReady
      }

      if (active) setAuthReady(true);
    };

    // Hydrate initial session immediately
    supabase.auth
      .getSession()
      .then(({ data }) => {
        const session = data.session;
        return handleSupabaseSession("INITIAL_SESSION", session?.user || null, session?.access_token || null);
      })
      .catch(() => {
        if (active) setAuthReady(true);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      handleSupabaseSession(event, session?.user || null, session?.access_token || null);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        supabaseUser,
        user,
        authReady,
        isConfigured: isSupabaseClientConfigured,
        needsPhoneVerification,
        needsProfileCompletion,
        passwordRecoveryMode,
        clearPasswordRecoveryMode,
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
