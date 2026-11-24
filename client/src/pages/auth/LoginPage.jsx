import React, { useState, useContext, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, LogIn, UserPlus, Stethoscope } from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { ApiContext } from "../../context/ApiContext";
import { Card, Field, Notice, Spinner } from "../../components/ui";

export default function LoginPage() {
  const { login, isAuthenticated } = useContext(AuthContext);
  const apiBase = useContext(ApiContext);
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("ADMIN");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated) navigate("/admin", { replace: true });
  }, [isAuthenticated, navigate]);

  const call = async (path, body) => {
    const { data } = await axios.post(`${apiBase}${path}`, body);
    login(data.token, data.user);
    navigate(data.user.role === "ADMIN" ? "/admin" : "/assess");
  };

  const onLogin = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await call("/auth/login", { email, password });
    } catch {
      setError("Those credentials were not recognised.");
    } finally {
      setBusy(false);
    }
  };

  const onRegister = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await call("/auth/register", { email, password, role });
    } catch (err) {
      setError(err?.response?.data?.error || "Could not create that account.");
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
        <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">Sign in</h1>
        <p className="mt-1 text-sm text-slate-600">Admin access is required to edit the knowledge base.</p>
      </header>

      {error && (
        <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>
          {error}
        </Notice>
      )}

      <Card className="p-6">
        <form onSubmit={onLogin} className="space-y-4" noValidate>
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
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              required
            />
          </Field>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {busy ? <Spinner /> : <LogIn className="h-4 w-4" aria-hidden="true" />} Sign in
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-slate-200" />
          <span className="text-xs uppercase tracking-wide text-slate-400">or</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={onRegister} className="space-y-4" noValidate>
          <Field label="New account email" htmlFor="reg-email" hint="Use the same email as above if you already signed in above.">
            <input
              id="reg-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
            />
          </Field>
          <Field label="New password" htmlFor="reg-password" hint="Minimum 8 characters.">
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              minLength={8}
            />
          </Field>
          <Field label="Role" htmlFor="reg-role" hint="Admin can edit the knowledge base. Viewer is read-only.">
            <select id="reg-role" value={role} onChange={(e) => setRole(e.target.value)} className="field-input">
              <option value="ADMIN">Admin</option>
              <option value="VIEWER">Viewer</option>
            </select>
          </Field>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" /> Create account
          </button>
        </form>
      </Card>

      <p className="text-center text-xs text-slate-400">
        Registration is open so you can set up the first account. Restrict it before any real deployment.
      </p>
    </div>
  );
}
