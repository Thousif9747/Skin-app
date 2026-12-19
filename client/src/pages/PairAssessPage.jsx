import React, { useState, useEffect, useMemo, useContext } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import { Search, X, AlertTriangle, Clock3, ShieldAlert, Info } from "lucide-react";
import { ApiContext } from "../context/ApiContext";
import Disclaimer from "../components/Disclaimer";
import ReportPdfButton from "../components/ReportPdfButton";
import { Card, Notice, Field, styleFor } from "../components/ui";

const SYMPTOM_OPTIONS = [
  "fever",
  "mucosal involvement",
  "edema",
  "tenderness",
  "lymphadenopathy",
  "increased blood count",
  "eosinophilia",
  "electrolyte imbalance",
  "increased liver enzymes",
  "increased urea",
  "increased creatinine",
];

export default function PairAssessPage() {
  const apiBase = useContext(ApiContext);
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [drugs, setDrugs] = useState([]);
  const [rashTypes, setRashTypes] = useState([]);
  const [searchA, setSearchA] = useState(""); // free text while typing
  const [searchB, setSearchB] = useState("");
  const [drugA, setDrugA] = useState(null); // {id, name}
  const [drugB, setDrugB] = useState(null); // {id, name}
  const [includeRash, setIncludeRash] = useState(() => Boolean(params.get("rash")));
  const [rashTypeId, setRashTypeId] = useState("");
  const [systemicSymptoms, setSymptoms] = useState([]);
  const [duration, setDuration] = useState("");
  const [drugStartDate, setDrugStartDate] = useState("");
  const [rashOnsetDate, setRashOnsetDate] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    axios.get(`${apiBase}/drugs`).then((r) => setDrugs(r.data));
    axios.get(`${apiBase}/rash-types`).then((r) => setRashTypes(r.data));
  }, [apiBase]);

  // Deep link: /pair?drugA=<id>&drugB=<id>&rash=<id>
  useEffect(() => {
    if (!drugs.length) return;
    const a = params.get("drugA");
    const b = params.get("drugB");
    const rash = params.get("rash");
    const foundA = a ? drugs.find((d) => d.id === a) : null;
    const foundB = b ? drugs.find((d) => d.id === b) : null;
    if (foundA) setDrugA({ id: foundA.id, name: foundA.genericName });
    if (foundB) setDrugB({ id: foundB.id, name: foundB.genericName });
    if (rash) setRashTypeId(rash);
  }, [drugs]); // eslint-disable-line react-hooks/exhaustive-deps

  const suggestionsA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    if (!q) return [];
    return drugs
      .filter((d) => !drugB || d.id !== drugB.id)
      .filter((d) => d.genericName.toLowerCase().includes(q) || (d.brandNames || []).some((b) => b.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [searchA, drugs, drugB]);

  const suggestionsB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    if (!q) return [];
    return drugs
      .filter((d) => !drugA || d.id !== drugA.id)
      .filter((d) => d.genericName.toLowerCase().includes(q) || (d.brandNames || []).some((b) => b.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [searchB, drugs, drugA]);

  const handleSymptomToggle = (symptom) =>
    setSymptoms((prev) => (prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]));

  const latency = !drugStartDate || !rashOnsetDate ? null : Math.round((new Date(rashOnsetDate) - new Date(drugStartDate)) / 86400000);
  const dateError = latency !== null && latency < 0 ? "Rash onset cannot be before the drug start date." : "";

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!drugA || !drugB) { setError("Please select both drugs."); return; }
    if (includeRash && !rashTypeId) { setError("Please select a rash morphology."); return; }
    if (includeRash && (!drugStartDate || !rashOnsetDate)) { setError("Both dates are required."); return; }
    if (includeRash && dateError) { setError(dateError); return; }

    setResult(null);
    setLoading(true);
    try {
      const { data } = await axios.post(`${apiBase}/pair`, {
        drugA: drugA.id,
        drugB: drugB.id,
        rashTypeId: includeRash ? rashTypeId : undefined,
        systemicSymptoms,
        duration,
        drugStartDate,
        rashOnsetDate,
      });
      setResult({
        ...data,
        reportDetails: { ...data.reportDetails, drugStartDate, rashOnsetDate, durationDays: duration, systemicSymptoms },
      });
    } catch (err) {
      setResult(null);
      setError(err?.response?.data?.error || "Assessment failed.");
    } finally {
      setLoading(false);
    }
  };

  const p = result?.probability || {};
  const probStyle = styleFor(p.label);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Drug Interaction Check</h1>
        <p className="mt-1 max-w-2xl text-slate-600">
          Check whether taking two medications together may change how either one works or increase the risk of side effects.
        </p>
      </header>

      <Card className="p-6">
        <form onSubmit={onSubmit} className="space-y-8">
          <section>
            <h2 className="mb-2 text-lg font-semibold text-slate-900">Drug A</h2>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Search className="h-5 w-5 text-slate-400" />
              </div>
              {drugA ? (
                <div className="flex w-full items-center justify-between rounded-lg border border-blue-400 bg-blue-50 pl-10 pr-3 py-2.5">
                  <span className="font-medium text-slate-900">{drugA.name}</span>
                  <button type="button" onClick={() => { setResult(null); setDrugA(null); setSearchA(""); }} className="rounded p-1 text-slate-400 hover:bg-blue-100 hover:text-red-600">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              ) : (
                <input
                  type="text"
                  placeholder="Search drug A by generic or brand name..."
                  value={searchA}
                  onChange={(e) => setSearchA(e.target.value)}
                  className="w-full min-h-11 rounded-lg border border-slate-300 py-2.5 pl-10 pr-4 text-base shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              )}
              {suggestionsA.length > 0 && (
                <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                  {suggestionsA.map((d) => (
                    <li key={d.id} onClick={() => { setDrugA({ id: d.id, name: d.genericName }); setSearchA(""); }} className="cursor-pointer border-b border-slate-100 p-2 last:border-0 hover:bg-blue-50">
                      <span className="font-medium">{d.genericName}</span>
                      {d.drugClass && <span className="ml-2 text-xs text-slate-500">({d.drugClass})</span>}
                      {(d.brandNames || []).length > 0 && <span className="ml-2 text-xs text-slate-400">({d.brandNames.join(", ")})</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-slate-900">Drug B</h2>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Search className="h-5 w-5 text-slate-400" />
              </div>
              {drugB ? (
                <div className="flex w-full items-center justify-between rounded-lg border border-blue-400 bg-blue-50 pl-10 pr-3 py-2.5">
                  <span className="font-medium text-slate-900">{drugB.name}</span>
                  <button type="button" onClick={() => { setResult(null); setDrugB(null); setSearchB(""); }} className="rounded p-1 text-slate-400 hover:bg-blue-100 hover:text-red-600">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              ) : (
                <input
                  type="text"
                  placeholder="Search drug B by generic or brand name..."
                  value={searchB}
                  onChange={(e) => setSearchB(e.target.value)}
                  className="w-full min-h-11 rounded-lg border border-slate-300 py-2.5 pl-10 pr-4 text-base shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              )}
              {suggestionsB.length > 0 && (
                <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                  {suggestionsB.map((d) => (
                    <li key={d.id} onClick={() => { setDrugB({ id: d.id, name: d.genericName }); setSearchB(""); }} className="cursor-pointer border-b border-slate-100 p-2 last:border-0 hover:bg-blue-50">
                      <span className="font-medium">{d.genericName}</span>
                      {d.drugClass && <span className="ml-2 text-xs text-slate-500">({d.drugClass})</span>}
                      {(d.brandNames || []).length > 0 && <span className="ml-2 text-xs text-slate-400">({d.brandNames.join(", ")})</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={includeRash} disabled={loading} onChange={(event) => {
              setIncludeRash(event.target.checked);
              setResult(null);
            }} />
            Include a rash assessment
          </label>

          {includeRash && <>
          <section>
            <h2 className="mb-2 text-lg font-semibold text-slate-900">Rash Morphology</h2>
            <select
              value={rashTypeId}
              onChange={(e) => setRashTypeId(e.target.value)}
              className="w-full min-h-11 rounded-lg border border-slate-300 p-2 text-base shadow-sm focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">Select rash morphology...</option>
              {rashTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>{rt.name}</option>
              ))}
            </select>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-semibold text-slate-900">Associated Systemic Symptoms</h2>
            <div className="flex flex-wrap gap-2">
              {SYMPTOM_OPTIONS.map((s) => {
                const checked = systemicSymptoms.includes(s);
                return (
                  <label key={s} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm cursor-pointer transition ${checked ? "bg-blue-100 border-blue-500 text-blue-800" : "bg-white border-slate-300 text-slate-700 hover:border-blue-400"}`}>
                    <input type="checkbox" checked={checked} onChange={() => handleSymptomToggle(s)} className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500" />
                    {s}
                  </label>
                );
              })}
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Field label="Duration (days)">
              <div className="flex items-center gap-2">
                <input type="number" min="0" value={duration} onChange={(e) => setDuration(e.target.value)} className="w-24 rounded-lg border border-slate-300 p-2 shadow-sm focus:ring-2 focus:ring-blue-500" />
                <span className="text-slate-500">days rash has been present</span>
              </div>
            </Field>
            <Field label="Drug Start Date" error={dateError}>
              <input type="date" value={drugStartDate} onChange={(e) => setDrugStartDate(e.target.value)} className="w-full min-h-11 rounded-lg border border-slate-300 p-2 text-base shadow-sm focus:ring-2 focus:ring-blue-500" required />
            </Field>
            <Field label="Rash Onset Date" error={dateError}>
              <input type="date" value={rashOnsetDate} onChange={(e) => setRashOnsetDate(e.target.value)} className="w-full min-h-11 rounded-lg border border-slate-300 p-2 text-base shadow-sm focus:ring-2 focus:ring-blue-500" required />
            </Field>
          </section>

          {latency !== null && latency >= 0 && (
            <Notice
              tone="muted"
              icon={<Clock3 className="h-5 w-5" aria-hidden="true" />}
            >
              Latency: <span className="font-semibold">{latency}</span> {latency === 1 ? "day" : "days"} from drug start to rash onset.
            </Notice>
          )}

          </>}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={loading || !drugA || !drugB || drugA.id === drugB.id}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {loading ? (
                <>
                  <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
                  Analyzing...
                </>
              ) : (
                <>
                  <Search className="h-5 w-5" aria-hidden="true" />
                  Run Pair Check
                </>
              )}
            </button>
          </div>
          {error && <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>{error}</Notice>}
        </form>
      </Card>

      {result && (
        <div className="space-y-6">
          <InteractionResult result={result} />
          {result.probability && <Card className={`border-2 ${probStyle.panel} p-5`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-slate-900">Rash assessment</h2>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${probStyle.chip}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${probStyle.dot}`} />
                {p.label || "Unknown"}
              </span>
            </div>

            <div className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
              <p><span className="font-semibold">Drug A:</span> {result.drugA?.name} — {result.drugA?.class || "class not recorded"}</p>
              <p><span className="font-semibold">Drug B:</span> {result.drugB?.name} — {result.drugB?.class || "class not recorded"}</p>
              {p.estimatedFor && <p><span className="font-semibold">Medication assessed:</span> {p.estimatedFor}</p>}
              <p><span className="font-semibold">Rash:</span> {result.rashType?.name}</p>
              <p><span className="font-semibold">Score:</span> {p.score ?? "—"}{p.baseScore != null ? ` (base ${p.baseScore})` : ""}</p>
              {p.onsetWindow && <p><span className="font-semibold">Typical onset:</span> {p.onsetWindow}</p>}
              {p.latencyDays != null && <p><span className="font-semibold">Latency:</span> {p.latencyDays} days</p>}
            </div>

            {p.isInferred && (
              <p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
                {p.evidenceBasis || `Class-based estimate for ${p.estimatedFor || "this drug"}, not a documented association.`} Not clinically validated.
              </p>
            )}

            {result.chronology && (
              <p className="mt-3 text-sm leading-6 text-slate-700">{result.chronology}</p>
            )}
            {result.systemic && (
              <p className="mt-1 text-sm leading-6 text-slate-700">{result.systemic}</p>
            )}

          </Card>}

          {result.probability && <ReportPdfButton result={result} details={result.reportDetails} />}
          <Disclaimer />
        </div>
      )}
    </div>
  );
}

function InteractionResult({ result }) {
  const { interaction, interactionCoverage } = result;
  const checked = result.interactionLabelsChecked ?? 0;
  const title = interaction?.present
    ? "Interaction evidence found"
    : checked ? "No matching interaction found in the sources checked" : "Interaction screening unavailable";
  const Icon = interaction?.present ? ShieldAlert : Info;

  return (
    <Card className="space-y-4 p-5" aria-live="polite">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
          <Icon className="h-5 w-5 text-amber-700" aria-hidden="true" />
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-700">{result.drugA.name} + {result.drugB.name}</p>
      </div>
      <p className="text-sm text-slate-600">
        FDA interaction sections checked for {checked} of 2 medications.
        {interactionCoverage < 100 && checked > 0 && " Label coverage is partial."}
        {" Use a comprehensive interaction reference to confirm findings before making treatment decisions."}
      </p>
      {interaction?.sources?.includes("curated") && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <h3 className="font-semibold">Curated skin interaction rule</h3>
          {interaction.curatedNote && <p>{interaction.curatedNote}</p>}
          {interaction.curatedSource && <p className="mt-1">Source {interaction.curatedSource}</p>}
        </div>
      )}
      {interaction?.labelEvidence?.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold text-slate-900">openFDA label evidence</h3>
          <p className="text-sm text-slate-600">
            {interaction.matchedAs === "class" ? "Matched through a medication class." : "Matched by medication or ingredient name."}
            {interaction.skinTerms?.length > 0 && " A matching excerpt includes skin-reaction wording."}
          </p>
          {interaction.labelEvidence.map(({ label, sentence }, index) => (
            <blockquote key={index} className="rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">
              <p className="font-medium">{label} label</p>
              <p>{sentence}</p>
            </blockquote>
          ))}
        </div>
      )}
    </Card>
  );
}
