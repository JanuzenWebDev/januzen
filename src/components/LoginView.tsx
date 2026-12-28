import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import type { User } from "../types";
import { JanuzenLogo } from "./Logos";
import {
  applyAuthPersistence,
  getSupabaseAccessToken,
  getSupabaseErrorMessage,
  hasConfirmedPhone,
  isSupabaseClientConfigured,
  signOutSupabase,
  supabase,
} from "../lib/supabase";
import { normalizePhoneE164, maskPhoneNumber } from "../utils/phone";
import { useAuth } from "../contexts/AuthContext";

interface LoginViewProps {
  onLoginSuccess: (user: User, token: string) => void;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  navigationParams: Record<string, any>;
}

type AuthStep =
  | "main"
  | "verify-otp"
  | "link-phone"
  | "complete-profile"
  | "forgot-password"
  | "reset-password"
  | "legacy-migrate";

type MainTab = "login" | "signup";
type LoginMethod = "otp" | "email";

const OTP_COOLDOWN_SECONDS = 60;

export default function LoginView({
  onLoginSuccess,
  onNavigate,
  navigationParams,
}: LoginViewProps) {
  const {
    syncSession,
    needsPhoneVerification,
    needsProfileCompletion,
    passwordRecoveryMode,
    clearPasswordRecoveryMode,
    supabaseUser,
    user: syncedUser,
  } = useAuth();

  const [tab, setTab] = useState<MainTab>(
    navigationParams?.mode === "register" || navigationParams?.mode === "signup"
      ? "signup"
      : "login"
  );
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("otp");
  const [step, setStep] = useState<AuthStep>(() => {
    if (passwordRecoveryMode) return "reset-password";
    if (supabaseUser && needsPhoneVerification) return "link-phone";
    if (supabaseUser && needsProfileCompletion) return "complete-profile";
    return "main";
  });

  // Shared form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [legacyPassword, setLegacyPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // OTP state (Supabase generates & verifies OTP; MSG91 only delivers via Send SMS Hook)
  const [otp, setOtp] = useState("");
  const [otpMode, setOtpMode] = useState<"signin" | "link">("signin");
  const [activePhoneE164, setActivePhoneE164] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const pendingSignupNameRef = useRef<string>("");
  const oauthSyncHandledRef = useRef(false);

  // UI feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (passwordRecoveryMode) {
      setStep("reset-password");
    }
  }, [passwordRecoveryMode]);

  // Pre-fill name/email from Google OAuth session & sync automatically after OAuth redirect back
  useEffect(() => {
    if (!supabaseUser || passwordRecoveryMode || syncedUser) return;

    const metaName =
      (typeof supabaseUser.user_metadata?.full_name === "string" && supabaseUser.user_metadata.full_name) ||
      (typeof supabaseUser.user_metadata?.name === "string" && supabaseUser.user_metadata.name) ||
      "";
    if (metaName && !name) {
      setName(metaName);
      pendingSignupNameRef.current = metaName;
    }
    if (supabaseUser.email && !email) {
      setEmail(supabaseUser.email);
    }

    if (oauthSyncHandledRef.current || step === "verify-otp" || step === "legacy-migrate") return;

    // Only auto-sync on returning OAuth / already-signed-in session
    if (needsPhoneVerification) {
      setStep("link-phone");
      return;
    }
    if (needsProfileCompletion) {
      setStep("complete-profile");
      return;
    }
    if (hasConfirmedPhone(supabaseUser) && supabaseUser.email) {
      oauthSyncHandledRef.current = true;
      finishWithBackendSync({ name: metaName || undefined });
    }
  }, [supabaseUser, syncedUser, needsPhoneVerification, needsProfileCompletion, passwordRecoveryMode]);

  const resetMessages = () => {
    setError("");
    setSuccess("");
  };

  const getNormalizedPhone = (): string => {
    const raw = phoneInput.trim();
    if (!raw) return "";
    if (raw.startsWith("+")) return normalizePhoneE164(raw, countryCode);
    return normalizePhoneE164(`${countryCode}${raw.replace(/\D/g, "")}`, countryCode);
  };

  const finishWithBackendSync = async (extra?: { name?: string }) => {
    const result = await syncSession(extra);

    if (result.conflictCode === "LEGACY_ACCOUNT_EXISTS") {
      setEmail(result.conflictEmail || email);
      setStep("legacy-migrate");
      setError(
        result.error ||
          "We found your existing JANUZEN account. Enter your previous password to verify ownership and link it securely."
      );
      return;
    }

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.user && !result.needsPhoneVerification) {
      const token = (await getSupabaseAccessToken()) || "";
      if (result.signupBonusAwarded) {
        setSuccess("Account verified! Your welcome bonus points have been credited.");
      }
      onLoginSuccess(result.user, token);
      return;
    }

    if (result.needsPhoneVerification) {
      setStep("link-phone");
      setSuccess("Almost done! Please verify your mobile number to activate your account.");
      return;
    }

    if (result.needsProfileCompletion) {
      setStep("complete-profile");
      setSuccess("Mobile verified! Please add your name and email to finish setup.");
    }
  };

  // --- Send SMS OTP via Supabase Auth (delivered via MSG91 Custom Send SMS Hook) ---
  const sendPhoneOtp = async (mode: "signin" | "link", e164Phone: string) => {
    if (!supabase) {
      setError("Supabase Authentication is not configured yet.");
      return false;
    }
    if (!e164Phone) {
      setError("Please enter a valid 10-digit mobile number.");
      return false;
    }

    try {
      applyAuthPersistence(rememberMe);

      if (mode === "link") {
        const { error: updateErr } = await supabase.auth.updateUser({
          phone: e164Phone,
        });
        if (updateErr) throw updateErr;
      } else {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          phone: e164Phone,
          options: {
            shouldCreateUser: true,
          },
        });
        if (otpErr) throw otpErr;
      }

      setOtpMode(mode);
      setActivePhoneE164(e164Phone);
      setOtp("");
      setCooldown(OTP_COOLDOWN_SECONDS);
      setStep("verify-otp");
      setSuccess(`OTP sent to ${maskPhoneNumber(e164Phone)}. Enter the 6-digit code below.`);
      return true;
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
      return false;
    }
  };

  // --- Option A: Google Sign-In / Sign-Up (Supabase OAuth PKCE) ---
  const handleGoogleAuth = async () => {
    if (!supabase) {
      setError("Supabase Authentication is not configured yet.");
      return;
    }
    resetMessages();
    setLoading(true);
    try {
      applyAuthPersistence(rememberMe);
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/login`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
      setLoading(false);
    }
  };

  // --- Option B: Email Sign-Up (immediately triggers Supabase SMS OTP to link mobile) ---
  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) {
      setError("Supabase Authentication is not configured yet.");
      return;
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const normalizedPhone = getNormalizedPhone();

    if (!cleanName) return setError("Please enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))
      return setError("Please enter a valid email address.");
    if (!normalizedPhone) return setError("Please enter a valid mobile number.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");

    setLoading(true);
    try {
      applyAuthPersistence(rememberMe);
      pendingSignupNameRef.current = cleanName;
      const { data, error: signupErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName },
        },
      });
      if (signupErr) throw signupErr;

      if (!data.session) {
        setSuccess(
          "Account created! Please check your email inbox to confirm your address, then sign in to verify your mobile number."
        );
        return;
      }

      await sendPhoneOtp("link", normalizedPhone);
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // --- Email Login ---
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) {
      setError("Supabase Authentication is not configured yet.");
      return;
    }
    if (!email.trim() || !password) {
      return setError("Please enter your email and password.");
    }

    setLoading(true);
    try {
      applyAuthPersistence(rememberMe);
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInErr) throw signInErr;
      await finishWithBackendSync();
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // --- Mobile OTP Login Start ---
  const handlePhoneLoginStart = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const normalizedPhone = getNormalizedPhone();
    if (!normalizedPhone) {
      return setError("Please enter a valid mobile number.");
    }
    setLoading(true);
    try {
      await sendPhoneOtp("signin", normalizedPhone);
    } finally {
      setLoading(false);
    }
  };

  // --- Link Phone Step (after Google / Email login without confirmed phone) ---
  const handleLinkPhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const normalizedPhone = getNormalizedPhone();
    if (!normalizedPhone) {
      return setError("Please enter a valid mobile number.");
    }
    setLoading(true);
    try {
      const { data } = await supabase!.auth.getSession();
      await sendPhoneOtp(data.session?.user ? "link" : "signin", normalizedPhone);
    } finally {
      setLoading(false);
    }
  };

  // --- Confirm 6-Digit SMS OTP (verified strictly by Supabase Auth) ---
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) {
      setError("Supabase Authentication is not configured yet.");
      return;
    }
    const cleanOtp = otp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      return setError("Please enter the 6-digit OTP code.");
    }
    if (!activePhoneE164) {
      return setError("OTP session expired. Please request a new code.");
    }

    setLoading(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        phone: activePhoneE164,
        token: cleanOtp,
        type: otpMode === "link" ? "phone_change" : "sms",
      });
      if (verifyErr) throw verifyErr;

      await finishWithBackendSync({
        name: pendingSignupNameRef.current || name.trim() || undefined,
      });
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // --- Resend OTP ---
  const handleResendOtp = async () => {
    if (cooldown > 0 || !activePhoneE164) return;
    resetMessages();
    setLoading(true);
    try {
      await sendPhoneOtp(otpMode, activePhoneE164);
    } finally {
      setLoading(false);
    }
  };

  // --- Complete Phone-First New Account ---
  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return setError("Please provide a valid full name and email address.");
    }

    setLoading(true);
    try {
      const token = await getSupabaseAccessToken(true);
      if (!token) {
        setError("Session expired. Please verify your mobile number again.");
        setStep("main");
        return;
      }
      const res = await fetch("/api/auth/complete-phone-signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: cleanName, email: cleanEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === "LEGACY_ACCOUNT_EXISTS") {
          setStep("legacy-migrate");
        }
        setError(data.error || "Failed to finish account setup.");
        return;
      }
      if (data.user) {
        await finishWithBackendSync();
      }
    } catch (err: any) {
      setError(err?.message || "Network error completing setup.");
    } finally {
      setLoading(false);
    }
  };

  // --- Legacy Account Upgrade (password proof + Supabase verified phone) ---
  const handleLegacyMigrate = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    if (!hasConfirmedPhone(supabaseUser)) {
      setError("Please verify your mobile number via SMS OTP first.");
      setStep("link-phone");
      return;
    }
    if (!email.trim() || !legacyPassword) {
      return setError("Please enter your existing account email and password.");
    }

    setLoading(true);
    try {
      const token = await getSupabaseAccessToken(true);
      const res = await fetch("/api/auth/legacy/migrate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password: legacyPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not verify existing account.");
        return;
      }
      if (data.user) {
        setSuccess(data.message || "Account linked! Your orders and rewards are preserved.");
        onLoginSuccess(data.user, token || "");
      }
    } catch (err: any) {
      setError(err?.message || "Account linking request failed.");
    } finally {
      setLoading(false);
    }
  };

  // --- Forgot Password (Supabase Password Reset Email) ---
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) {
      setError("Supabase Authentication is not configured yet.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError("Please enter a valid email address.");
    }

    setLoading(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: `${window.location.origin}/login` }
      );
      if (resetErr) throw resetErr;
      setSuccess(
        "Password reset link sent! Check your email inbox (and spam folder) to choose a new password."
      );
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // --- Complete Password Recovery (after opening Supabase reset link) ---
  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) {
      setError("Supabase Authentication is not configured yet.");
      return;
    }
    if (newPassword.length < 6) {
      return setError("Password must be at least 6 characters.");
    }
    setLoading(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) throw updateErr;
      clearPasswordRecoveryMode();
      setNewPassword("");
      setSuccess("Password updated successfully! Signing you in...");
      await finishWithBackendSync();
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    resetMessages();
    oauthSyncHandledRef.current = false;
    await signOutSupabase().catch(() => {});
    setOtp("");
    setPassword("");
    setStep("main");
  };

  const phoneConfirmed = hasConfirmedPhone(supabaseUser);

  return (
    <div className="min-h-[78vh] flex items-center justify-center px-4 py-10 sm:py-14 bg-canvas transition-colors">
      <div className="w-full max-w-[440px] bg-surface rounded-2xl border border-line shadow-[var(--shadow-card)] p-6 sm:p-8">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="mb-3.5 h-12 w-12 rounded-xl bg-white border border-slate-200/90 dark:border-slate-700/70 p-1.5 flex items-center justify-center shadow-xs">
            <JanuzenLogo size={36} className="rounded-md" />
          </div>
          <p className="text-xs font-semibold tracking-wide text-muted mb-1">
            Januzen Enterprises LLP
          </p>
          <h1 className="font-display text-2xl font-bold text-ink tracking-tight text-balance">
            {step === "verify-otp"
              ? "Verify mobile number"
              : step === "link-phone"
              ? "Link your mobile number"
              : step === "complete-profile"
              ? "Finish account setup"
              : step === "forgot-password"
              ? "Reset your password"
              : step === "reset-password"
              ? "Choose a new password"
              : step === "legacy-migrate"
              ? "Link existing account"
              : tab === "signup"
              ? "Create your account"
              : "Welcome back"}
          </h1>
          <p className="text-sm text-muted mt-1.5 max-w-[34ch] leading-relaxed">
            {step === "verify-otp"
              ? "Enter the 6-digit SMS code to verify your account."
              : step === "link-phone"
              ? "Link one verified mobile number to protect your orders and rewards."
              : step === "complete-profile"
              ? "Add your name and email for invoices and delivery updates."
              : step === "forgot-password"
              ? "We'll email you a secure link to choose a new password."
              : step === "reset-password"
              ? "Enter a new password for your JANUZEN account."
              : step === "legacy-migrate"
              ? "Confirm your previous password to keep all orders and rewards."
              : tab === "signup"
              ? "Sign up quickly with Google or email and mobile OTP."
              : "Sign in to manage orders, addresses, and rewards."}
          </p>
        </div>

        {/* Unconfigured Notice */}
        {!isSupabaseClientConfigured && (
          <div className="mb-5 p-3 rounded-xl bg-accent-soft border border-accent/35 text-ink text-xs flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-accent-hover shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Supabase setup required</p>
              <p className="mt-0.5 text-muted">
                Add your <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to enable Google, email, and SMS OTP sign-in.
              </p>
            </div>
          </div>
        )}

        {/* Alerts */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-sale-soft border border-sale/25 text-sale text-xs sm:text-sm flex items-start gap-2 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-xl bg-success-soft border border-success/25 text-success text-xs sm:text-sm flex items-start gap-2 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        {/* ================= MAIN TAB VIEW ================= */}
        {step === "main" && (
          <>
            <div className="grid grid-cols-2 gap-1 bg-surface-muted p-1 rounded-xl mb-5">
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setTab("login");
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  tab === "login"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setTab("signup");
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  tab === "signup"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-muted hover:text-ink"
                }`}
              >
                Sign Up
              </button>
            </div>

            <button
              type="button"
              disabled={loading || !isSupabaseClientConfigured}
              onClick={handleGoogleAuth}
              className="w-full py-2.5 px-4 rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.51 5.51 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.12A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.25 14.27A7.2 7.2 0 0 1 4.87 12c0-.79.14-1.56.38-2.27V6.61H1.25A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.39l4-3.12z" />
                <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.61l4 3.12C6.2 6.88 8.86 4.76 12 4.76z" />
              </svg>
              <span>{tab === "signup" ? "Continue with Google" : "Sign in with Google"}</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-muted">
              <div className="h-px flex-1 bg-line" />
              <span>or</span>
              <div className="h-px flex-1 bg-line" />
            </div>

            {tab === "signup" ? (
              <form onSubmit={handleEmailSignup} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Full Name</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Mobile Number</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      aria-label="Country code"
                      className="w-16 px-2 py-2.5 rounded-xl border border-line bg-surface-muted text-sm font-semibold text-ink text-center focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                    />
                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        required
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="9876543210"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-muted cursor-pointer pt-0.5 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-line text-primary focus:ring-primary/30"
                  />
                  Keep me signed in on this device
                </label>

                <button
                  type="submit"
                  disabled={loading || !isSupabaseClientConfigured}
                  className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed mt-1"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  Continue & Verify OTP
                </button>
              </form>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setLoginMethod("otp");
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      loginMethod === "otp"
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-line bg-surface text-muted hover:text-ink"
                    }`}
                  >
                    Mobile OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setLoginMethod("email");
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      loginMethod === "email"
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-line bg-surface text-muted hover:text-ink"
                    }`}
                  >
                    Email & Password
                  </button>
                </div>

                {loginMethod === "otp" ? (
                  <form onSubmit={handlePhoneLoginStart} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">Mobile Number</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          aria-label="Country code"
                          className="w-16 px-2 py-2.5 rounded-xl border border-line bg-surface-muted text-sm font-semibold text-ink text-center focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                        />
                        <div className="relative flex-1">
                          <Phone className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="tel"
                            required
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="9876543210"
                            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-muted cursor-pointer pt-0.5 select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-line text-primary focus:ring-primary/30"
                      />
                      Keep me signed in on this device
                    </label>

                    <button
                      type="submit"
                      disabled={loading || !isSupabaseClientConfigured}
                      className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed mt-1"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
                      Send OTP
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleEmailLogin} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1.5">Email Address</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-ink">Password</label>
                        <button
                          type="button"
                          onClick={() => {
                            resetMessages();
                            setStep("forgot-password");
                          }}
                          className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-muted cursor-pointer pt-0.5 select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded border-line text-primary focus:ring-primary/30"
                      />
                      Keep me signed in on this device
                    </label>

                    <button
                      type="submit"
                      disabled={loading || !isSupabaseClientConfigured}
                      className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed mt-1"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Sign In
                    </button>
                  </form>
                )}

                <p className="text-center text-xs text-muted mt-5">
                  Have an older account?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      setStep("legacy-migrate");
                    }}
                    className="font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Link with mobile OTP
                  </button>
                </p>
              </>
            )}
          </>
        )}

        {/* ================= LINK PHONE STEP ================= */}
        {step === "link-phone" && (
          <form onSubmit={handleLinkPhoneSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Mobile Number</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-16 px-2 py-2.5 rounded-xl border border-line bg-surface-muted text-sm font-semibold text-ink text-center focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                />
                <div className="relative flex-1">
                  <Phone className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="9876543210"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors tabular-nums"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isSupabaseClientConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Send Verification OTP
            </button>

            <button
              type="button"
              onClick={handleSwitchAccount}
              className="w-full py-2 text-xs font-semibold text-muted hover:text-ink cursor-pointer"
            >
              Use a different account
            </button>
          </form>
        )}

        {/* ================= VERIFY OTP STEP ================= */}
        {step === "verify-otp" && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="text-center text-xs text-muted">
              Code sent to <strong className="text-ink tabular-nums">{maskPhoneNumber(activePhoneE164)}</strong>
            </div>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              autoFocus
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="w-full py-3.5 text-center font-mono text-2xl font-bold tracking-[0.42em] rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none tabular-nums transition-colors"
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Verify & Continue
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setStep(otpMode === "link" ? "link-phone" : "main");
                }}
                className="inline-flex items-center gap-1 text-muted hover:text-ink font-medium cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Change number
              </button>

              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleResendOtp}
                className="font-semibold text-primary hover:underline disabled:text-muted disabled:no-underline cursor-pointer disabled:cursor-not-allowed tabular-nums"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        {/* ================= COMPLETE PHONE-FIRST PROFILE ================= */}
        {step === "complete-profile" && (
          <form onSubmit={handleCompleteProfile} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Create Account
            </button>
          </form>
        )}

        {/* ================= LEGACY ACCOUNT UPGRADE ================= */}
        {step === "legacy-migrate" && (
          <form onSubmit={handleLegacyMigrate} className="space-y-3.5">
            {!phoneConfirmed && (
              <div className="p-3.5 rounded-xl bg-surface-muted border border-line text-xs text-muted leading-relaxed">
                <p className="font-semibold text-ink mb-1">Step 1: Verify your mobile number</p>
                <p>Verify your mobile with SMS OTP first, then return here to enter your old password.</p>
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setStep("link-phone");
                  }}
                  className="mt-2 font-semibold text-primary hover:underline cursor-pointer"
                >
                  Verify mobile number now
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Existing Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Previous Account Password</label>
              <input
                type="password"
                required
                value={legacyPassword}
                onChange={(e) => setLegacyPassword(e.target.value)}
                placeholder="Enter your existing password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !phoneConfirmed}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Verify & Link My Account
            </button>

            <button
              type="button"
              onClick={() => {
                resetMessages();
                setStep("main");
              }}
              className="w-full py-2 text-xs font-semibold text-muted hover:text-ink inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </button>
          </form>
        )}

        {/* ================= FORGOT PASSWORD ================= */}
        {step === "forgot-password" && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Registered Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isSupabaseClientConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Send Password Reset Email
            </button>

            <button
              type="button"
              onClick={() => {
                resetMessages();
                setStep("main");
              }}
              className="w-full py-2 text-xs font-semibold text-muted hover:text-ink inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </button>
          </form>
        )}

        {/* ================= SET NEW PASSWORD (RECOVERY) ================= */}
        {step === "reset-password" && (
          <form onSubmit={handleSetNewPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">New Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink placeholder:text-muted/70 focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isSupabaseClientConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Update Password & Continue
            </button>
          </form>
        )}

        {/* Footer note */}
        <div className="mt-6 pt-4 border-t border-line flex items-center justify-center gap-1.5 text-xs text-muted">
          <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" />
          <span>Protected by Supabase Auth</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate("privacy")}
            className="underline hover:text-ink cursor-pointer"
          >
            Privacy
          </button>
        </div>
      </div>
    </div>
  );
}
