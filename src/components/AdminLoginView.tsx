import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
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

interface AdminLoginViewProps {
  onAdminAuthenticated: (user: User, token: string) => void;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  navigationParams?: Record<string, any>;
}

type AdminAuthStep =
  | "main"
  | "verify-otp"
  | "link-phone"
  | "forgot-password"
  | "reset-password"
  | "legacy-migrate"
  | "invite-setup";

type AdminLoginMethod = "email" | "otp";

const OTP_COOLDOWN_SECONDS = 60;

export default function AdminLoginView({
  onAdminAuthenticated,
  onNavigate,
  navigationParams,
}: AdminLoginViewProps) {
  const { setUser, supabaseUser, passwordRecoveryMode, clearPasswordRecoveryMode } = useAuth();

  const inviteTokenFromUrl = React.useMemo(() => {
    if (typeof navigationParams?.invite === "string" && navigationParams.invite.trim()) {
      return navigationParams.invite.trim();
    }
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      return (sp.get("invite") || "").trim();
    }
    return "";
  }, [navigationParams?.invite]);

  const [inviteToken, setInviteToken] = useState(inviteTokenFromUrl);
  const [step, setStep] = useState<AdminAuthStep>(() => {
    if (passwordRecoveryMode) return "reset-password";
    if (inviteTokenFromUrl) return "invite-setup";
    return "main";
  });
  const [loginMethod, setLoginMethod] = useState<AdminLoginMethod>("email");

  // Form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [legacyPassword, setLegacyPassword] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneInput, setPhoneInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // OTP state
  const [otp, setOtp] = useState("");
  const [otpMode, setOtpMode] = useState<"signin" | "link">("signin");
  const [activePhoneE164, setActivePhoneE164] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const oauthCheckDoneRef = useRef(false);

  // Feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (inviteTokenFromUrl) {
      setInviteToken(inviteTokenFromUrl);
      setStep("invite-setup");
    }
  }, [inviteTokenFromUrl]);

  useEffect(() => {
    if (passwordRecoveryMode) {
      setStep("reset-password");
    }
  }, [passwordRecoveryMode]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  // Auto-verify returning Google OAuth session on /admin/login
  useEffect(() => {
    if (!supabaseUser || passwordRecoveryMode || oauthCheckDoneRef.current) return;
    if (step === "verify-otp" || step === "legacy-migrate" || step === "link-phone") return;
    if (supabaseUser.email && !email) setEmail(supabaseUser.email);
    oauthCheckDoneRef.current = true;
    verifyWithAdminBackend().catch(() => {});
  }, [supabaseUser, passwordRecoveryMode]);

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

  const verifyWithAdminBackend = async () => {
    const token = await getSupabaseAccessToken(true);
    if (!token || !supabase) {
      setError("Please sign in first to verify administrator access.");
      return;
    }

    const { data: sess } = await supabase.auth.getSession();
    const sbUser = sess.session?.user || null;

    // If accepting a superadmin-issued invitation, bind the account via the server first
    if (inviteToken.trim()) {
      if (!hasConfirmedPhone(sbUser)) {
        setStep("link-phone");
        setSuccess("Please verify your mobile number via SMS OTP to activate your admin invitation.");
        return;
      }

      const acceptRes = await fetch("/api/admin/invitations/accept", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ token: inviteToken.trim() }),
      });
      const acceptData = await acceptRes.json().catch(() => ({}));
      if (!acceptRes.ok) {
        setError(acceptData.error || "Could not accept this administrator invitation.");
        return;
      }
      setInviteToken("");
    }

    const res = await fetch("/api/admin/auth/verify", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (data.code === "PHONE_VERIFICATION_REQUIRED") {
        setStep("link-phone");
        setSuccess("One-time mobile OTP verification is required to unlock the admin console.");
        return;
      }
      if (data.code === "ADMIN_PROFILE_NOT_FOUND") {
        const sessionRes = await fetch("/api/auth/session", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({}),
        });
        const sessionData = await sessionRes.json().catch(() => ({}));
        if (sessionRes.status === 409 && sessionData.code === "LEGACY_ACCOUNT_EXISTS") {
          setEmail(sessionData.email || email);
          setStep("legacy-migrate");
          setError(
            "Existing admin account detected. Verify your previous password and mobile OTP to link it securely."
          );
          return;
        }
        setError("Access denied. This account does not have administrator privileges.");
        return;
      }
      setError(data.error || "Access denied. Administrator privilege is required.");
      return;
    }

    if (data.user) {
      setUser(data.user);
      setSuccess("Administrator access verified. Redirecting...");
      onAdminAuthenticated(data.user, token);
    }
  };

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
      applyAuthPersistence(true);
      if (mode === "link") {
        const { error: updateErr } = await supabase.auth.updateUser({
          phone: e164Phone,
        });
        if (updateErr) throw updateErr;
      } else {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          phone: e164Phone,
          options: { shouldCreateUser: false },
        });
        if (otpErr) throw otpErr;
      }

      setOtpMode(mode);
      setActivePhoneE164(e164Phone);
      setOtp("");
      setCooldown(OTP_COOLDOWN_SECONDS);
      setStep("verify-otp");
      setSuccess(`OTP sent to ${maskPhoneNumber(e164Phone)}.`);
      return true;
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
      return false;
    }
  };

  const handleGoogleSignIn = async () => {
    if (!supabase) return setError("Supabase Authentication is not configured yet.");
    resetMessages();
    setLoading(true);
    try {
      applyAuthPersistence(true);
      const redirectQuery = inviteToken.trim()
        ? `?invite=${encodeURIComponent(inviteToken.trim())}`
        : "";
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/admin/login${redirectQuery}`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
      setLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) return setError("Supabase Authentication is not configured yet.");
    if (!email.trim() || !password) return setError("Enter your email and password.");

    setLoading(true);
    try {
      applyAuthPersistence(true);
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (signInErr) throw signInErr;
      oauthCheckDoneRef.current = true;
      await verifyWithAdminBackend();
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleInviteAccountCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) return setError("Supabase Authentication is not configured yet.");
    if (!inviteToken.trim()) return setError("A valid invitation token is required.");
    const cleanEmail = email.trim().toLowerCase();
    const normalizedPhone = getNormalizedPhone();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return setError("Enter the invited email address.");
    }
    if (!normalizedPhone) return setError("Enter the invited mobile number.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");

    setLoading(true);
    try {
      applyAuthPersistence(true);
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: name.trim() || undefined } },
      });

      if (signUpErr) {
        const msg = String(signUpErr.message || "").toLowerCase();
        if (signUpErr.code === "user_already_exists" || msg.includes("already registered")) {
          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (signInErr) throw signInErr;
          oauthCheckDoneRef.current = true;
          if (!hasConfirmedPhone(signInData.user)) {
            await sendPhoneOtp("link", normalizedPhone);
          } else {
            await verifyWithAdminBackend();
          }
          return;
        }
        throw signUpErr;
      }

      if (!data.session) {
        setSuccess(
          "Account created. Please confirm your email address, then sign in at this invitation link to complete mobile verification."
        );
        return;
      }

      oauthCheckDoneRef.current = true;
      await sendPhoneOtp("link", normalizedPhone);
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSignInStart = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const normalizedPhone = getNormalizedPhone();
    if (!normalizedPhone) return setError("Enter a valid mobile number.");
    setLoading(true);
    try {
      await sendPhoneOtp("signin", normalizedPhone);
    } finally {
      setLoading(false);
    }
  };

  const handleLinkPhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const normalizedPhone = getNormalizedPhone();
    if (!normalizedPhone) return setError("Enter a valid mobile number.");
    setLoading(true);
    try {
      const { data } = await supabase!.auth.getSession();
      await sendPhoneOtp(data.session?.user ? "link" : "signin", normalizedPhone);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) return setError("Supabase Authentication is not configured yet.");
    const cleanOtp = otp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) return setError("Enter the 6-digit OTP code.");
    if (!activePhoneE164) return setError("OTP session expired. Request a new code.");

    setLoading(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        phone: activePhoneE164,
        token: cleanOtp,
        type: otpMode === "link" ? "phone_change" : "sms",
      });
      if (verifyErr) throw verifyErr;
      oauthCheckDoneRef.current = true;
      await verifyWithAdminBackend();
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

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

  const handleLegacyMigrate = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!hasConfirmedPhone(supabaseUser)) {
      setStep("link-phone");
      setError("Verify your mobile number via SMS OTP first.");
      return;
    }
    if (!email.trim() || !legacyPassword) {
      return setError("Enter your existing admin email and previous password.");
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
        setError(data.error || "Could not verify existing admin account.");
        return;
      }
      await verifyWithAdminBackend();
    } catch (err: any) {
      setError(err?.message || "Account linking request failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) return setError("Supabase Authentication is not configured yet.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError("Enter a valid administrator email address.");
    }
    setLoading(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: `${window.location.origin}/admin/login` }
      );
      if (resetErr) throw resetErr;
      setSuccess("Password reset link sent to your email inbox.");
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSetNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!supabase) return setError("Supabase Authentication is not configured yet.");
    if (newPassword.length < 8) return setError("Password must be at least 8 characters.");
    setLoading(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) throw updateErr;
      clearPasswordRecoveryMode();
      setNewPassword("");
      setSuccess("Password updated. Verifying admin access...");
      await verifyWithAdminBackend();
    } catch (err: any) {
      setError(getSupabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    resetMessages();
    oauthCheckDoneRef.current = false;
    await signOutSupabase().catch(() => {});
    setOtp("");
    setPassword("");
    setStep(inviteToken ? "invite-setup" : "main");
  };

  const phoneConfirmed = hasConfirmedPhone(supabaseUser);

  return (
    <div className="min-h-[78vh] flex items-center justify-center px-4 py-10 sm:py-14 bg-canvas transition-colors">
      <div className="w-full max-w-[440px] bg-surface rounded-2xl border border-line shadow-[var(--shadow-card)] p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="mb-3.5 h-12 w-12 rounded-xl bg-white border border-slate-200/90 dark:border-slate-700/70 p-1.5 flex items-center justify-center shadow-xs">
            <JanuzenLogo size={36} className="rounded-md" />
          </div>
          <p className="text-xs font-semibold tracking-wide text-muted mb-1">
            Januzen Enterprises LLP · Admin Console
          </p>
          <h1 className="font-display text-2xl font-bold text-ink tracking-tight text-balance">
            {step === "invite-setup"
              ? "Activate admin invitation"
              : step === "verify-otp"
              ? "Verify mobile number"
              : step === "link-phone"
              ? "Link verified mobile"
              : step === "forgot-password"
              ? "Reset admin password"
              : step === "reset-password"
              ? "Choose new password"
              : step === "legacy-migrate"
              ? "Link existing admin"
              : "Administrator sign in"}
          </h1>
          <p className="text-sm text-muted mt-1.5 max-w-[34ch] leading-relaxed">
            {step === "invite-setup"
              ? "Use the email and mobile number invited by a superadmin."
              : step === "verify-otp"
              ? "Enter the 6-digit SMS code to finish admin verification."
              : step === "link-phone"
              ? "Administrator accounts require a verified mobile number."
              : step === "forgot-password"
              ? "We'll send a secure Supabase password reset link."
              : step === "reset-password"
              ? "Set a strong password (minimum 8 characters)."
              : step === "legacy-migrate"
              ? "Confirm your previous password to preserve your admin ID and access."
              : "Authorized staff only. Protected by Supabase Auth and mobile OTP."}
          </p>
        </div>

        {!isSupabaseClientConfigured && (
          <div className="mb-5 p-3 rounded-xl bg-accent-soft border border-accent/35 text-ink text-xs flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-accent-hover shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Supabase setup required</p>
              <p className="mt-0.5 text-muted">
                Configure <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, and server Supabase Auth secrets to sign in.
              </p>
            </div>
          </div>
        )}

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

        {/* ================= MAIN ADMIN LOGIN ================= */}
        {step === "main" && (
          <>
            <button
              type="button"
              disabled={loading || !isSupabaseClientConfigured}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.51 5.51 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.12A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.25 14.27A7.2 7.2 0 0 1 4.87 12c0-.79.14-1.56.38-2.27V6.61H1.25A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.39l4-3.12z" />
                <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.61l4 3.12C6.2 6.88 8.86 4.76 12 4.76z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-muted">
              <div className="h-px flex-1 bg-line" />
              <span>or</span>
              <div className="h-px flex-1 bg-line" />
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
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
            </div>

            {loginMethod === "email" ? (
              <form onSubmit={handleEmailSignIn} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Admin Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@januzen.com"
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

                <button
                  type="submit"
                  disabled={loading || !isSupabaseClientConfigured}
                  className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed mt-1"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  Sign In to Admin Console
                </button>
              </form>
            ) : (
              <form onSubmit={handlePhoneSignInStart} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">Registered Mobile Number</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      aria-label="Country code"
                      className="w-16 px-2 py-2.5 rounded-xl border border-line bg-surface-muted text-sm font-semibold text-ink text-center outline-none"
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
                  className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed mt-1"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
                  Send Admin OTP
                </button>
              </form>
            )}

            <div className="mt-5 flex flex-col items-center gap-2 text-xs text-muted">
              <button
                type="button"
                onClick={() => {
                  resetMessages();
                  setStep("legacy-migrate");
                }}
                className="font-semibold text-primary hover:underline cursor-pointer"
              >
                Link an existing admin account
              </button>
            </div>
          </>
        )}

        {/* ================= INVITATION ACCEPTANCE (INVITE-ONLY) ================= */}
        {step === "invite-setup" && (
          <form onSubmit={handleInviteAccountCreate} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-surface-muted border border-line text-xs text-muted flex items-start gap-2">
              <KeyRound className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span>
                Your assigned role is enforced by the server-side invitation record. Public admin signup is disabled.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Invited Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="invited@januzen.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Invited Mobile Number</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-16 px-2 py-2.5 rounded-xl border border-line bg-surface-muted text-sm font-semibold text-ink text-center outline-none"
                />
                <input
                  type="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="9876543210"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Password</label>
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !isSupabaseClientConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Verify Mobile & Accept Invitation
            </button>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || !isSupabaseClientConfigured}
              className="w-full py-2.5 px-4 rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink font-semibold text-xs cursor-pointer disabled:opacity-55"
            >
              Or accept using Google account
            </button>

            <button
              type="button"
              onClick={() => {
                setInviteToken("");
                resetMessages();
                setStep("main");
              }}
              className="w-full py-2 text-xs font-semibold text-muted hover:text-ink inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Admin Sign In
            </button>
          </form>
        )}

        {/* ================= LINK PHONE ================= */}
        {step === "link-phone" && (
          <form onSubmit={handleLinkPhoneSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Mobile Number</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-16 px-2 py-2.5 rounded-xl border border-line bg-surface-muted text-sm font-semibold text-ink text-center outline-none"
                />
                <div className="relative flex-1">
                  <Phone className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="9876543210"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none tabular-nums"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isSupabaseClientConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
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

        {/* ================= VERIFY OTP ================= */}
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
              className="w-full py-3.5 text-center font-mono text-2xl font-bold tracking-[0.42em] rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none tabular-nums"
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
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
                className="font-semibold text-primary hover:underline disabled:text-muted disabled:no-underline cursor-pointer tabular-nums"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        {/* ================= LEGACY ADMIN MIGRATION ================= */}
        {step === "legacy-migrate" && (
          <form onSubmit={handleLegacyMigrate} className="space-y-3.5">
            {!phoneConfirmed && (
              <div className="p-3.5 rounded-xl bg-surface-muted border border-line text-xs text-muted leading-relaxed">
                <p className="font-semibold text-ink mb-1">Step 1: Verify your mobile number</p>
                <p>Complete SMS OTP verification first, then return to confirm your previous admin password.</p>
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
              <label className="block text-xs font-semibold text-ink mb-1.5">Existing Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@januzen.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Previous Admin Password</label>
              <input
                type="password"
                required
                value={legacyPassword}
                onChange={(e) => setLegacyPassword(e.target.value)}
                placeholder="Enter your existing password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !phoneConfirmed}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Verify & Link Admin Account
            </button>

            <button
              type="button"
              onClick={() => {
                resetMessages();
                setStep("main");
              }}
              className="w-full py-2 text-xs font-semibold text-muted hover:text-ink inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Admin Sign In
            </button>
          </form>
        )}

        {/* ================= FORGOT PASSWORD ================= */}
        {step === "forgot-password" && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">Admin Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@januzen.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isSupabaseClientConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Send Reset Link
            </button>

            <button
              type="button"
              onClick={() => {
                resetMessages();
                setStep("main");
              }}
              className="w-full py-2 text-xs font-semibold text-muted hover:text-ink inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Admin Sign In
            </button>
          </form>
        )}

        {/* ================= SET NEW PASSWORD (RECOVERY) ================= */}
        {step === "reset-password" && (
          <form onSubmit={handleSetNewPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5">New Admin Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-line bg-canvas/50 dark:bg-canvas text-sm text-ink focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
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
              className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-primary-fg font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Update Password & Verify Access
            </button>
          </form>
        )}

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-line flex items-center justify-between text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" />
            Supabase Auth + OTP
          </span>
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="hover:text-ink underline cursor-pointer"
          >
            Back to store
          </button>
        </div>
      </div>
    </div>
  );
}
