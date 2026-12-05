import React, { useState, useEffect, useMemo, useContext } from "react";
import axios from "axios";
import {
  Search, X, ShieldCheck, ShieldAlert, Clock3, Microscope, Pill,
  Stethoscope, FileText, AlertTriangle,
} from "lucide-react";
import { ApiContext } from "../context/ApiContext";
import Disclaimer from "../components/Disclaimer";
import ReportPdfButton from "../components/ReportPdfButton";
import { Card, Notice, Stat, styleFor, Spinner } from "../components/ui";

export default function PatternsPage() {
  const apiBase = useContext(ApiContext);
  const [index, setIndex] = useState([]);
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showBrowser, setShowBrowser] = useState(true);

  useEffect(() => {
    axios.get(`${apiBase}/drug-patterns`).then((r) => setIndex(r.data)).catch(() => {});
  }, [apiBase]);

  const run = async (term) => {
    const t = term.trim();
    setLoading(true);
    setError("");
    try {
      const { data: res } = await axios.get(`${apiBase}/drug-patterns/search`, { params: { q: t } });
      setData(res);
      setShowBrowser(false);
    } catch {
      setError("Could not load the knowledge base.");
    } finally {
      setLoading(false);
    }
  };

  const totals = useMemo(() => {
    const drugsWithPatterns = index.filter((d) => d.patternCount > 0).length;
    const patterns = index.reduce((s, d) => s + d.patternCount, 0);
    return { drugsWithPatterns, patterns, totalDrugs: index.length };
  }, [index]);

  const clear = () => {
    setQ("");
    setData(null);
    setShowBrowser(true);
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Drug → rash patterns</h1>
        <p className="mt-1 max-w-2xl text-slate-600">
          The reverse question: before prescribing, which rash patterns are documented for this drug? Every row comes
          from your own knowledge base.
        </p>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Drugs in database" value={totals.totalDrugs} />
        <Stat label="Drugs with patterns" value={totals.drugsWithPatterns} />
        <Stat label="Total associations" value={totals.patterns} />
      </div>

      <Card className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && run(q)}
            placeholder="Search a drug by generic or brand name…"
            className="field-input pl-10 pr-24"
            aria-label="Search drug"
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {q && (
              <button onClick={clear} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Clear">
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={() => run(q)}
              disabled={loading || !q.trim()}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? <Spinner className="h-4 w-4" /> : "Search"}
            </button>
          </div>
        </div>
      </Card>

      {error && <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>{error}</Notice>}

      {showBrowser && !data && (
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">All drugs in the knowledge base</h2>
          {index.length === 0 ? (
            <p className="text-sm text-slate-500">No drugs yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {index.map((d) => (
                <button
                  key={d.id}
                  onClick={() => { setQ(d.genericName); run(d.genericName); }}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-left transition hover:border-blue-400 hover:bg-blue-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-900">{d.genericName}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {d.drugClass || "No class"}
                      {d.brandNames.length ? ` · ${d.brandNames.join(", ")}` : ""}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      d.patternCount > 0 ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {d.patternCount} pattern{d.patternCount === 1 ? "" : "s"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {data && data.total === 0 && (
        <Card className="p-10 text-center">
          <Pill className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-slate-700">No drug matching “{data.query}” in the knowledge base.</p>
          <p className="mt-1 text-sm text-slate-500">
            Add it in the Admin Panel, or use the Assessment page with an “Other” drug entry.
          </p>
        </Card>
      )}

      {data?.drugs?.map((drug) => (
        <Card key={drug.id} className="p-5">
          <div className="mb-4">
            <ReportPdfButton result={{ patterns: drug.patterns }}
              details={{ drug, isDemo: import.meta.env.MODE === "demo" }} />
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Pill className="h-5 w-5 text-blue-600" aria-hidden="true" />
                {drug.genericName}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {drug.drugClass || "No class recorded"}
                {drug.brandNames.length ? ` · Brands: ${drug.brandNames.join(", ")}` : ""}
              </p>
            </div>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-800">
              {drug.patternCount} documented pattern{drug.patternCount === 1 ? "" : "s"}
            </span>
          </div>

          {drug.patternCount === 0 ? (
            <Notice tone="muted" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>
              No rash associations recorded for this drug yet. Absence of records is not evidence that it cannot
              cause a rash.
            </Notice>
          ) : (
            <div className="mt-4 space-y-3">
              {drug.patterns.map((p) => {
                const s = styleFor(p.label);
                return (
                  <div key={p.associationId} className="rounded-lg border border-slate-200 p-4 print-block">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                          <Stethoscope className="h-4 w-4 text-slate-400" aria-hidden="true" />
                          {p.rashName}
                          {p.rashVerified ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-800">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" /> verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              <ShieldAlert className="h-3 w-3" aria-hidden="true" /> pending review
                            </span>
                          )}
                        </p>
                        {p.category && (
                          <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                            {p.category}
                          </span>
                        )}
                      </div>
                      <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${s.chip}`}>
                        {p.label} · base {p.baseScore}
                      </span>
                    </div>

                    {p.rashDefinition && (
                      <p className="mt-2 text-sm leading-6 text-slate-700">{p.rashDefinition}</p>
                    )}

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" /> Onset window
                        </p>
                        <p className="mt-1 text-sm text-slate-800">{p.onsetWindow}</p>
                        {p.expectedFeatures.length > 0 && (
                          <>
                            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                              <Microscope className="h-3.5 w-3.5" aria-hidden="true" /> Expected features
                            </p>
                            <p className="mt-1 text-sm text-slate-800">{p.expectedFeatures.join(", ")}</p>
                          </>
                        )}
                      </div>

                      {p.furtherInvestigation && (
                        <div className="rounded-lg border border-orange-200 bg-orange-50 p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-orange-800">
                            Further investigation
                          </p>
                          <p className="mt-1 text-sm leading-5 text-orange-900">{p.furtherInvestigation}</p>
                        </div>
                      )}
                    </div>

                    {p.references.length > 0 && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700">
                          {p.references.length} reference{p.references.length === 1 ? "" : "s"}
                        </summary>
                        <ul className="mt-1 space-y-1 text-xs text-slate-600">
                          {p.references.map((r, i) => (
                            <li key={i}>
                              <span className="font-medium text-slate-800">{r.title}</span>
                              {r.authors?.length ? ` — ${r.authors.join(", ")}` : ""}
                              {r.journal ? `. ${r.journal}` : ""}
                              {r.year ? ` (${r.year})` : ""}
                              {r.PMID ? `. PMID: ${r.PMID}` : ""}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ))}

      <Disclaimer />
    </div>
  );
}
