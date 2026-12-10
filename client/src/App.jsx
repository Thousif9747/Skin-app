import React, { useContext } from "react";
import { Routes, Route, Navigate, Link, NavLink, useLocation } from "react-router-dom";
import { LogOut, ClipboardList, Search, Layers, Link2, History, Settings, UserRound } from "lucide-react";
import { AuthContext } from "./context/AuthContext";
import LoginPage from "./pages/auth/LoginPage";
import AssessmentPage from "./pages/assessment/AssessmentPage";
import AdminPage from "./pages/admin/AdminPage";
import CaseHistoryPage from "./pages/CaseHistoryPage";
import PatternsPage from "./pages/PatternsPage";
import MultiAssessPage from "./pages/MultiAssessPage";
import PairAssessPage from "./pages/PairAssessPage";
import ProtectedRoute from "./components/ProtectedRoute";
import LogoReveal from "./components/LogoReveal";
import PatientSummaryPage from "./pages/PatientSummaryPage";

const linkClass = ({ isActive }) =>
  `flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-center text-[10px] font-medium leading-tight transition sm:flex-row sm:gap-2 sm:px-3 sm:text-sm ${
    isActive
      ? "bg-blue-100 text-blue-900"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;

export default function App() {
  const { user, isAuthenticated, logout, sessionError } = useContext(AuthContext);
  const location = useLocation();

  const links = (
    <>
      <NavLink to="/assess" className={linkClass}>
        <ClipboardList size={18} aria-hidden="true" /> Assessment
      </NavLink>
      <NavLink to="/patterns" className={linkClass}>
        <Search size={18} aria-hidden="true" /> Drug → Rash
      </NavLink>
      <NavLink to="/multi" className={linkClass}>
        <Layers size={18} aria-hidden="true" /> Multi-drug
      </NavLink>
      <NavLink to="/pair" className={linkClass}>
        <Link2 size={18} aria-hidden="true" /> Pair Check
      </NavLink>
      <NavLink to="/cases" className={linkClass}>
        <History size={18} aria-hidden="true" /> Case History
      </NavLink>
    </>
  );

  return (
    <div className="app-shell min-h-screen bg-slate-50">
      <LogoReveal />
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-2 sm:px-6 lg:px-8">
          <Link to="/assess" className="flex min-h-11 items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}mims-derma.svg`} alt="" width={32} height={32} className="size-8 shrink-0" />
            <span className="text-lg font-bold tracking-tight text-slate-900">MIMS Derma</span>
          </Link>
          <div className="flex items-center gap-2">
            <NavLink to="/patient-summary" aria-label="Patient summary" title="Patient summary" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-blue-800 hover:bg-blue-50">
              <UserRound size={18} aria-hidden="true" />
              <span className="hidden sm:inline">Patient summary</span>
            </NavLink>
            {isAuthenticated ? (
              <>
                {user?.role === "ADMIN" && (
                  <NavLink to="/admin" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                    <Settings size={16} aria-hidden="true" /> <span className="hidden sm:inline">Admin Panel</span>
                  </NavLink>
                )}
                {sessionError && <span role="alert" className="text-sm text-red-700">{sessionError}</span>}
                <button type="button" onClick={logout}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
                  <LogOut size={16} aria-hidden="true" /> <span className="hidden sm:inline">Log out</span>
                </button>
              </>
            ) : (
              <NavLink to="/auth" className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700">
                Login
              </NavLink>
            )}
          </div>
        </div>
      </header>

      <main key={location.pathname} className="app-main mx-auto w-full min-w-0 max-w-6xl px-3 py-4 sm:px-6 sm:py-7 lg:px-8">
        {import.meta.env.MODE === "demo" && (
          <p className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-sm text-blue-900">
            Demo mode · Use fictional cases. Results are illustrative, and case history is stored in this browser.
          </p>
        )}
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
          <Route path="/patient-summary" element={<PatientSummaryPage />} />
        </Routes>
      </main>
      <nav aria-label="Main navigation" className="app-bottom-nav fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="mx-auto grid max-w-3xl grid-cols-5 gap-1 px-1.5 py-1.5 sm:gap-2 sm:px-4">
          {links}
        </div>
      </nav>
    </div>
  );
}
