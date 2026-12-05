import React, { useState, useEffect, useContext, useMemo } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import {
  Search, X, Check, AlertTriangle, Clock3, ShieldAlert, Users,
  FlaskConical, Link2, ChevronRight, Info, Microscope, Stethoscope,
} from "lucide-react";
import { ApiContext } from "../context/ApiContext";
import Disclaimer from "../components/Disclaimer";
import ReportPdfButton from "../components/ReportPdfButton";
import AssessmentEvidence from "../components/AssessmentEvidence";
import ClinicalFeaturePicker from "../components/ClinicalFeaturePicker";
import InteractionPanel from "../components/InteractionPanel";
import MorphologySearch from "../components/MorphologySearch";
import { Card, SectionHeader, Field, Notice, styleFor, Spinner } from "../components/ui";

const OTHER = "__other__";

export default function MultiAssessPage() {
  const apiBase = useContext(ApiContext);
  const [params, setParams] = useSearchParams();
  const [drugs, setDrugs] = useState([]);
  const [rashTypes, setRashTypes] = useState([]);
  const [pickedDrugs, setPickedDrugs] = useState([]); // [{id,name}]
  const [pickedRashes, setPickedRashes] = useState([]); // [rashTypeId]
  const [search, setSearch] = useState("");
  const [showOther, setShowOther] = useState(false);
  const [custom, setCustom] = useState(null);
  const [symptoms, setSymptoms] = useState([]);
  const [duration, setDuration] = useState("");
  const [start, setStart] = useState("");
  const [onset, setOnset] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    axios.get(`${apiBase}/drugs`).then((r) => setDrugs(r.data));
    axios.get(`${apiBase}/rash-types`).then((r) => setRashTypes(r.data));
  }, [apiBase]);

  // Deep link from the single-drug page: /multi?drugs=<id>[,<id>]
  useEffect(() => {
    const raw = params.get("drugs");
    if (!raw || !drugs.length) return;
    const ids = raw.split(",").filter(Boolean);
    const found = ids
      .map((id) => drugs.find((d) => d.id === id))
      .filter(Boolean)
      .map((d) => ({ id: d.id, name: d.genericName }));
    if (found.length) {
      setPickedDrugs((prev) => {
        const have = new Set(prev.map((p) => p.id));
        return [...prev, ...found.filter((f) => !have.has(f.id))];
      });
    }
    params.delete("drugs");
    setParams(params, { replace: true });
  }, [params, setParams, drugs]);

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return drugs
      .filter((d) => !pickedDrugs.some((p) => p.id === d.id))
      .filter((d) => d.genericName.toLowerCase().includes(q) || (d.brandNames || []).some((b) => b.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [search, drugs, pickedDrugs]);

  const latency = useMemo(() => {
    if (!start || !onset) return null;
    return Math.round((new Date(onset) - new Date(start)) / 86400000);
  }, [start, onset]);

  const dateError = latency !== null && latency < 0 ? "Rash onset cannot be before the drug start date." : "";

  const toggleRash = (id) =>
    setPickedRashes((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const toggleSymptom = (s) =>
    setSymptoms((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const onSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    setError("");
    if (!pickedDrugs.length || !pickedRashes.length || !start || !onset || dateError) return;
    setLoading(true);
    try {
      const { data } = await axios.post(`${apiBase}/assess-multi`, {
        drugIds: pickedDrugs.map((d) => d.id),
        rashTypeIds: pickedRashes,
        systemicSymptoms: symptoms,
        duration,
        drugStartDate: start,
        rashOnsetDate: onset,
      });
      setResult({
        data,
        details: { drugStartDate: start, rashOnsetDate: onset, systemicSymptoms: symptoms, durationDays: duration },
      });
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.error || "Assessment failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Multi-drug assessment</h1>
        <p className="mt-1 max-w-2xl text-slate-600">
          When a patient is on several drugs, every drug Ã— rash combination is evaluated, the most likely culprit is
          identified, and the combinations are checked for interactions.
        </p>
      </header>

      <Notice tone="info" icon={<Info className="h-5 w-5" aria-hidden="true" />}>
        Each drug€“rash pair is scored with the same rules as a single-drug assessment. The combined figure answers a
        different question: how likely is a drug cause overall, and which drug is the prime suspect?
      </Notice>

      <Card className="p-6">
        <form onSubmit={onSubmit} className="space-y-8">
          {/* 1. drugs */}
          <section>
            <SectionHeader step={1} title="Select drugs" description="Add every medication the patient is taking." />
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search and add a drug€¦"
                className="field-input pl-10"
              />
              {suggestions.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg max-h-56">
                  {suggestions.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => { setPickedDrugs((p) => [...p, { id: d.id, name: d.genericName }]); setSearch(""); }}
                        className="block w-full px-3 py-2 text-left hover:bg-blue-50"
                      >
                        <span className="block text-sm font-medium">{d.genericName}</span>
                        <span className="block text-xs text-slate-500">
                          {d.drugClass}{d.brandNames?.length ? ` · ${d.brandNames.join(", ")}` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {touched && pickedDrugs.length === 0 && (
              <p className="field-error"><span>š </span><span>Add at least one drug.</span></p>
            )}
            {touched && pickedDrugs.length > 0 && pickedRashes.length === 0 && (
              <p className="field-error"><span>š </span><span>Select at least one rash morphology.</span></p>
            )}

            {pickedDrugs.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {pickedDrugs.map((d) => (
                  <span key={d.id} className="inline-flex items-center gap-2 rounded-full border border-blue-300 bg-blue-50 py-1.5 pl-3 pr-2 text-sm">
                    <Check className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                    {d.name}
                    <button type="button" onClick={() => setPickedDrugs((p) => p.filter((x) => x.id !== d.id))} aria-label={`Remove ${d.name}`} className="rounded-full p-0.5 text-blue-400 hover:bg-white hover:text-red-600">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 2. morphologies */}
          <section className="border-t border-slate-100 pt-6">
            <SectionHeader step={2} title="Select rash morphologies" description="Tick every pattern being considered." />
            <div className="flex flex-wrap gap-2">
              {rashTypes.map((rt) => {
                const on = pickedRashes.includes(rt.id);
                return (
                  <button
                    key={rt.id} type="button" aria-pressed={on} onClick={() => toggleRash(rt.id)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${
                      on ? "border-blue-500 bg-blue-100 text-blue-800" : "border-slate-300 bg-white text-slate-700 hover:border-blue-400"
                    }`}
                  >
                    {on && <Check className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />}
                    {rt.name}
                  </button>
                );
              })}
              <button
                type="button" aria-pressed={showOther}
                onClick={() => setShowOther((v) => !v)}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${
                  showOther ? "border-blue-500 bg-blue-100 text-blue-800" : "border-dashed border-slate-300 text-slate-600"
                }`}
              >
                ž• Other €” describe it
              </button>
            </div>

            {showOther && (
              <div className="mt-3 space-y-2">
                <MorphologySearch value={custom} onSelect={setCustom} onClear={() => setCustom(null)} />
                {custom && (
                  <p className="text-sm text-slate-600">
                    Added: <strong>{custom.label}</strong> €” it will be reported but cannot be scored unless it maps to
                    a reviewed record.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* 3. features */}
          <section className="border-t border-slate-100 pt-6">
            <SectionHeader step={3} title="Clinical features" description="Symptoms and lab findings reported with the rash." />
            <ClinicalFeaturePicker selected={symptoms} onToggle={toggleSymptom} />
          </section>

          {/* 4. timing */}
          <section className="border-t border-slate-100 pt-6">
            <SectionHeader step={4} title="Timing" description="When did the drugs start and when did the rash appear?" />
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Drug start date" htmlFor="m-start" error={touched && !start ? "Required" : ""}>
                <input id="m-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="field-input" />
              </Field>
              <Field label="Rash onset date" htmlFor="m-onset" error={touched && !onset ? "Required" : dateError}>
                <input id="m-onset" type="date" value={onset} onChange={(e) => setOnset(e.target.value)} className="field-input" />
              </Field>
              <Field label="Duration (days)" htmlFor="m-dur">
                <input id="m-dur" type="number" min="0" value={duration} onChange={(e) => setDuration(e.target.value)} className="field-input" />
              </Field>
            </div>
            {latency !== null && latency >= 0 && (
              <p className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
                <Clock3 className="h-4 w-4 text-slate-500" aria-hidden="true" /> Calculated latency: <strong>{latency} days</strong>
              </p>
            )}
          </section>

          <div className="border-t border-slate-100 pt-6">
            <button
              type="submit" disabled={loading}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? <><Spinner /> Analysing combinations€¦</> : <><Users className="h-5 w-5" aria-hidden="true" /> Assess all combinations</>}
            </button>
            {error && (
              <div className="mt-4">
                <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>{error}</Notice>
              </div>
            )}
          </div>
        </form>
      </Card>

      {result && <MultiResult r={result.data} reportDetails={result.details} />}
    </div>
  );
}

function MultiResult({ r, reportDetails }) {
  const s = styleFor(r.combined?.label);
  const documented = r.pairs.filter((p) => p.isDocumented);
  const skinPairs = (r.interactions || []).filter((i) => i.skinRelevant);
  const otherPairs = (r.interactions || []).filter((i) => !i.skinRelevant);

  return (
    <Card className="print-card p-6">
      <h2 className="text-xl font-semibold text-slate-900">Multi-drug result</h2>

      {/* combined */}
      <div className={`mt-4 rounded-xl border-2 p-5 ${s.panel}`}>
        <p className="text-sm font-medium uppercase tracking-wide text-slate-600">Combined probability</p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{r.combined?.label}</p>
        <p className="mt-1 text-sm text-slate-700">{r.combined?.basis}</p>
        {r.combined?.upliftReason && (
          <p className="mt-2 rounded-lg bg-white/70 p-2 text-sm text-slate-700">{r.combined.upliftReason}</p>
        )}
      </div>

      {/* primary suspect */}
      {r.combined?.driver && (
        <div className="mt-4 rounded-lg border-2 border-blue-300 bg-blue-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Prime suspect</p>
          <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-slate-900">
            {r.combined.driver.drugName}
            <ChevronRight className="h-4 w-4 text-blue-500" aria-hidden="true" />
            {r.combined.driver.rashTypeName}
          </p>
        </div>
      )}

      {/* ambiguity */}
      {r.ambiguous?.length > 0 && (
        <div className="mt-4">
          <Notice tone="warn" icon={<Users className="h-5 w-5" aria-hidden="true" />} title="Cannot distinguish between drugs">
            {r.ambiguous.map((a) => (
              <p key={a.rashTypeId}>{a.tiedDrugs.join(" and ")} are equally well documented for {a.rashTypeName}. Consider stopping both.</p>
            ))}
          </Notice>
        </div>
      )}

      {/* ranked pairs */}
      <div className="mt-5">
        <h3 className="text-base font-semibold text-slate-900">All combinations ({r.documentedPairs} documented, {r.inferredPairs ?? 0} estimated of {r.totalPairs})</h3>
        <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200" tabIndex={0} role="region" aria-label="Drug and rash combinations">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Drug</th>
                <th className="px-3 py-2">Rash pattern</th>
                <th className="px-3 py-2">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {r.pairs.map((p, i) => {
                const ps = styleFor(p.probabilityLabel);
                return (
                  <tr key={`${p.drugId}-${p.rashTypeId}`} className={i === 0 && p.isDocumented ? "bg-blue-50/50" : ""}>
                    <td className="px-3 py-2 font-medium text-slate-900">{p.drugName}</td>
                    <td className="px-3 py-2 text-slate-700">
                      {p.rashTypeName}
                      {p.onsetWindow && <span className="block text-xs text-slate-500">onset {p.onsetWindow}</span>}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${ps.chip}`}>
                        {p.probabilityLabel}{p.probabilityScore != null ? ` · ${p.probabilityScore}` : ""}
                      </span>
                      {p.isInferred && (
                        <span className="ml-1 text-xs text-amber-700" title={p.evidenceBasis || "Class-based estimate, not documented"}>est.</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* interactions */}
      <div className="mt-5">
        <InteractionPanel
          interactions={r.interactions}
          available={r.interactionAvailable}
          coverage={r.interactionCoverage}
          unavailableReason={r.interactionUnavailableReason}
        />
      </div>

      <div className="mt-5">
        <AssessmentEvidence result={r} details={reportDetails} />
      </div>
      <div className="mt-5">
        <ReportPdfButton result={r} details={reportDetails} />
      </div>
      <Disclaimer />
    </Card>
  );
}
