import React, { useState } from "react";
import { Download } from "lucide-react";

export default function ReportPdfButton({ result, details = {} }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function download() {
    setBusy(true);
    setError(false);
    try {
      const { saveAssessmentPdf } = await import("../reports/assessmentPdf");
      await saveAssessmentPdf(result, details);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="no-print">
      <button type="button" onClick={download} disabled={busy || details.drugLabelLoading}
        className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-900 disabled:opacity-60">
        <Download className="h-4 w-4" aria-hidden="true" />
        {details.drugLabelLoading ? "Loading label details…" : busy ? "Preparing PDF…" : "Download PDF"}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">Could not create the PDF. Try again.</p>}
    </div>
  );
}
