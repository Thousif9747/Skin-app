import React, { useState, useEffect, useMemo, useCallback, useContext } from "react";
import axios from "axios";
import {
  Plus, Trash2, Pencil, Search, X, AlertTriangle, Check, Link2,
} from "lucide-react";
import { ApiContext } from "../../context/ApiContext";
import { AuthContext } from "../../context/AuthContext";
import Disclaimer from "../../components/Disclaimer";
import { Card, SectionHeader, Field, Notice, Stat, styleFor, Spinner } from "../../components/ui";

const LABELS = ["Certain", "Probable", "Possible", "Unlikely", "Unrelated"];

const EMPTY_ASSOC = {
  drugId: "", rashTypeId: "", typicalOnsetMinDays: "", typicalOnsetMaxDays: "",
  systemicFeaturesExpected: [], documentedProbabilityLabel: "Possible", baseProbabilityScore: "",
  rashDetails: "", furtherInvestigation: "", references: "[]",
};

export default function AdminPage() {
  const apiBase = useContext(ApiContext);
  const { authHeaders } = useContext(AuthContext);
  const [tab, setTab] = useState("associations");
  const [drugs, setDrugs] = useState([]);
  const [rashTypes, setRashTypes] = useState([]);
  const [associations, setAssociations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [labelFilter, setLabelFilter] = useState("");
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [d, r, a] = await Promise.all([
        axios.get(`${apiBase}/drugs`),
        axios.get(`${apiBase}/rash-types`),
        axios.get(`${apiBase}/associations`, { headers: await authHeaders() }),
      ]);
      setDrugs(d.data);
      setRashTypes(r.data);
      setAssociations(a.data);
    } catch (e) {
      setError(e?.response?.status === 401 ? "Your session has expired. Please log in again." : e.message);
    } finally {
      setLoading(false);
    }
  }, [apiBase, authHeaders]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return associations.filter((a) => {
      const matchesQ = !q || a.drug?.genericName?.toLowerCase().includes(q) || a.rashType?.name?.toLowerCase().includes(q);
      const matchesL = !labelFilter || a.documentedProbabilityLabel === labelFilter;
      return matchesQ && matchesL;
    });
  }, [associations, query, labelFilter]);

  const flash = (m) => { setNotice(m); setTimeout(() => setNotice(""), 3000); };

  const saveAssoc = async (payload, id) => {
    try {
      const headers = await authHeaders();
      if (id) await axios.put(`${apiBase}/associations/${id}`, payload, { headers });
      else await axios.post(`${apiBase}/associations`, payload, { headers });
      await load();
      setEditing(null);
      flash(id ? "Association updated." : "Association created.");
    } catch (e) {
      setError(e?.response?.data?.error || "Could not save the association.");
    }
  };

  const remove = async (id) => {
    try {
      await axios.delete(`${apiBase}/associations/${id}`, { headers: await authHeaders() });
      await load();
      flash("Association deleted.");
    } catch (e) {
      setError(e?.response?.data?.error || "Could not delete the association.");
    } finally {
      setConfirm(null);
    }
  };

  const tabs = [
    { key: "associations", label: "Associations" },
    { key: "drugs", label: "Drugs" },
    { key: "rash-types", label: "Rash types" },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Knowledge base</h1>
        <p className="mt-1 text-slate-600">Manage the drug–rash association records that drive every assessment.</p>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="Drugs" value={drugs.length} />
        <Stat label="Rash types" value={rashTypes.length} />
        <Stat label="Associations" value={associations.length} />
      </div>

      <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition ${
              tab === t.key ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <Notice tone="info" icon={<Check className="h-5 w-5" aria-hidden="true" />}>
          {notice}
        </Notice>
      )}
      {error && (
        <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>
          {error}
        </Notice>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
          <Spinner /> Loading knowledge base…
        </div>
      ) : tab === "associations" ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search drug or rash type…"
                  className="field-input pl-9"
                />
              </div>
              <select value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)} className="field-input sm:w-48">
                <option value="">All labels</option>
                {LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
              <button
                onClick={() => setEditing({ ...EMPTY_ASSOC })}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" aria-hidden="true" /> Add association
              </button>
            </div>
          </Card>

          {editing && (
            <AssociationForm
              initial={editing}
              drugs={drugs}
              rashTypes={rashTypes}
              onCancel={() => setEditing(null)}
              onSave={saveAssoc}
            />
          )}

          {filtered.length === 0 ? (
            <Card className="p-10 text-center text-slate-500">
              {associations.length === 0
                ? "No associations yet. Add your first drug–rash record to start building the knowledge base."
                : "No records match your filters."}
            </Card>
          ) : (
            <div className="space-y-2">
              {filtered.map((a) => {
                const s = styleFor(a.documentedProbabilityLabel);
                return (
                  <Card key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {a.drug?.genericName} <span className="text-slate-400">+</span>{" "}
                        <span className="italic text-slate-700">{a.rashType?.name}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Onset {a.typicalOnsetMinDays}–{a.typicalOnsetMaxDays} days
                        {a.systemicFeaturesExpected?.length ? ` · expects ${a.systemicFeaturesExpected.join(", ")}` : ""}
                        {" · updated "}
                        {new Date(a.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${s.chip}`}>
                        {a.documentedProbabilityLabel} · {a.baseProbabilityScore}
                      </span>
                      <button
                        onClick={() =>
                          setEditing({
                            ...a,
                            typicalOnsetMinDays: String(a.typicalOnsetMinDays),
                            typicalOnsetMaxDays: String(a.typicalOnsetMaxDays),
                            baseProbabilityScore: String(a.baseProbabilityScore),
                            references: JSON.stringify(a.references ?? [], null, 2),
                          })
                        }
                        className="rounded-lg border border-slate-300 p-2 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                        aria-label={`Edit ${a.drug?.genericName}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setConfirm(a)}
                        className="rounded-lg border border-slate-300 p-2 text-red-600 transition hover:bg-red-50"
                        aria-label={`Delete ${a.drug?.genericName}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === "drugs" ? (
        <DrugsTab apiBase={apiBase} drugs={drugs} onChanged={load} flash={flash} setError={setError} />
      ) : (
        <RashTypesTab apiBase={apiBase} rashTypes={rashTypes} onChanged={load} flash={flash} setError={setError} />
      )}

      <Disclaimer />

      {confirm && (
        <ConfirmModal
          item={confirm}
          onCancel={() => setConfirm(null)}
          onConfirm={() => remove(confirm.id)}
        />
      )}
    </div>
  );
}

function AssociationForm({ initial, drugs, rashTypes, onCancel, onSave }) {
  const [f, setF] = useState(initial);
  const [isEdit, setIsEdit] = useState(Boolean(initial.id));
  const [refError, setRefError] = useState("");

  useEffect(() => { setF(initial); setIsEdit(Boolean(initial.id)); }, [initial]);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    let refs = [];
    try {
      refs = JSON.parse(f.references || "[]");
      if (!Array.isArray(refs)) throw new Error("not an array");
      setRefError("");
    } catch {
      setRefError("References must be valid JSON, e.g. [{\"title\":\"…\",\"year\":2020}]");
      return;
    }

    const min = parseInt(f.typicalOnsetMinDays, 10);
    const max = parseInt(f.typicalOnsetMaxDays, 10);
    if (!f.drugId || !f.rashTypeId) return;
    if (!Number.isFinite(min) || !Number.isFinite(max)) return;
    if (max < min) { setRefError("Maximum onset must be greater than or equal to minimum onset."); return; }

    onSave(
      {
        drugId: f.drugId,
        rashTypeId: f.rashTypeId,
        typicalOnsetMinDays: min,
        typicalOnsetMaxDays: max,
        systemicFeaturesExpected: f.systemicFeaturesExpected.map((s) => s.trim()).filter(Boolean),
        documentedProbabilityLabel: f.documentedProbabilityLabel,
        baseProbabilityScore: parseFloat(f.baseProbabilityScore),
        rashDetails: f.rashDetails,
        furtherInvestigation: f.furtherInvestigation,
        references: refs,
      },
      f.id
    );
  };

  return (
    <Card className="border-blue-200 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">{isEdit ? "Edit association" : "New association"}</h2>
        <button onClick={onCancel} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Close form">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={submit} className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Basic association</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Drug" htmlFor="a-drug">
              <select id="a-drug" value={f.drugId} onChange={(e) => set("drugId", e.target.value)} className="field-input" required>
                <option value="">Select drug…</option>
                {drugs.map((d) => <option key={d.id} value={d.id}>{d.genericName}</option>)}
              </select>
            </Field>
            <Field label="Rash type" htmlFor="a-rash">
              <select id="a-rash" value={f.rashTypeId} onChange={(e) => set("rashTypeId", e.target.value)} className="field-input" required>
                <option value="">Select rash type…</option>
                {rashTypes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Timing</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Minimum onset (days)" htmlFor="a-min">
              <input id="a-min" type="number" min="0" value={f.typicalOnsetMinDays} onChange={(e) => set("typicalOnsetMinDays", e.target.value)} className="field-input" required />
            </Field>
            <Field label="Maximum onset (days)" htmlFor="a-max">
              <input id="a-max" type="number" min="0" value={f.typicalOnsetMaxDays} onChange={(e) => set("typicalOnsetMaxDays", e.target.value)} className="field-input" required />
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Probability</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Documented label" htmlFor="a-label">
              <select id="a-label" value={f.documentedProbabilityLabel} onChange={(e) => set("documentedProbabilityLabel", e.target.value)} className="field-input">
                {LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
            <Field label="Base score" htmlFor="a-score" hint="Weight before chronology and systemic adjustment.">
              <input id="a-score" type="number" step="0.5" min="0" max="10" value={f.baseProbabilityScore} onChange={(e) => set("baseProbabilityScore", e.target.value)} className="field-input" required />
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Clinical features</legend>
          <p className="mb-2 text-xs text-slate-500">
            Expected features for this reaction. The engine downgrades the score when none are reported.
          </p>
          <ExpectedFeaturesPicker
            value={f.systemicFeaturesExpected}
            onChange={(v) => set("systemicFeaturesExpected", v)}
          />
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Documentation</legend>
          <div className="space-y-4">
            <Field label="Rash details" htmlFor="a-details">
              <textarea id="a-details" rows={3} value={f.rashDetails || ""} onChange={(e) => set("rashDetails", e.target.value)} className="field-input" placeholder="Typical morphology, variants, distinguishing features…" />
            </Field>
            <Field label="Further investigation" htmlFor="a-invest">
              <textarea id="a-invest" rows={3} value={f.furtherInvestigation || ""} onChange={(e) => set("furtherInvestigation", e.target.value)} className="field-input" placeholder="e.g. CBC with eosinophils, LFTs, skin biopsy, drug withdrawal, dermatology referral" />
            </Field>
            <Field label="References (JSON)" htmlFor="a-refs" error={refError} hint='Array of objects, e.g. [{"title":"…","authors":["…"],"journal":"…","year":2020,"PMID":"…"}]'>
              <textarea
                id="a-refs"
                rows={4}
                value={f.references || "[]"}
                onChange={(e) => set("references", e.target.value)}
                className="field-input font-mono text-xs"
                spellCheck={false}
              />
            </Field>
          </div>
        </fieldset>

        {refError && !refError.startsWith("References must") && (
          <Notice tone="error" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>{refError}</Notice>
        )}

        <div className="flex gap-3">
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
            <Check className="h-4 w-4" aria-hidden="true" /> {isEdit ? "Save changes" : "Create association"}
          </button>
          <button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50">
            Cancel
          </button>
        </div>
      </form>
    </Card>
  );
}

/**
 * Toggle list for expected clinical features, driven by the canonical
 * vocabulary at /api/clinical-features so stored values match what the
 * assessment form can produce. Values already present but not in the list are
 * shown separately so nothing is silently dropped.
 */
function ExpectedFeaturesPicker({ value, onChange }) {
  const apiBase = useContext(ApiContext);
  const [groups, setGroups] = useState(null);

  useEffect(() => {
    axios
      .get(`${apiBase}/clinical-features`)
      .then((r) => setGroups(r.data?.groups || []))
      .catch(() => setGroups([]));
  }, [apiBase]);

  const toggle = (v) => {
    const set = new Set(value);
    if (set.has(v)) set.delete(v);
    else set.add(v);
    onChange([...set]);
  };

  if (!groups) {
    return <p className="text-sm text-slate-400">Loading vocabulary…</p>;
  }

  const known = new Set(groups.flatMap((g) => g.items.map((i) => i.value)));
  const legacy = value.filter((v) => !known.has(v));

  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.key}>
          <p className="mb-1.5 text-xs font-medium text-slate-500">{g.label}</p>
          <div className="flex flex-wrap gap-1.5">
            {g.items.map((i) => {
              const on = value.includes(i.value);
              return (
                <button
                  key={i.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(i.value)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    on
                      ? "border-blue-500 bg-blue-100 text-blue-800"
                      : "border-slate-300 bg-white text-slate-600 hover:border-blue-400"
                  }`}
                >
                  {on && <Check className="mr-1 inline h-3 w-3" aria-hidden="true" />}
                  {i.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {legacy.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-semibold text-amber-900">Legacy wording on this record</p>
          <p className="mt-0.5 text-xs text-amber-800">
            These are still matched via the alias table, but are not selectable above:
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {legacy.map((v) => (
              <span key={v} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs text-amber-900">
                {v}
                <button type="button" onClick={() => toggle(v)} className="text-amber-600 hover:text-red-600" aria-label={`Remove ${v}`}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DrugsTab({ apiBase, drugs, onChanged, flash, setError }) {
  const [f, setF] = useState({ genericName: "", brandNames: "", drugClass: "" });
  const [q, setQ] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${apiBase}/drugs`, {
        ...f,
        brandNames: f.brandNames.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setF({ genericName: "", brandNames: "", drugClass: "" });
      await onChanged();
      flash("Drug added.");
    } catch (err) { setError(err.message); }
  };

  const del = async (d) => {
    try { await axios.delete(`${apiBase}/drugs/${d.id}`); await onChanged(); flash("Drug deleted."); }
    catch (err) { setError(err?.response?.data?.error || err.message); }
  };

  const list = drugs.filter((d) => !q || d.genericName.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <SectionHeader title="Add a drug" description="Generic name is required; brand names are comma separated." />
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
          <Field label="Generic name" htmlFor="d-name">
            <input id="d-name" value={f.genericName} onChange={(e) => setF({ ...f, genericName: e.target.value })} className="field-input" required />
          </Field>
          <Field label="Brand names" htmlFor="d-brands">
            <input id="d-brands" value={f.brandNames} onChange={(e) => setF({ ...f, brandNames: e.target.value })} className="field-input" placeholder="Amoxil, Trimox" />
          </Field>
          <Field label="Drug class" htmlFor="d-class">
            <input id="d-class" value={f.drugClass} onChange={(e) => setF({ ...f, drugClass: e.target.value })} className="field-input" placeholder="Penicillin antibiotic" />
          </Field>
          <div className="sm:col-span-3">
            <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add drug
            </button>
          </div>
        </form>
      </Card>

      <Card className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search drugs…" className="field-input pl-9" />
        </div>
      </Card>

      {list.length === 0 ? (
        <Card className="p-10 text-center text-slate-500">No drugs match.</Card>
      ) : (
        <div className="space-y-2">
          {list.map((d) => (
            <Card key={d.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-medium text-slate-900">{d.genericName}</p>
                <p className="text-xs text-slate-500">
                  {d.drugClass || "No class"}{d.brandNames?.length ? ` · ${d.brandNames.join(", ")}` : ""}
                </p>
              </div>
              <button onClick={() => del(d)} className="rounded-lg border border-slate-300 p-2 text-red-600 transition hover:bg-red-50" aria-label={`Delete ${d.genericName}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function RashTypesTab({ apiBase, rashTypes, onChanged, flash, setError }) {
  const [f, setF] = useState({ name: "", definition: "", description: "", typicalDistribution: "" });
  const [q, setQ] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${apiBase}/rash-types`, f);
      setF({ name: "", definition: "", description: "", typicalDistribution: "" });
      await onChanged();
      flash("Rash type added.");
    } catch (err) { setError(err?.response?.data?.error || err.message); }
  };

  const del = async (r) => {
    try { await axios.delete(`${apiBase}/rash-types/${r.id}`); await onChanged(); flash("Rash type deleted."); }
    catch (err) { setError(err?.response?.data?.error || err.message); }
  };

  const list = rashTypes.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <SectionHeader title="Add a rash type" description="The definition is shown to clinicians wherever this pattern is selected." />
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="r-name">
              <input id="r-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="field-input" required />
            </Field>
            <Field label="Typical distribution" htmlFor="r-dist">
              <input id="r-dist" value={f.typicalDistribution} onChange={(e) => setF({ ...f, typicalDistribution: e.target.value })} className="field-input" placeholder="Generalized, trunk-extending…" />
            </Field>
          </div>
          <Field label="Definition (plain language)" htmlFor="r-def">
            <textarea id="r-def" rows={3} value={f.definition} onChange={(e) => setF({ ...f, definition: e.target.value })} className="field-input" required placeholder="Describe what the rash physically looks like." />
          </Field>
          <Field label="Description (optional)" htmlFor="r-desc">
            <textarea id="r-desc" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="field-input" />
          </Field>
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add rash type
          </button>
        </form>
      </Card>

      <Card className="p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search rash types…" className="field-input pl-9" />
        </div>
      </Card>

      {list.length === 0 ? (
        <Card className="p-10 text-center text-slate-500">No rash types match.</Card>
      ) : (
        <div className="space-y-2">
          {list.map((r) => (
            <Card key={r.id} className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{r.name}</p>
                <p className="mt-0.5 text-xs leading-5 text-slate-600">{r.definition}</p>
              </div>
              <button onClick={() => del(r)} className="shrink-0 rounded-lg border border-slate-300 p-2 text-red-600 transition hover:bg-red-50" aria-label={`Delete ${r.name}`}>
                <Trash2 className="h-4 w-4" />
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ConfirmModal({ item, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <Card className="w-full max-w-md p-6">
        <h2 id="confirm-title" className="text-lg font-semibold text-slate-900">Delete this association?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This removes the knowledge-base record for{" "}
          <span className="font-medium text-slate-900">{item.drug?.genericName} + {item.rashType?.name}</span>. It cannot be
          undone, and assessments will fall back to &ldquo;not documented&rdquo; for this pairing.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50">
            Cancel
          </button>
          <button onClick={onConfirm} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700">
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </button>
        </div>
      </Card>
    </div>
  );
}
