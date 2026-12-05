import React, { useState } from "react";
import ReportPdfButton from "../components/ReportPdfButton";

export default function PatientSummaryPage() {
  const [summary, setSummary] = useState(null);

  function prepare(event) {
    event.preventDefault();
    setSummary(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="assessment-hero rounded-2xl border border-blue-100 p-5">
        <h1 className="text-2xl font-bold text-slate-900">Patient visit summary</h1>
        <p className="mt-2 text-sm text-slate-700">Write down what happened and download a copy to share with your clinician. The summary is created in this browser.</p>
      </header>
      <form onSubmit={prepare} onChange={() => setSummary(null)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <label className="field-label">Medicine name
          <input name="medicine" className="field-input mt-1" maxLength={120} required />
        </label>
        <label className="field-label">Dose or strength, if known
          <input name="dose" className="field-input mt-1" maxLength={120} />
        </label>
        <label className="field-label">Why you took the medicine
          <input name="reason" className="field-input mt-1" maxLength={180} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field-label min-w-0">When you started it
            <input type="date" name="start" className="field-input mt-1" />
          </label>
          <label className="field-label min-w-0">When the reaction started
            <input type="date" name="onset" className="field-input mt-1" />
          </label>
        </div>
        <label className="field-label">What you noticed
          <textarea name="observations" className="field-input mt-1" rows={4} maxLength={600} required />
        </label>
        <button type="submit" className="min-h-11 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800">
          Prepare summary
        </button>
      </form>
      {summary && (
        <section className="rounded-xl border border-blue-100 bg-blue-50 p-4" aria-live="polite">
          <h2 className="font-semibold text-slate-900">Share with your clinician</h2>
          <p className="mb-3 mt-1 text-sm text-slate-700">{summary.medicine}{summary.onset && ` · Reaction started ${summary.onset}`}</p>
          <ReportPdfButton result={{ patientSummary: summary }} />
        </section>
      )}
    </div>
  );
}
