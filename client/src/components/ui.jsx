import React from "react";

export const PROBABILITY_STYLES = {
  Certain: { chip: "bg-green-100 text-green-800 border-green-300", panel: "border-green-300 bg-green-50", dot: "bg-green-600" },
  Probable: { chip: "bg-blue-100 text-blue-800 border-blue-300", panel: "border-blue-300 bg-blue-50", dot: "bg-blue-600" },
  Possible: { chip: "bg-amber-100 text-amber-800 border-amber-300", panel: "border-amber-300 bg-amber-50", dot: "bg-amber-600" },
  Unlikely: { chip: "bg-orange-100 text-orange-800 border-orange-300", panel: "border-orange-300 bg-orange-50", dot: "bg-orange-600" },
  Unrelated: { chip: "bg-red-100 text-red-800 border-red-300", panel: "border-red-300 bg-red-50", dot: "bg-red-600" },
  Unknown: { chip: "bg-slate-100 text-slate-700 border-slate-300", panel: "border-slate-300 bg-slate-50", dot: "bg-slate-500" },
};

export function styleFor(label) {
  if (!label) return PROBABILITY_STYLES.Unknown;
  return PROBABILITY_STYLES[label] || PROBABILITY_STYLES.Unknown;
}

export function Card({ className = "", children }) {
  return <div className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>{children}</div>;
}

export function SectionHeader({ step, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      {step != null && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
          {step}
        </div>
      )}
      <div>
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
    </div>
  );
}

export function Field({ label, htmlFor, error, hint, children }) {
  return (
    <div>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-sm text-slate-500">{hint}</p>}
      {error && (
        <p className="field-error" role="alert">
          <span aria-hidden="true">⚠</span>
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function Notice({ tone = "info", title, children, icon }) {
  const tones = {
    info: "border-blue-200 bg-blue-50 text-blue-900",
    warn: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-red-300 bg-red-50 text-red-800",
    muted: "border-slate-200 bg-slate-50 text-slate-700",
  };
  return (
    <div className={`flex gap-2.5 rounded-lg border p-4 ${tones[tone]}`} role={tone === "error" ? "alert" : undefined}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-1 leading-6" : "leading-6"}>{children}</div>}
      </div>
    </div>
  );
}

export function Stat({ label, value }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-2xl font-semibold text-slate-900">{value}</p>
      <p className="text-sm text-slate-500">{label}</p>
    </Card>
  );
}

export function Spinner({ className = "h-5 w-5" }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}
