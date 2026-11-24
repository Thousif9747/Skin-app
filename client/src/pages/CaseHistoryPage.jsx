import React, { useState, useEffect, useMemo, useContext } from "react";
import axios from "axios";
import { Search, Clock3, Microscope, FileText, Filter } from "lucide-react";
import { format } from "date-fns";
import { ApiContext } from "../context/ApiContext";
import Disclaimer from "../components/Disclaimer";
import { Card, Notice, styleFor, Spinner } from "../components/ui";

const LABELS = ["Certain", "Probable", "Possible", "Unlikely", "Unrelated", "Unknown / Not established"];

export default function CaseHistoryPage() {
  const apiBase = useContext(ApiContext);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [label, setLabel] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    axios
      .get(`${apiBase}/cases`)
      .then((r) => setCases(r.data))
      .catch(() => setError("Could not load the case history."))
      .finally(() => setLoading(false));
  }, [apiBase]);

  const filtered = useMemo(() => {
    return cases.filter((c) => {
      const drug = c.drug?.genericName || "";
      const rash = c.rashType?.name || "";
      if (q && !`${drug} ${rash}`.toLowerCase().includes(q.toLowerCase())) return false;
      if (label && c.computedResult?.probabilityLabel !== label) return false;
      const d = new Date(c.createdAt);
      if (from && d < new Date(`${from}T00:00:00`)) return false;
      if (to && d > new Date(`${to}T23:59:59`)) return false;
      return true;
    });
  }, [cases, q, label, from, to]);

  const reset = () => { setQ(""); setLabel(""); setFrom(""); setTo(""); };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Case history</h1>
        <p className="mt-1 text-slate-600">Every assessment you run is stored here as an audit trail.</p>
      </header>

      <Card className="p-4 no-print">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search drug or rash type…"
              className="field-input pl-9"
              aria-label="Search cases"
            />
          </div>
          <select value={label} onChange={(e) => setLabel(e.target.value)} className="field-input" aria-label="Filter by probability">
            <option value="">All probabilities</option>
            {LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <div className="flex items-center gap-2">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field-input" aria-label="From date" />
            <span className="text-slate-400">–</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field-input" aria-label="To date" />
          </div>
        </div>
        {(q || label || from || to) && (
          <button onClick={reset} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
          </button>
        )}
      </Card>

      {error && <Notice tone="error">{error}</Notice>}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
          <Spinner /> Loading cases…
        </div>
      ) : cases.length === 0 ? (
        <Card className="p-12 text-center">
          <FileText className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-slate-600">No cases recorded yet.</p>
          <p className="mt-1 text-sm text-slate-400">Run an assessment and it will appear here.</p>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center text-slate-500">No cases match your filters.</Card>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            Showing {filtered.length} of {cases.length} case{cases.length === 1 ? "" : "s"}
          </p>
          {filtered.map((c) => {
            const r = c.computedResult || {};
            const s = styleFor(r.probabilityLabel);
            return (
              <Card key={c.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {c.drug?.genericName || "Unknown drug"}{" "}
                      <span className="font-normal text-slate-400">→</span>{" "}
                      {c.rashType?.name || "Unknown rash"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {format(new Date(c.createdAt), "PPPp")}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${s.chip}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
                    {r.probabilityLabel}
                    {r.probabilityScore != null ? ` · ${r.probabilityScore}` : ""}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                  <span><span className="text-slate-500">Latency:</span> {c.latencyDays} days</span>
                  <span><span className="text-slate-500">Duration:</span> {c.durationDays} days</span>
                  {c.systemicSymptoms?.length > 0 && (
                    <span><span className="text-slate-500">Symptoms:</span> {c.systemicSymptoms.join(", ")}</span>
                  )}
                </div>

                {(r.chronologyNote || r.systemicNote) && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {r.chronologyNote && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" /> Chronology
                        </p>
                        <p className="mt-1 text-sm leading-5 text-slate-700">{r.chronologyNote}</p>
                      </div>
                    )}
                    {r.systemicNote && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <Microscope className="h-3.5 w-3.5" aria-hidden="true" /> Systemic features
                        </p>
                        <p className="mt-1 text-sm leading-5 text-slate-700">{r.systemicNote}</p>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Disclaimer />
    </div>
  );
}
