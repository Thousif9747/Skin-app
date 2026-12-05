import React, { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { Navigate } from "react-router-dom";

export default function ProtectedRoute({ children, allowed }) {
  const { user, isAuthenticated, loading } = useContext(AuthContext);
  if (loading) return <p role="status">Checking your session…</p>;
  if (!isAuthenticated) return <Navigate to="/auth" />;
  if (allowed && !allowed.includes(user?.role)) return <Navigate to="/assess" />;
  return children;
}
