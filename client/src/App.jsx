import React, { useState, useContext } from "react";
import { Routes, Route, Navigate, Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, Stethoscope, LogOut } from "lucide-react";
import { AuthContext } from "./context/AuthContext";
import LoginPage from "./pages/auth/LoginPage";
import AssessmentPage from "./pages/assessment/AssessmentPage";
import AdminPage from "./pages/admin/AdminPage";
import CaseHistoryPage from "./pages/CaseHistoryPage";
import PatternsPage from "./pages/PatternsPage";
import MultiAssessPage from "./pages/MultiAssessPage";
import PairAssessPage from "./pages/PairAssessPage";
import ProtectedRoute from "./components/ProtectedRoute";

const linkClass = ({ isActive }) =>
  `border-b-2 px-1 py-2 text-sm font-medium transition ${
    isActive
      ? "border-blue-600 text-blue-700"
      : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
  }`;

export default function App() {
  const { user, isAuthenticated, logout } = useContext(AuthContext);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const close = () => setOpen(false);
  const links = (
    <>
      <NavLink to="/assess" className={linkClass} onClick={close}>
        Assessment
      </NavLink>
      <NavLink to="/patterns" className={linkClass} onClick={close}>
        Drug → Rash
      </NavLink>
      <NavLink to="/multi" className={linkClass} onClick={close}>
        Multi-drug
      </NavLink>
      <NavLink to="/pair" className={linkClass} onClick={close}>
        Pair Check
      </NavLink>
      {isAuthenticated && user?.role === "ADMIN" && (
        <NavLink to="/admin" className={linkClass} onClick={close}>
          Admin Panel
        </NavLink>
      )}
      <NavLink to="/cases" className={linkClass} onClick={close}>
        Case History
      </NavLink>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/assess" onClick={close} className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold text-slate-900">Drug Rash Probability</span>
          </Link>

          <div className="hidden items-center gap-6 md:flex">{links}</div>

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <>
                <span className="max-w-[180px] truncate text-xs text-slate-500">{user?.email}</span>
                <button
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
                </button>
              </>
            ) : (
              <NavLink
                to="/auth"
                onClick={close}
                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                Login
              </NavLink>
            )}
          </div>

          <button
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg border border-slate-300 p-2 text-slate-700 md:hidden"
            aria-expanded={open}
            aria-label="Toggle navigation"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-3">{links}</div>
            <div className="mt-3 border-t border-slate-200 pt-3">
              {isAuthenticated ? (
                <button
                  onClick={() => {
                    logout();
                    close();
                  }}
                  className="text-sm font-medium text-slate-700"
                >
                  Log out ({user?.email})
                </button>
              ) : (
                <Link to="/auth" onClick={close} className="text-sm font-medium text-blue-700">
                  Login
                </Link>
              )}
            </div>
          </div>
        )}
      </nav>

      <main key={location.pathname} className="mx-auto max-w-4xl px-4 py-8">
        <Routes>
          <Route path="/" element={<Navigate to="/assess" replace />} />
          <Route path="/assess" element={<AssessmentPage />} />
          <Route path="/patterns" element={<PatternsPage />} />
          <Route path="/multi" element={<MultiAssessPage />} />
          <Route path="/pair" element={<PairAssessPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowed={["ADMIN"]}>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="/cases" element={<CaseHistoryPage />} />
          <Route path="/auth" element={<LoginPage />} />
        </Routes>
      </main>
    </div>
  );
}
