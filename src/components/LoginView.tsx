import React from "react";
import {
  safeLocalStorage as localStorage,
  safeSessionStorage as sessionStorage,
} from "../utils/storage";
import {
  User as UserIcon,
  Lock,
  Mail,
  Phone,
  Book,
  KeyRound,
  HelpCircle,
} from "lucide-react";
import { User } from "../types";
import { JanuzenLogo } from "./Logos";

const SECURITY_QUESTIONS = [
  "What was your childhood nickname?",
  "What is your favorite book?",
  "What was the name of your first school?",
  "What city were you born in?",
  "What is your favorite food?",
];

interface LoginViewProps {
  onLoginSuccess: (user: User, token: string) => void;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  navigationParams: Record<string, any>;
}

export default function LoginView({
  onLoginSuccess,
  onNavigate,
  navigationParams,
}: LoginViewProps) {
  const [activeTab, setActiveTab] = React.useState<"login" | "register" | "recover">("login");
  const [isAdminMode, setIsAdminMode] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState("");

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [rememberMe, setRememberMe] = React.useState(true);
  const [adminKey, setAdminKey] = React.useState("");

  const [securityQuestion, setSecurityQuestion] = React.useState(SECURITY_QUESTIONS[0]);
  const [securityAnswer, setSecurityAnswer] = React.useState("");
  const [recoveryStep, setRecoveryStep] = React.useState<1 | 2>(1);
  const [newPassword, setNewPassword] = React.useState("");
  const [retrievedQuestion, setRetrievedQuestion] = React.useState("");
  const [recoverySuccess, setRecoverySuccess] = React.useState("");

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");
    setRecoverySuccess("");

    try {
      if (activeTab === "recover") {
        if (recoveryStep === 1) {
          const res = await fetch(
            `/api/auth/security-question?email=${encodeURIComponent(email)}`
          );
          const data = await res.json();
          if (res.ok) {
            setRetrievedQuestion(data.securityQuestion);
            setRecoveryStep(2);
          } else {
            setErrorMessage(data.error || "No registered account found with this email.");
          }
        } else {
          const res = await fetch("/api/auth/recover-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, securityAnswer, newPassword }),
          });
          const data = await res.json();
          if (res.ok) {
            setRecoverySuccess("Password reset successfully! Please sign in below.");
            setActiveTab("login");
            setRecoveryStep(1);
            setSecurityAnswer("");
            setNewPassword("");
            setPassword("");
          } else {
            setErrorMessage(data.error || "Incorrect security answer. Please try again.");
          }
        }
        setLoading(false);
        return;
      }

      const endpoint = activeTab === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload: Record<string, any> = { email, password };

      if (activeTab === "register") {
        payload.name = name;
        payload.phone = phone;
        payload.address = address;
        payload.securityQuestion = securityQuestion;
        payload.securityAnswer = securityAnswer;
        if (isAdminMode) {
          payload.role = "admin";
          payload.adminKey = adminKey;
        } else {
          payload.role = "customer";
        }
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        if (rememberMe) {
          localStorage.setItem("januzen_token", data.token);
          localStorage.setItem("januzen_user", JSON.stringify(data.user));
        } else {
          sessionStorage.setItem("januzen_token", data.token);
          sessionStorage.setItem("januzen_user", JSON.stringify(data.user));
        }

        onLoginSuccess(data.user, data.token);

        if (navigationParams.redirectAfter) {
          onNavigate(navigationParams.redirectAfter);
        } else {
          onNavigate(data.user.role === "admin" ? "admin" : "home");
        }
      } else {
        setErrorMessage(data.error || "Sign-in failed. Please verify your credentials.");
      }
    } catch {
      setErrorMessage("Could not connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const toggleTab = (tab: "login" | "register" | "recover") => {
    setActiveTab(tab);
    setErrorMessage("");
    setRecoverySuccess("");
    setEmail("");
    setPassword("");
    setAdminKey("");
    setSecurityAnswer("");
    setNewPassword("");
    setRecoveryStep(1);
  };

  const inputClass =
    "w-full rounded-lg border border-line bg-canvas py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:opacity-60";

  return (
    <div className="mx-auto my-10 max-w-md px-4 sm:my-14">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
        {/* Header */}
        <div className="space-y-3 border-b border-line bg-canvas px-6 py-7 text-center">
          <div className="flex justify-center">
            <JanuzenLogo size={48} />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-ink">
              {activeTab === "login"
                ? "Welcome Back"
                : activeTab === "register"
                  ? "Create Your Account"
                  : "Reset Password"}
            </h1>
            <p className="mt-1 text-xs text-muted">
              Januzen Enterprises LLP · JA Stationery &amp; Levra Essentials
            </p>
          </div>
        </div>

        {/* Mode Tabs */}
        {activeTab !== "recover" && (
          <div className="grid grid-cols-2 border-b border-line">
            <button
              type="button"
              onClick={() => toggleTab("login")}
              className={`cursor-pointer border-b-2 py-3 text-xs font-semibold transition-colors ${
                activeTab === "login"
                  ? "border-primary bg-surface text-primary"
                  : "border-transparent bg-canvas text-muted hover:text-ink"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => toggleTab("register")}
              className={`cursor-pointer border-b-2 py-3 text-xs font-semibold transition-colors ${
                activeTab === "register"
                  ? "border-primary bg-surface text-primary"
                  : "border-transparent bg-canvas text-muted hover:text-ink"
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        <div className="space-y-5 p-6">
          {recoverySuccess && (
            <div className="rounded-xl border border-success/25 bg-success-soft p-3.5 text-xs font-medium text-success">
              {recoverySuccess}
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl border border-sale/30 bg-sale-soft p-3.5 text-xs font-medium text-sale">
              {errorMessage}
            </div>
          )}

          {activeTab === "register" && (
            <div className="flex items-center justify-between rounded-xl border border-line bg-canvas px-3.5 py-2.5">
              <span className="text-xs text-muted">Register as Administrator?</span>
              <button
                type="button"
                onClick={() => {
                  setIsAdminMode(!isAdminMode);
                  setAdminKey("");
                }}
                className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  isAdminMode
                    ? "border-accent bg-accent text-white"
                    : "border-line bg-surface text-muted hover:text-ink"
                }`}
              >
                {isAdminMode ? "Admin Active" : "Customer"}
              </button>
            </div>
          )}

          {activeTab === "recover" ? (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div className="rounded-xl border border-accent/25 bg-accent-soft p-3.5 text-xs leading-relaxed text-ink">
                Enter your registered email address and answer your security question to set a new
                password.
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">Email Address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="email"
                    required
                    disabled={recoveryStep === 2}
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {recoveryStep === 2 && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">
                      Security Question
                    </label>
                    <div className="rounded-lg border border-line bg-canvas p-3 text-xs font-medium text-ink">
                      {retrievedQuestion}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">Your Answer</label>
                    <input
                      type="text"
                      required
                      placeholder="Enter your answer"
                      value={securityAnswer}
                      onChange={(e) => setSecurityAnswer(e.target.value)}
                      className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">New Password</label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="password"
                        required
                        placeholder="At least 6 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full cursor-pointer rounded-lg bg-primary py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {loading
                  ? "Checking..."
                  : recoveryStep === 1
                    ? "Continue"
                    : "Update Password"}
              </button>

              <div className="flex items-center justify-between border-t border-line pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => toggleTab("login")}
                  className="cursor-pointer font-medium text-muted hover:text-primary"
                >
                  Back to Sign In
                </button>
                {recoveryStep === 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryStep(1);
                      setSecurityAnswer("");
                      setNewPassword("");
                    }}
                    className="cursor-pointer font-medium text-primary hover:underline"
                  >
                    Use different email
                  </button>
                )}
              </div>
            </form>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {activeTab === "register" && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-ink">Full Name</label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="text"
                      required
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">Email Address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-ink">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {activeTab === "register" && (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">Phone Number</label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="tel"
                        placeholder="+91 96665 88553"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">
                      Default Delivery Address
                    </label>
                    <div className="relative">
                      <Book className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="text"
                        placeholder="Street, area, landmark"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">
                      Security Question (for password recovery)
                    </label>
                    <select
                      value={securityQuestion}
                      onChange={(e) => setSecurityQuestion(e.target.value)}
                      className="w-full cursor-pointer rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                    >
                      {SECURITY_QUESTIONS.map((q, i) => (
                        <option key={i} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-ink">Security Answer</label>
                    <div className="relative">
                      <HelpCircle className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="text"
                        required
                        placeholder="Answer for recovery"
                        value={securityAnswer}
                        onChange={(e) => setSecurityAnswer(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {isAdminMode && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-accent">
                        Admin Verification Key
                      </label>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
                        <input
                          type="password"
                          required
                          placeholder="Enter admin key"
                          value={adminKey}
                          onChange={(e) => setAdminKey(e.target.value)}
                          className="w-full rounded-lg border border-accent/40 bg-accent-soft py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none"
                        />
                      </div>
                      <p className="text-[11px] text-muted">
                        Required to register an administrator account.
                      </p>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center justify-between pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 cursor-pointer rounded border-line accent-primary"
                  />
                  Keep me signed in
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full cursor-pointer rounded-lg bg-primary py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
              >
                {loading
                  ? "Verifying..."
                  : activeTab === "login"
                    ? "Sign In"
                    : "Create Account"}
              </button>

              {activeTab === "login" && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => toggleTab("recover")}
                    className="cursor-pointer text-xs font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
