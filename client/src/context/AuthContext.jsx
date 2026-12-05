import React, { createContext, useCallback, useEffect, useState } from "react";
import axios from "axios";
import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

export const AuthContext = createContext(null);

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;
const authClient = import.meta.env.MODE !== "demo" && authUrl
  ? createAuthClient(authUrl, { adapter: BetterAuthReactAdapter({ fetchOptions: { credentials: "include" } }) })
  : null;

async function authHeaders() {
  const { data, error } = await authClient.token();
  if (error || !data?.token) throw new Error("Your session has expired. Please sign in again.");
  return { Authorization: `Bearer ${data.token}` };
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
    const { error } = register
      ? await authClient.signUp.email({ email, password, name: email.split("@")[0] })
      : await authClient.signIn.email({ email, password });
    if (error) throw new Error(error.message || "Authentication failed.");
    const { data, error: sessionError } = await authClient.getSession();
    if (sessionError) throw new Error(sessionError.message || "Could not check your session.");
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
