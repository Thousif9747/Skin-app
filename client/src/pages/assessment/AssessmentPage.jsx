import React, { useState, useEffect, useContext, useMemo } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
  Search, X, Check, Info, Clock3, AlertTriangle, BarChart3,
  Printer, FileText, Microscope, Stethoscope, BookOpen, ShieldAlert,
} from "lucide-react";
import { ApiContext } from "../../context/ApiContext";
import { AuthContext } from "../../context/AuthContext";
import Disclaimer from "../../components/Disclaimer";
import { SingleDrugLabelPanel } from "../../components/InteractionPanel";
import RashDefinitionTooltip from "../../components/RashDefinitionTooltip";
import MorphologySearch from "../../components/MorphologySearch";
import ClinicalFeaturePicker from "../../components/ClinicalFeaturePicker";
import { Card, SectionHeader, Field, Notice, styleFor, Spinner } from "../../components/ui";

const DAY = 86400000;
const OTHER = "__other__";
const todayISO = () => new Date().toISOString().slice(0, 10);

export default function AssessmentPage() {
  const apiBase = useContext(ApiContext);
  const { isAuthenticated } = useContext(AuthContext);
  const navigate = useNavigate();

  const [drugs, setDrugs] = useState([]);
  const [rashTypes, setRashTypes] = useState([]);
  const [drugSearch, setDrugSearch] = useState("");
  const [drugId, setDrugId] = useState("");
  const [rashTypeId, setRashTypeId] = useState("");
  const [morphology, setMorphology] = useState(null);
  const [symptoms, setSymptoms] = useState([]);
  const [duration, setDuration] = useState("");
  const [drugStartDate, setDrugStartDate] = useState("");
  const [rashOnsetDate, setRashOnsetDate] = useState("");

  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [touchedSubmit, setTouchedSubmit] = useState(false);

  useEffect(() => {
    axios.get(`${apiBase}/drugs`).then((r) => setDrugs(r.data)).catch(() => setError("Could not load the drug list. Is the server running?"));
    axios.get(`${apiBase}/rash-types`).then((r) => setRashTypes(r.data)).catch(() => setError("Could not load rash types."));
  }, [apiBase]);

  const suggestions = useMemo(() => {
    const q = drugSearch.trim().toLowerCase();
    if (!q) return [];
    return drugs
      .filter((d) => d.genericName.toLowerCase().includes(q) || (d.brandNames || []).some((b) => b.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [drugSearch, drugs]);

  const selectedDrug = drugs.find((d) => d.id === drugId) || null;
  const selectedRashType = rashTypes.find((r) => r.id === rashTypeId) || null;
  const isOther = rashTypeId === OTHER;

  const latencyDays = useMemo(() => {
    if (!drugStartDate || !rashOnsetDate) return null;
    const diff = new Date(rashOnsetDate) - new Date(drugStartDate);
    return Math.round(diff / DAY);
  }, [drugStartDate, rashOnsetDate]);

  const dateError =
    drugStartDate && rashOnsetDate && latencyDays !== null && latencyDays < 0
      ? "Rash onset cannot be before the drug start date."
      : "";

  // The effective morphology that gets scored: either the picked curated type,
  // or whatever the free-text search resolved to.
  const effectiveRashTypeId = isOther ? morphology?.rashTypeId || null : rashTypeId;
  const effectiveLabel = isOther ? morphology?.label : selectedRashType?.name;

  const errors = {
    drug: !drugId ? "Please select a drug from the dropdown list (click the suggestion to confirm it)." : "",
    rash: !isOther
      ? !rashTypeId
        ? "Please select a rash morphology."
        : ""
      : !morphology
        ? "Describe the rash, or pick a suggestion."
        : "",
    dates: !drugStartDate || !rashOnsetDate ? "Both dates are required to calculate latency." : dateError,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const toggleSymptom = (s) => setSymptoms((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const clearDrug = () => {
    setDrugId("");
    setDrugSearch("");
  };

  const resetAll = () => {
    clearDrug();
    setRashTypeId("");
    setMorphology(null);
    setSymptoms([]);
    setDuration("");
    setDrugStartDate("");
    setRashOnsetDate("");
    setResult(null);
    setError("");
    setTouchedSubmit(false);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setTouchedSubmit(true);
    setError("");
    if (hasErrors || !drugId || (!effectiveRashTypeId && !effectiveLabel)) return;

    setLoading(true);
    try {
      const { data } = await axios.post(`${apiBase}/assess`, {
        drugId,
        rashTypeId: effectiveRashTypeId || null,
        enteredMorphology: isOther ? morphology?.enteredText || effectiveLabel : null,
        resolvedMorphology: isOther ? effectiveLabel : null,
        systemicSymptoms: symptoms,
        duration,
        drugStartDate,
        rashOnsetDate,
      });
      setResult(data);
    } catch (err) {
      setResult(null);
      const msg = err?.response?.data?.error;
      setError(msg ? msg : "The assessment request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const showErr = (key) => (touchedSubmit ? errors[key] : "");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Drug Rash Assessment</h1>
        <p className="mt-1 max-w-2xl text-slate-600">
          Estimate whether a medication is associated with a reported cutaneous rash using your editable
          knowledge base.
        </p>
      </header>

      <Notice tone="info" icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}>
        This tool uses documented drug–rash associations, onset timing and systemic features. It does not
        diagnose a patient or replace clinical judgment.
      </Notice>

      <Card className="p-6 no-print">
        <form noValidate onSubmit={onSubmit} className="space-y-8">
          {/* Step 1 */}
          <section>
            <SectionHeader step={1} title="Medication and rash pattern" description="Select the medication and the closest rash morphology." />

            <div className="space-y-5">
              <Field label="Drug name" htmlFor="drug-search" error={showErr("drug")}>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                  <input
                    id="drug-search"
                    type="text"
                    autoComplete="off"
                    value={drugSearch}
                    onChange={(e) => {
                      setDrugSearch(e.target.value);
                      setDrugId("");
                    }}
                    placeholder="Search by generic or brand name…"
                    className={`field-input pl-10 ${drugId ? "pr-10" : ""}`}
                    aria-invalid={showErr("drug") ? "true" : undefined}
                  />
                  {drugSearch && (
                    <button
                      type="button"
                      onClick={clearDrug}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      aria-label="Clear drug"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}

                  {suggestions.length > 0 && (
                    <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                      {suggestions.map((d) => (
                        <li key={d.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setDrugId(d.id);
                              setDrugSearch(d.genericName);
                            }}
                            className="block w-full px-3 py-2 text-left hover:bg-blue-50"
                          >
                            <span className="block text-sm font-medium text-slate-900">{d.genericName}</span>
                            <span className="block text-xs text-slate-500">
                              {d.drugClass}
                              {d.brandNames?.length ? ` · ${d.brandNames.join(", ")}` : ""}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Field>

              {selectedDrug && (
                <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
                  <div className="text-sm">
                    <p className="font-medium text-green-900">{selectedDrug.genericName}</p>
                    <p className="text-green-800">
                      {selectedDrug.drugClass}
                      {selectedDrug.brandNames?.length ? ` · Brands: ${selectedDrug.brandNames.join(", ")}` : ""}
                    </p>
                  </div>
                </div>
              )}

              <Field label="Rash morphology" htmlFor="rash-select" error={showErr("rash")}>
                <select
                  id="rash-select"
                  value={rashTypeId}
                  onChange={(e) => { setRashTypeId(e.target.value); if (e.target.value !== OTHER) setMorphology(null); }}
                  className="field-input"
                  aria-invalid={showErr("rash") ? "true" : undefined}
                >
                  <option value="">Select rash type…</option>
                  {rashTypes.filter((r) => r.verified).map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.name}
                    </option>
                  ))}
                  {rashTypes.filter((r) => !r.verified).length > 0 && (
                    <optgroup label="Added — pending review">
                      {rashTypes.filter((r) => !r.verified).map((rt) => (
                        <option key={rt.id} value={rt.id}>{rt.name}</option>
                      ))}
                    </optgroup>
                  )}
                  <option value={OTHER}>➕ Other — describe the rash…</option>
                </select>
              </Field>

              {isOther && (
                <div className="space-y-3">
                  <MorphologySearch
                    autoFocus
                    value={morphology}
                    onSelect={setMorphology}
                    onClear={() => setMorphology(null)}
                  />
                  {morphology && !morphology.mappedRashTypeId && (
                    <Notice tone="warn" icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />}>
                      <span className="font-semibold">No reviewed record for “{morphology.label}”.</span> The
                      probability step will still run and will report{" "}
                      <em>“not documented”</em> rather than guessing. An admin can add the record in the Knowledge
                      base.
                    </Notice>
                  )}
                </div>
              )}

              {selectedRashType && !isOther && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                  <div className="flex gap-2.5">
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-blue-900">What this means</p>
                      <p className="mt-1 text-sm leading-6 text-blue-800">{selectedRashType.definition}</p>
                      {selectedRashType.typicalDistribution && (
                        <p className="mt-2 text-sm text-blue-700">
                          <span className="font-medium">Typical distribution:</span> {selectedRashType.typicalDistribution}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Step 2 */}
          <section className="border-t border-slate-100 pt-6">
            <SectionHeader
              step={2}
              title="Associated clinical features"
              description="Select all symptoms and investigations reported with the rash."
            />
            <ClinicalFeaturePicker selected={symptoms} onToggle={toggleSymptom} />
          </section>

          {/* Step 3 */}
          <section className="border-t border-slate-100 pt-6">
            <SectionHeader step={3} title="Timing" description="When did the medication start and when did the rash appear?" />

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Drug start date" htmlFor="start-date" error={showErr("dates") && !drugStartDate ? "Both dates are required to calculate latency." : ""}>
                <input
                  id="start-date"
                  type="date"
                  max={todayISO()}
                  value={drugStartDate}
                  onChange={(e) => setDrugStartDate(e.target.value)}
                  className="field-input"
                />
              </Field>

              <Field
                label="Rash onset date"
                htmlFor="onset-date"
                error={showErr("dates") && drugStartDate && !rashOnsetDate ? "Both dates are required to calculate latency." : dateError}
              >
                <input
                  id="onset-date"
                  type="date"
                  value={rashOnsetDate}
                  onChange={(e) => setRashOnsetDate(e.target.value)}
                  className="field-input"
                  aria-invalid={dateError ? "true" : undefined}
                />
              </Field>

              <Field label="Duration of rash" htmlFor="duration" hint="Optional.">
                <div className="flex items-center gap-2">
                  <input
                    id="duration"
                    type="number"
                    min="0"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="field-input w-28"
                  />
                  <span className="text-sm text-slate-600">days</span>
                </div>
              </Field>

              <div>
                <span className="field-label">Calculated latency</span>
                {latencyDays !== null && latencyDays >= 0 ? (
                  <p className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                    <Clock3 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    <span>
                      <span className="font-semibold">{latencyDays}</span> {latencyDays === 1 ? "day" : "days"} from
                      start to onset
                    </span>
                  </p>
                ) : (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-400">
                    Enter both dates
                  </p>
                )}
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Spinner /> Analyzing documented association…
                </>
              ) : (
                <>
                  <BarChart3 className="h-5 w-5" aria-hidden="true" /> Run Drug–Rash Assessment
                </>
              )}
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex h-12 items-center justify-center rounded-lg border border-slate-300 px-5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Reset
            </button>
          </div>

          {error && (
            <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>
              {error}
            </Notice>
          )}
        </form>
      </Card>

      {result && (
        <>
          <ResultPanel result={result} drug={selectedDrug} rashType={selectedRashType} morphology={morphology} />
          {selectedDrug && <DrugLabelPanel drug={selectedDrug} />}
        </>
      )}

      {!result && !isAuthenticated && touchedSubmit && hasErrors && (
        <p className="text-center text-sm text-slate-500">
          Fix the highlighted fields to continue. Results are saved to the case history.
        </p>
      )}
    </div>
  );
}

function DrugLabelPanel({ drug }) {
  const apiBase = useContext(ApiContext);
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    axios
      .get(`${apiBase}/drugs/${drug.id}/label`)
      .then((r) => alive && setData(r.data))
      .catch(() => alive && setData({ available: false, status: "unavailable", reason: "Label could not be retrieved." }))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [apiBase, drug.id]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">Interaction & label information</h3>
        <button
          onClick={() => navigate(`/multi?drugs=${drug.id}`)}
          className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Add other medicines
        </button>
      </div>
      <SingleDrugLabelPanel data={data} loading={loading} />
    </div>
  );
}

function ResultPanel({ result, drug, rashType, morphology }) {
  const s = styleFor(result.probabilityLabel);
  const documented = result.isDocumented;
  const base = result.details?.baseProbabilityScore;

  return (
    <Card className="print-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-slate-900">Assessment Result</h2>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${s.chip}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
          {documented ? "Documented association found" : "No documented association found"}
        </span>
      </div>

      {/* Probability panel */}
      <div className={`mt-5 rounded-xl border-2 p-5 ${s.panel}`}>
        <p className="text-sm font-medium uppercase tracking-wide text-slate-600">Probability</p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{result.probabilityLabel}</p>
        {documented ? (
          <p className="mt-1 text-sm font-medium text-slate-700">
            Score: {result.probabilityScore}
            {base != null ? ` / ${base}` : ""}
          </p>
        ) : (
          <p className="mt-1 text-sm text-slate-600">
            No score is produced — an undocumented pairing cannot be scored. This is <em>not</em> the same as
            &ldquo;unlikely&rdquo; or &ldquo;unrelated&rdquo;.
          </p>
        )}
      </div>

      {!documented && (
        <div className="mt-4">
          <Notice tone="muted" icon={<FileText className="h-5 w-5" aria-hidden="true" />} title="No documented association">
            This drug–rash combination is not currently present in the knowledge base, so the tool cannot estimate a
            probability. An absent record is not evidence against causation — it means the pairing has not been
            documented yet.
            {!result.caseId && <span className="mt-1 block">Consider adding a record in the Admin Panel.</span>}
          </Notice>
        </div>
      )}

      {/* Association status */}
      <div className="mt-5">
        <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <FileText className="h-5 w-5 text-slate-500" aria-hidden="true" /> Association status
        </h3>
        <p className="mt-1 text-sm text-slate-700">
          {documented
            ? `A knowledge-base record exists for ${result.details.drugName} with ${result.details.rashTypeName}.`
            : "No knowledge-base record exists for this drug and rash pattern."}
        </p>
      </div>

      {/* How a free-text morphology was resolved — traceability */}
      {result.resolution && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 print-block">
          <h3 className="text-sm font-semibold text-slate-900">How this morphology was resolved</h3>
          <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {result.resolution.enteredMorphology && (
              <div>
                <dt className="text-slate-500">You entered</dt>
                <dd className="font-medium text-slate-900">{result.resolution.enteredMorphology}</dd>
              </div>
            )}
            <div>
              <dt className="text-slate-500">Scored as</dt>
              <dd className="font-medium text-slate-900">{result.resolution.resolvedTerm || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Matched by</dt>
              <dd className="text-slate-800">{result.resolution.matchedBy}</dd>
            </div>
            {morphology?.verified === false && (
              <div>
                <dt className="text-slate-500">Terminology status</dt>
                <dd className="text-amber-700">Unverified — needs clinician review</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {result.details && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4 print-block">
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Stethoscope className="h-5 w-5 text-blue-600" aria-hidden="true" /> Rash details
            </h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="text-slate-500">Drug</dt>
                <dd className="font-medium text-slate-900">
                  {result.details.drugName} <span className="font-normal text-slate-500">({result.details.drugClass})</span>
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Rash pattern</dt>
                <dd className="font-medium text-slate-900">
                  <RashDefinitionTooltip name={result.details.rashTypeName} definition={result.details.rashDefinition} />
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Typical distribution</dt>
                <dd className="text-slate-800">{result.details.typicalDistribution || "Not specified"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Typical onset window</dt>
                <dd className="text-slate-800">{result.details.typicalOnsetWindow}</dd>
              </div>
              {result.details.rashDetails && (
                <div>
                  <dt className="text-slate-500">Clinical notes</dt>
                  <dd className="text-slate-800">{result.details.rashDetails}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 print-block">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Clock3 className="h-5 w-5 text-emerald-600" aria-hidden="true" /> Chronology analysis
              </h3>
              <p className="mt-2 text-sm text-slate-900">
                <span className="text-slate-500">Latency:</span>{" "}
                <span className="font-semibold">{result.latencyDays} days</span>
              </p>
              <p className="mt-1 text-sm leading-6 text-slate-700">{result.chronologyNote}</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 print-block">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <Microscope className="h-5 w-5 text-purple-600" aria-hidden="true" /> Systemic features analysis
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-700">{result.systemicNote}</p>
            </div>
          </div>
        </div>
      )}

      {result.furtherInvestigation && (
        <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-4 print-block">
          <h3 className="text-base font-semibold text-orange-900">Further investigation</h3>
          <p className="mt-1 text-sm leading-6 text-orange-900">{result.furtherInvestigation}</p>
        </div>
      )}

      {result.references?.length > 0 && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4 print-block">
          <h3 className="text-base font-semibold text-slate-900">References</h3>
          <ol className="mt-2 space-y-2 text-sm text-slate-700">
            {result.references.map((r, i) => (
              <li key={i}>
                <span className="font-medium text-slate-900">{r.title}</span>
                {r.authors?.length ? ` — ${r.authors.join(", ")}` : ""}
                {r.journal ? `. ${r.journal}` : ""}
                {r.year ? ` (${r.year})` : ""}
                {r.PMID ? `. PMID: ${r.PMID}` : ""}
                {r.url && (
                  <>
                    {" "}
                    <a href={r.url} target="_blank" rel="noreferrer" className="text-blue-700 underline">
                      link
                    </a>
                  </>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-3 no-print">
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-900"
        >
          <Printer className="h-4 w-4" aria-hidden="true" /> Print / save as PDF
        </button>
        <button
          onClick={() => navigate("/cases")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          View case history
        </button>
      </div>

      <Disclaimer />
    </Card>
  );
}
