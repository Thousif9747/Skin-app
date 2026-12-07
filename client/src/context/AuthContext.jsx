import React, { createContext, useCallback, useEffect, useState } from "react";
import axios from "axios";
import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

export const AuthContext = createContext(null);

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;
const authClient = import.meta.env.MODE !== "demo" && authUrl
  ? createAuthClient(authUrl, { adapter: BetterAuthReactAdapter({ fetchOptions: { credentials: "include" } }) })
  : null;

const SESSION_TOKEN_KEY = "mims-session-token";

function rememberSessionToken(token) {
  if (typeof token === "string" && token) {
    try { sessionStorage.setItem(SESSION_TOKEN_KEY, token); } catch { /* sessionStorage unavailable */ }
  }
}

function storedSessionToken() {
  try { return sessionStorage.getItem(SESSION_TOKEN_KEY); } catch { return null; }
}

function clearSessionToken() {
  try { sessionStorage.removeItem(SESSION_TOKEN_KEY); } catch { /* ignore */ }
}

async function authHeaders() {
  // The session token from getSession() may be an opaque Better Auth session
  // token (32 chars) or a JWT (SDK injects it from the set-auth-jwt header).
  // Our backend accepts both (JWT via JWKS, opaque via neon_auth.session DB
  // lookup), so prefer whatever getSession returns — even when the cross-site
  // cookie is blocked and the /token endpoint cannot be used.
  let token = null;
  try {
    const { data: sessionData } = await authClient.getSession();
    token = sessionData?.session?.token || null;
  } catch {
    // fall through to stored token / token endpoints below
  }
  if (token) rememberSessionToken(token);
  if (!token) token = storedSessionToken();
  if (!token) {
    try {
      const fetched = typeof authClient.getToken === "function" ? await authClient.getToken() : null;
      token = fetched?.data?.token || null;
    } catch {
      // fall through to legacy token() below
    }
  }
  if (!token && typeof authClient.token === "function") {
    try {
      const fetched = await authClient.token();
      token = fetched?.data?.token || null;
    } catch {
      // no token available from any source
    }
  }
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  return { Authorization: `Bearer ${token}` };
}

async function loadUser() {
  const { data } = await axios.get("/api/auth/session", { headers: await authHeaders() });
  return data.user;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(authClient));
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    if (!authClient) return;
    let active = true;
    async function restore() {
      try {
        const { data, error } = await authClient.getSession();
        if (error) throw new Error(error.message);
        if (data?.user && active) {
          const currentUser = await loadUser();
          if (active) setUser(currentUser);
        }
      } catch {
        if (active) setSessionError("Could not restore your session. Please sign in again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    restore();
    return () => { active = false; };
  }, []);

  async function authenticate(email, password, register) {
    if (!authClient) throw new Error("Sign-in requires the live backend.");
    setSessionError("");
    const { data: authData, error } = register
      ? await authClient.signUp.email({ email, password, name: email.split("@")[0] })
      : await authClient.signIn.email({ email, password });
    if (error) throw new Error(error.message || "Authentication failed.");
    // Capture the opaque session token from the sign-in response body — this
    // works even when the cross-site session cookie is blocked by the browser.
    rememberSessionToken(authData?.token || authData?.session?.token);
    const { data, error: sessionError } = await authClient.getSession();
    if (sessionError) throw new Error(sessionError.message || "Could not check your session.");
    if (data?.session?.token) rememberSessionToken(data.session.token);
    if (!data?.user) return null;
    const currentUser = await loadUser();
    setUser(currentUser);
    return currentUser;
  }

  const logout = useCallback(async () => {
    setSessionError("");
    try {
      const { error } = await authClient.signOut();
      if (error) throw new Error(error.message);
      clearSessionToken();
      setUser(null);
    } catch {
      setSessionError("Could not sign out. Please try again.");
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, authenticate, logout, authHeaders, isAuthenticated: Boolean(user) }}>
      {children}
    </AuthContext.Provider>
  );
}
