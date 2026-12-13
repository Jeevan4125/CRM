import { useEffect, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { EnzoLogo } from "./EnzoLogo";
import { ClerkOAuthCallback, ClerkSocialOptions } from "./ClerkSocialAuth";
import {
  loginWithMfa,
  register,
  requestPasswordReset,
  resetPassword,
  verifyEmail,
} from "../lib/crmApi";

type AuthPageProps = {
  onAuthenticated: (newWorkspace?: boolean, newUser?: boolean) => void;
};

export function AuthPage({ onAuthenticated }: AuthPageProps) {
  const invitationToken = new URLSearchParams(window.location.search).get("invitation") ?? undefined;
  const clerkConfigured = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">(() => {
    if (window.location.pathname === "/reset-password") return "reset";
    if (window.location.pathname === "/login" || window.location.pathname === "/verify-email") return "login";
    return "register";
  });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    organizationName: "",
    role: "SALES_REP",
  });

  useEffect(() => {
    if (window.location.pathname !== "/verify-email") return;
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setError("Verification link is invalid.");
      return;
    }
    verifyEmail(token)
      .then(() => {
        setMode("login");
        navigate("/login", { replace: true });
        setError("Email verified. Sign in to continue.");
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to verify email."));
  }, [navigate]);

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await loginWithMfa({
          email: form.email,
          password: form.password,
          totpCode,
        });
      } else {
        if (mode === "forgot") {
          await requestPasswordReset(form.email);
          setError("If the account exists, a password reset email was sent.");
          setBusy(false);
          return;
        }
        if (mode === "reset") {
          const token = new URLSearchParams(window.location.search).get("token") ?? "";
          await resetPassword(token, form.password);
          setMode("login");
          navigate("/login", { replace: true });
          setError("Password reset. Sign in with your new password.");
          setBusy(false);
          return;
        }
        const [firstName, ...lastNameParts] = form.fullName.trim().split(/\s+/);
        await register({
          firstName,
          lastName: lastNameParts.join(" ") || firstName,
          email: form.email,
          password: form.password,
          organizationName: form.organizationName,
          role: form.role,
          invitationToken,
        });
      }
      onAuthenticated(mode === "register" && !invitationToken, mode === "register");
    } catch (reason) {
      if (reason instanceof Error && reason.message === "MFA_REQUIRED") {
        setMfaRequired(true);
        setError("Enter the 6-digit code from your authenticator app.");
        setBusy(false);
        return;
      }
      setError(
        reason instanceof Error ? reason.message : "Unable to continue.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (window.location.pathname === "/sso-callback") {
    return <ClerkOAuthCallback configured={clerkConfigured} onAuthenticated={onAuthenticated} />;
  }

  return (
    <main className={`auth-shell ${mode === "register" ? "auth-register" : ""}`}>
      <section className="auth-story">
        <div className="auth-brand">
          <EnzoLogo className="auth-brand-logo" />
        </div>
        <div className="auth-story-copy">
          <div className="eyebrow">
            <Sparkles size={15} /> Revenue operations, made visible
          </div>
          <h1>Turn every customer conversation into momentum.</h1>
          <p>
            One calm workspace for your pipeline, people, deals, and customer
            relationships.
          </p>
        </div>
        <div className="auth-story-footer">
          <span className="status-dot" /> Trusted workspace for modern revenue
          teams
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-top">
          <span className="mobile-brand">
            <EnzoLogo className="auth-mobile-logo" />
          </span>
          <span className="secure-label">
            <LockKeyhole size={14} /> Secure workspace
          </span>
        </div>
        <div className="auth-card">
          <div className="auth-heading">
            <p className="auth-kicker">
              {mode === "register"
                ? "Start your workspace"
                : mode === "forgot"
                  ? "Recover access"
                  : mode === "reset"
                    ? "Choose a new password"
                    : "Welcome back"}
            </p>
            <h2>
              {mode === "register"
                ? "Get started free."
                : mode === "forgot"
                  ? "Reset your password."
                  : mode === "reset"
                    ? "Set a new password."
                    : "Sign in to Enzo."}
            </h2>
            <p>
              {mode === "register"
                ? "No credit card required. Set up your team in minutes."
                : mode === "forgot"
                  ? "Enter your work email and we will send a secure reset link."
                  : mode === "reset"
                    ? "Use a strong password with at least 8 characters."
                    : "Pick up exactly where your team left off."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === "register" && (
              <label>
                Full name
                <span className="field-wrap">
                  <UserRound size={17} />
                  <input
                    required
                    value={form.fullName}
                    onChange={(event) =>
                      updateField("fullName", event.target.value)
                    }
                    placeholder="Alex Morgan"
                  />
                </span>
              </label>
            )}
            {mode !== "reset" && <label>
              Work email
              <span className="field-wrap">
                <Mail size={17} />
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder="you@company.com"
                />
              </span>
            </label>}
            {mode !== "forgot" && <label>
              Password
              <span className="field-wrap">
                <LockKeyhole size={17} />
                <input
                  required
                  minLength={8}
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(event) =>
                    updateField("password", event.target.value)
                  }
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>}
            {mode === "register" && (
              <label>
                Company or workspace name
                <span className="field-wrap">
                  <Sparkles size={17} />
                  <input
                    required
                    value={form.organizationName}
                    onChange={(event) =>
                      updateField("organizationName", event.target.value)
                    }
                    placeholder="Northwind Studio"
                  />
                </span>
              </label>
            )}
            {mode === "register" && !invitationToken && (
              <label>
                Your role
                <span className="field-wrap">
                  <UserRound size={17} />
                  <select
                    className="min-w-0 flex-1 border-0 bg-transparent text-slate-800 outline-none"
                    value={form.role}
                    onChange={(event) => updateField("role", event.target.value)}
                    aria-label="Your role"
                  >
                    <option value="SALES_REP">Employee</option>
                    <option value="SALES_MANAGER">Manager</option>
                  </select>
                </span>
                <small className="mt-1 block text-[11px] font-normal text-slate-500">
                  This role cannot manage workspace roles or invitations.
                </small>
              </label>
            )}
            {mode === "login" && mfaRequired && (
              <label>
                Authenticator code
                <span className="field-wrap">
                  <LockKeyhole size={17} />
                  <input
                    required
                    inputMode="numeric"
                    value={totpCode}
                    onChange={(event) => setTotpCode(event.target.value)}
                    placeholder="6-digit code"
                  />
                </span>
              </label>
            )}
            {error && <p className="auth-error">{error}</p>}
            <button className="auth-submit" disabled={busy} type="submit">
              {busy
                ? "Connecting..."
                : mode === "register"
                  ? "Create workspace"
                  : mode === "forgot"
                    ? "Send reset email"
                    : mode === "reset"
                      ? "Reset password"
                      : "Sign in"}{" "}
              <ArrowRight size={18} />
            </button>
          </form>

          {(mode === "login" || mode === "register") && !mfaRequired && (
            <ClerkSocialOptions
              configured={clerkConfigured}
              isRegister={mode === "register"}
              organizationName={form.organizationName}
              role={form.role}
              invitationToken={invitationToken}
            />
          )}

          <p className="auth-switch">
            {mode === "register"
              ? "Already have an account?"
              : mode === "forgot" || mode === "reset"
                ? "Remembered your password?"
                : "New to Enzo?"}{" "}
            <button
              type="button"
              onClick={() => {
                const nextMode = mode === "register" ? "login" : mode === "login" ? "register" : "login";
                setMode(nextMode);
                navigate(nextMode === "register" ? "/register" : "/login", { replace: true });
                setError("");
              }}
            >
              {mode === "register" ? "Sign in" : mode === "forgot" || mode === "reset" ? "Sign in" : "Create a workspace"}
            </button>
          </p>
          {mode === "login" && <p className="auth-switch"><button type="button" onClick={() => setMode("forgot")}>Forgot password?</button></p>}
        </div>
      </section>
    </main>
  );
}
