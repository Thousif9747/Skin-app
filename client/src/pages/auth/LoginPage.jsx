import React, { useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, LogIn, UserPlus, Stethoscope } from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { Card, Field, Notice, Spinner } from "../../components/ui";

export default function LoginPage() {
  const { authenticate, user, loading, sessionError } = useContext(AuthContext);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registration, setRegistration] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) navigate(user.role === "ADMIN" ? "/admin" : "/assess", { replace: true });
  }, [user, navigate]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const account = await authenticate(email.trim(), password, registration);
      if (!account && registration) {
        setRegistration(false);
        setNotice("Account created. Check your email for any verification instructions, then sign in.");
      } else if (!account) {
        setError("Could not start your session. Please try again.");
      }
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <header className="text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
          <Stethoscope className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">{registration ? "Create account" : "Sign in"}</h1>
        <p className="mt-1 text-sm text-slate-600">Admin access is required to edit the knowledge base.</p>
      </header>

      {(error || sessionError) && (
        <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>
          {error || sessionError}
        </Notice>
      )}

      {notice && <p role="status" className="text-sm text-slate-700">{notice}</p>}
      <Card className="p-6">
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Email" htmlFor="login-email">
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
              required
            />
          </Field>
          <Field label="Password" htmlFor="login-password">
            <input
              id="login-password"
              type="password"
              autoComplete={registration ? "new-password" : "current-password"}
              minLength={registration ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              required
            />
          </Field>
          <button
            type="submit"
            disabled={busy || loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Spinner /> : registration ? <UserPlus className="h-4 w-4" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />}
            {registration ? "Create account" : "Sign in"}
          </button>
        </form>

        <button type="button" disabled={busy || loading} onClick={() => {
          setRegistration(!registration);
          setPassword("");
          setError("");
          setNotice("");
        }} className="mt-4 w-full text-sm font-medium text-blue-700 hover:underline">
          {registration ? "Already have an account? Sign in" : "Create an account"}
        </button>
      </Card>

    </div>
  );
}
