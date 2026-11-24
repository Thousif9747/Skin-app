/**
 * Optional external terminology lookup.
 *
 * DESIGN RULE: the app must never depend on this. The local CSV terminology
 * table plus the normaliser in terminology.js is the primary path and works
 * offline with no key and no licensing encumbrance.
 *
 * This module is only consulted when BIOPORTAL_API_KEY is set, and every
 * failure degrades silently to "no external suggestion".
 *
 * LICENSING WARNING: BioPortal is a gateway to third-party ontologies, not a
 * licence. Many of the vocabularies it exposes are NOT freely redistributable
 * (SNOMED CT requires a licence; MedDRA is subscription-only and expensive).
 * Only store codes you are licensed to keep, and prefer the local table for
 * anything you persist.
 */

const BASE = "https://data.bioontology.org";
const TIMEOUT_MS = 4000;

let cache = new Map();
const CACHE_TTL_MS = 60 * 60 * 1000;

function apiKey() {
  return process.env.BIOPORTAL_API_KEY || "";
}

export function isEnabled() {
  return Boolean(apiKey());
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Pull the ontology acronym out of the @id, e.g. ".../ontology/MESH/D002647". */
function ontologyFromId(id) {
  const s = String(id || "");
  let m = s.match(/\/ontology\/([^/]+)\//);
  if (m) return m[1];
  m = s.match(/\/ontology\/([^/?#]+)$/); // @id may end at the acronym
  if (m) return m[1];
  return null;
}

/** When the same concept appears in several vocabularies, prefer these. */
const PREFERRED_ONTOLOGIES = ["SNOMEDCT", "MESH", "NCIT", "FMA", "RXNORM"];

/**
 * Billing/coding schemes mirror the same clinical concept as a distinct class
 * per encounter type ("initial encounter", "sequela"). They add noise without
 * adding clinical meaning, so they are dropped rather than shown.
 */
const DROPPED_ONTOLOGIES = new Set(["ICD10CM", "ICD9CM", "ICPC2P", "DRG"]);

/** BioPortal returns definition/cui/synonym as ARRAYS, sometimes empty. */
function first(value) {
  if (Array.isArray(value)) return value.find((v) => v != null && v !== "") ?? null;
  return value ?? null;
}

/**
 * Search BioPortal across a chosen set of ontologies.
 *
 * Response shape notes (verified against the live API):
 *  - results live in `collection`, NOT `results`
 *  - the name field is `prefLabel`
 *  - `definition`, `cui` and `synonym` are ARRAYS
 *  - the source vocabulary is only in `@id`, not an `ontology` field
 *
 * The same concept is commonly returned once per containing vocabulary with an
 * identical CUI, so results are deduplicated by CUI and the most useful
 * vocabulary label is kept.
 */
export async function searchExternal(term, { limit = 8, ontologies } = {}) {
  const key = apiKey();
  if (!key || !term || !term.trim()) return { available: false, results: [] };

  const q = term.trim().toLowerCase();
  const cached = cache.get(q);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return { available: true, source: "bioportal", ...cached.data };
  }

  const onto = ontologies || (process.env.BIOPORTAL_ONTOLOGIES || "NCIT,FMA,RXNOM").split(",");
  const url =
    `${BASE}/search?` +
    new URLSearchParams({
      q,
      ontology: onto.join(","),
      offset: "0",
      // ask for extra so dedupe still leaves enough distinct concepts
      limit: String(Math.min(100, limit * 6)),
      apikey: key,
    }).toString();

  const data = await fetchJson(url);
  if (!data) return { available: false, results: [] };

  const rows = Array.isArray(data.collection) ? data.collection : Array.isArray(data.results) ? data.results : null;
  if (!rows) return { available: false, results: [] };

  const mapped = rows
    .filter((r) => !r.obsolete)
    .map((r) => ({
      name: r.prefLabel || r.label || null,
      code: first(r.cui),
      ontology: ontologyFromId(r["@id"]) || r.ontology || null,
      definition: first(r.definition),
      synonyms: Array.isArray(r.synonym) ? r.synonym.slice(0, 6) : [],
      uri: r.links?.self || r["@id"] || null,
    }))
    .filter((r) => r.name && !DROPPED_ONTOLOGIES.has(r.ontology));

  // Deduplicate by CUI (falling back to lowercased name), keeping the first
  // occurrence but relabelling it with the best available ontology acronym.
  const byKey = new Map();
  for (const r of mapped) {
    const key2 = r.code || `~${r.name.toLowerCase()}`;
    const existing = byKey.get(key2);
    if (!existing) {
      byKey.set(key2, { ...r, alsoIn: [] });
    } else {
      if (r.ontology) existing.alsoIn.push(r.ontology);
      const better =
        PREFERRED_ONTOLOGIES.indexOf(r.ontology) > PREFERRED_ONTOLOGIES.indexOf(existing.ontology || "") &&
        PREFERRED_ONTOLOGIES.indexOf(r.ontology) !== -1;
      if (better) existing.ontology = r.ontology;
      if (!existing.definition && r.definition) existing.definition = r.definition;
    }
  }

  // Second pass: an entry that arrived WITHOUT a CUI may still be the same
  // concept as one that arrived with one (BioPortal is inconsistent about cui).
  // Merge those case-insensitively so "chilblains" and "Chilblains" collapse.
  const out = [];
  for (const r of byKey.values()) {
    if (!r.code) {
      const twin = out.find((o) => o.name.toLowerCase() === r.name.toLowerCase());
      if (twin) {
        if (!twin.definition && r.definition) twin.definition = r.definition;
        continue;
      }
    }
    out.push(r);
  }

  const results = out.slice(0, limit);
  cache.set(q, { at: Date.now(), data: { results } });
  return { available: true, source: "bioportal", totalCount: data.totalCount ?? results.length, results };
}

/**
 * Validate a stored external code without adding a dependency to every request.
 * Returns null on any failure.
 */
export async function validateExternalCode(code, ontology) {
  const key = apiKey();
  if (!key || !code) return null;
  const url =
    `${BASE}/ontologies/${encodeURIComponent(ontology)}/classes/${encodeURIComponent(code)}` +
    `?${new URLSearchParams({ apikey: key }).toString()}`;
  const data = await fetchJson(url);
  if (!data) return null;
  return { name: data.label || null, code, ontology, definition: data.desc || null };
}
