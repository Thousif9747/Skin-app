import React, { useState } from "react";
import { Clock3 } from "lucide-react";

export default function AssessmentEvidence({ result, details }) {
  const [selected, setSelected] = useState(0);
  const entries = result.pairs || [{
    drugName: details.drug?.genericName || result.details?.drugName,
    rashTypeName: details.rashType?.name || result.details?.rashTypeName || result.resolution?.enteredMorphology,
    onsetWindow: result.details?.typicalOnsetWindow,
    ...result,
  }];
  const entry = entries[selected] || entries[0];
  if (!entry) return null;
  const latency = result.latencyDays ?? details.latencyDays;
  const references = Array.isArray(entry.references) ? entry.references : [];

  return (
    <section className="mt-5 space-y-3" aria-label="Assessment timeline and evidence">
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
        <h3 className="flex items-center gap-2 font-semibold text-slate-900">
          <Clock3 size={18} aria-hidden="true" /> Medication and rash timeline
        </h3>
        {entries.length > 1 && (
          <label className="field-label mt-3">
            Drug and rash combination
            <select className="field-input mt-1" value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
              {entries.map((item, index) => (
                <option key={`${item.drugId}-${item.rashTypeId}`} value={index}>{item.drugName} / {item.rashTypeName}</option>
              ))}
            </select>
          </label>
        )}
        <ol className="mt-3 space-y-3 border-l-2 border-blue-200 pl-4 text-sm text-slate-700">
          <li><span className="block font-semibold text-slate-900">{entry.drugName || "Medication"} started</span>{details.drugStartDate || "Date unavailable"}</li>
          <li><span className="block font-semibold text-slate-900">Rash onset</span>{details.rashOnsetDate || "Date unavailable"}</li>
        </ol>
        <p className="mt-3 text-sm font-medium text-blue-900">
          Latency {latency == null ? "unavailable" : `${latency} days`} · Documented onset window {entry.onsetWindow || "unavailable"}
        </p>
        {result.pairs && <p className="mt-2 text-sm text-slate-600">Uses the shared start date entered for this assessment.</p>}
      </div>
      <details className="rounded-xl border border-slate-200 bg-white p-4">
        <summary className="cursor-pointer font-semibold text-slate-900">Why this result?</summary>
        <dl className="mt-3 space-y-3 text-sm text-slate-700" aria-live="polite">
          <div><dt className="font-semibold">Rule-based likelihood</dt><dd>{entry.probabilityLabel || "Unavailable"}</dd></div>
          <div><dt className="font-semibold">Knowledge-base association</dt><dd>{entry.isDocumented ? "Documented in the knowledge base" : entry.isInferred ? `Class-based estimate — ${entry.evidenceBasis || "not a documented association"}` : "No documented association found"}</dd></div>
          <div><dt className="font-semibold">Timing</dt><dd>{entry.chronologyNote || "No timing evidence available."}</dd></div>
          <div><dt className="font-semibold">Reported features</dt><dd>{entry.systemicNote || "No feature comparison available."}</dd></div>
          {references.length > 0 && (
            <div>
              <dt className="font-semibold">References</dt>
              <dd><ul className="mt-1 list-disc pl-4">
                {references.map((reference, index) => (
                  <li key={index}>{reference.title || reference.journal || "Reference"}{reference.year ? ` (${reference.year})` : ""}</li>
                ))}
              </ul></dd>
            </div>
          )}
        </dl>
      </details>
    </section>
  );
}
