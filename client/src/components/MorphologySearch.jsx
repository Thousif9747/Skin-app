import React, { useState, useEffect, useRef, useContext } from "react";
import axios from "axios";
import { Search, Check, ShieldCheck, ShieldAlert, Info, X, Sparkles } from "lucide-react";
import { ApiContext } from "../context/ApiContext";

/**
 * Free-text rash morphology search.
 *
 * Resolution ladder, in order:
 *  1. curated rash type  -> runs the normal scoring path
 *  2. seed term mapped to a curated type -> normal scoring path
 *  3. seed term with no mapping -> offered, but flagged unverified
 *  4. no match -> the free text is still assessed, and returns
 *     "not documented" so the probability step is never skipped
 */
export default function MorphologySearch({ value, onSelect, onClear, autoFocus }) {
  const apiBase = useContext(ApiContext);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [external, setExternal] = useState([]);
  const [externalAvailable, setExternalAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setMatches([]);
      setExternal([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      axios
        .get(`${apiBase}/rash-types/lookup`, { params: { q } })
        .then((r) => {
          setMatches(r.data.matches || []);
          setExternal(r.data.external || []);
          setExternalAvailable(!!r.data.externalAvailable);
          setActive(0);
        })
        .catch(() => setMatches([]))
        .finally(() => setLoading(false));
    }, 220);
    return () => clearTimeout(t);
  }, [query, apiBase]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const choose = (m) => {
    onSelect({
      rashTypeId: m.mappedRashTypeId || null,
      label: m.name,
      enteredText: query.trim(),
      category: m.category,
      verified: m.verified,
      kind: m.kind,
      seedId: m.seedId || null,
      needsDefinition: !m.hasDefinition,
      confidence: m.confidence,
      reasons: m.reasons,
    });
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (e) => {
    const items = matches.length + external.length;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, items - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      const all = [...matches, ...external];
      if (all[active]) {
        if (all[active].kind === "external") {
          onSelect({
            rashTypeId: null, label: all[active].name, enteredText: query.trim(), category: null, verified: false,
            kind: "external", seedId: null, needsDefinition: true, confidence: null,
            reasons: [`external code ${all[active].code || "n/a"}`],
          });
          setOpen(false); setQuery("");
        } else choose(all[active]);
      }
    } else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4" ref={boxRef}>
      <div className="mb-2 flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
        <p className="text-sm text-blue-900">
          Describe the rash in your own words. It will be matched against the terminology list
          {" "}(<span className="font-medium">178 terms</span>) and synonyms.
        </p>
      </div>

      {value ? (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-green-300 bg-green-50 p-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-green-900">
              <Check className="h-4 w-4" aria-hidden="true" /> {value.label}
            </p>
            <p className="mt-1 text-xs text-green-800">
              {value.mappedRashTypeId
                ? "Matched to a reviewed record — standard scoring applies."
                : "No reviewed record for this term yet. The assessment will run but will report “not documented”."}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {value.category && <Pill>{value.category}</Pill>}
              {value.verified ? (
                <Pill tone="green"><ShieldCheck className="h-3 w-3" aria-hidden="true" /> verified</Pill>
              ) : (
                <Pill tone="amber"><ShieldAlert className="h-3 w-3" aria-hidden="true" /> unverified</Pill>
              )}
              {value.confidence != null && <Pill tone="slate">{value.confidence}% match</Pill>}
              {value.kind === "external" && <Pill tone="slate">external</Pill>}
            </div>
            {value.reasons?.length > 0 && (
              <p className="mt-1.5 text-xs text-green-700">Why: {value.reasons.join("; ")}</p>
            )}
          </div>
          <button onClick={onClear} className="rounded p-1 text-green-700 hover:bg-green-100" aria-label="Clear morphology">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            autoFocus={autoFocus}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            placeholder="e.g. red itchy welds, peeling skin, dark patches that come back at the same spot…"
            className="field-input bg-white pl-9"
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            autoComplete="off"
          />
          {loading && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">searching…</span>}

          {open && query.trim().length >= 2 && (
            <ul className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg" role="listbox">
              {matches.length === 0 && external.length === 0 && !loading && (
                <li className="px-3 py-3 text-sm text-slate-500">
                  No terminology match. You can still continue — the term will be assessed as “not documented”.
                </li>
              )}

              {matches.map((m, i) => {
                const isActive = i === active;
                return (
                  <li key={`${m.kind}-${m.id}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(m)}
                      className={`block w-full px-3 py-2 text-left ${isActive ? "bg-blue-50" : ""}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">{m.name}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          {m.verified ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-medium text-green-800">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" /> verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              <ShieldAlert className="h-3 w-3" aria-hidden="true" /> unverified
                            </span>
                          )}
                          <span className="text-[11px] font-semibold tabular-nums text-slate-500">{m.confidence}%</span>
                        </span>
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {m.category && <span className="mr-1.5 rounded bg-slate-100 px-1 py-0.5">{m.category}</span>}
                        {m.reasons?.slice(0, 2).join("; ")}
                      </span>
                      {m.mappedRashTypeId && (
                        <span className="mt-0.5 block text-[11px] font-medium text-blue-700">
                          → maps to a reviewed record
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}

              {external.length > 0 && (
                <>
                  <li className="mt-1 border-t border-slate-100 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    External terminology (BioPortal)
                  </li>
                  {external.map((e, i) => {
                    const idx = matches.length + i;
                    const isActive = idx === active;
                    return (
                      <li key={`ext-${e.code || e.name}`}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActive(idx)}
                          onClick={() => {
                            onSelect({
                              rashTypeId: null, label: e.name, enteredText: query.trim(), category: null, verified: false,
                              kind: "external", seedId: null, needsDefinition: true, confidence: null,
                              reasons: [`external code ${e.code || "n/a"}`],
                            });
                            setOpen(false); setQuery("");
                          }}
                          className={`block w-full px-3 py-2 text-left ${isActive ? "bg-blue-50" : ""}`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm text-slate-800">{e.name}</span>
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-purple-100 px-1.5 py-0.5 text-[10px] font-medium text-purple-800">
                              <Sparkles className="h-3 w-3" aria-hidden="true" /> {e.ontology || "external"}
                            </span>
                          </span>
                          {e.code && <span className="block text-[11px] text-slate-500">code: {e.code}</span>}
                        </button>
                      </li>
                    );
                  })}
                </>
              )}
            </ul>
          )}
        </div>
      )}

      {externalAvailable && matches.length === 0 && (
        <p className="mt-2 text-xs text-slate-500">External terminology lookup is enabled (BioPortal).</p>
      )}
    </div>
  );
}

function Pill({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-green-100 text-green-800",
    amber: "bg-amber-100 text-amber-800",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}
