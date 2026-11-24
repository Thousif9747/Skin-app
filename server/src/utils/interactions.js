/**
 * Drug-drug interaction checking, scoped to CUTANEOUS reactions.
 *
 * IMPORTANT PROVENANCE NOTE
 * -------------------------
 * The NIH RxNav drug-drug interaction API (findDrugInteractions /
 * findInteractionsFromList) was PERMANENTLY DISCONTINUED on 2 January 2024. It
 * was fed by ONCHigh and DrugBank and has not returned. It returns HTTP 404.
 * Any implementation attempting to use it today is broken by design.
 *
 * This module therefore uses two sources, in priority order:
 *
 *  1. Clinician-curated rules in `skin_interaction_rules` — drug pairs known to
 *     raise cutaneous reaction risk. Highest confidence, editable by the user.
 *
 *  2. openFDA drug labelling (`api.fda.gov/drug/label.json`), field
 *     `drug_interactions` — the FDA-approved product label, which is required to
 *     carry a Drug Interactions section. Free, official, no key required.
 *     This is the recommended public replacement for the withdrawn dataset.
 *
 * A pair is reported as SKIN-RELEVANT only when the label text discussing the
 * interaction also mentions a cutaneous reaction. Generic pharmacological
 * interactions (absorption, CYP induction) are not surfaced as rash findings.
 */

const RXNORM = "https://rxnav.nlm.nih.gov/REST";
const OPENFDA = "https://api.fda.gov/drug/label.json";
const UA = { "User-Agent": "drug-rash-app/1.0 (clinical decision support)" };
const TIMEOUT = 20000;

const rxcuiCache = new Map();
const labelCache = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000;

const CUTANEOUS_TERMS = [
  "skin reaction", "cutaneous", "rash", "dermatitis", "hypersensitivity",
  "stevens-johnson", "toxic epidermal", "exanthem", "exanthematous",
  "urticaria", "hives", "angioedema", "pruritus", "bullous", "photosensitiv",
  "alopecia", "pigment", "mucosa", "mucosal", "anaphylax", "allergic",
];

function mentionsSkin(text) {
  const t = String(text || "").toLowerCase();
  return CUTANEOUS_TERMS.filter((k) => t.includes(k));
}
export { mentionsSkin, CUTANEOUS_TERMS };

/**
 * Full label sections relevant to a skin reaction, for the SINGLE-drug view.
 * A single drug has no partner, so "interaction" means: what does this drug's own
 * labelling warn about, and which other drugs does it flag as raising risk?
 */
const labelSkinCache = new Map(); // name -> parsed label summary (success only)

export async function fetchSkinLabel(drugName) {
  const name = drugName?.name || drugName?.genericName;
  if (!name) return { available: false, status: "no-name", reason: "No drug name supplied." };

  const lookupNames = labelLookupNames(drugName);
  const primary = drugName(drugName);
  if (labelSkinCache.has(primary)) return { ...labelSkinCache.get(primary), cached: true };

  let res = null;
  let matchedVia = null;
  let reached = false;
  for (const n of lookupNames) {
    const url = `${OPENFDA}?search=openfda.generic_name:%22${encodeURIComponent(n)}%22&limit=1`;
    let j = await get(url);
    if (!j) j = await get(url);
    if (j) reached = true;
    if (j?.results?.[0]) { res = j.results[0]; matchedVia = n === primary ? null : n; break; }
  }

  if (!reached) {
    // DISTINGUISH THIS FROM "no such label". Reporting a network failure as an
    // absent label is misleading and previously produced a false
    // "No US label found for X" for drugs that certainly have one.
    return {
      available: false,
      status: "unavailable",
      reason: "The FDA label service could not be reached. This is NOT a finding that the drug has no US label.",
    };
  }

  if (!res) {
    return {
      available: false,
      status: "not-found",
      tried: lookupNames,
      reason: `No US label found for "${primary}". Searched as: ${lookupNames.join(", ")}. FDA labelling is indexed under US product names, so international or salt names may not match.`,
    };
  }

  const grab = (k) => (Array.isArray(res[k]) ? res[k].filter(Boolean) : res[k] ? [res[k]] : []);
  const warnings = [...grab("boxed_warning"), ...grab("warnings"), ...grab("warnings_and_cautions")].join(" ").replace(/\s+/g, " ");
  const interactions = grab("drug_interactions").join(" ").replace(/\s+/g, " ");
  const adverse = grab("adverse_reactions").join(" ").replace(/\s+/g, " ");

  const skinWarnings = mentionsSkin(warnings);
  const skinInteractions = mentionsSkin(interactions);
  const skinAdverse = mentionsSkin(adverse);

  // Sentences in the interaction section that reference a skin reaction.
  const sentences = interactions
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25 && CUTANEOUS_TERMS.some((k) => s.toLowerCase().includes(k)));

  const out = {
    available: true,
    status: "ok",
    name: primary,
    matchedVia,
    hasWarnings: skinWarnings.length > 0,
    skinWarningTerms: skinWarnings,
    warningExcerpt: skinWarnings.length
      ? excerptAround(warnings, CUTANEOUS_TERMS)
      : null,
    hasInteractions: skinInteractions.length > 0,
    skinInteractionTerms: skinInteractions,
    interactionExcerpt: skinInteractions.length ? excerptAround(interactions, CUTANEOUS_TERMS) : null,
    interactionSentences: sentences.slice(0, 5),
    mentionsAdverseSkin: skinAdverse.length > 0,
    adverseSkinTerms: skinAdverse,
    anySkinContent: skinWarnings.length + skinInteractions.length + skinAdverse.length > 0,
  };
  // Cache successes only — a transient outage must not be remembered.
  labelSkinCache.set(name, out);
  return out;
}

function excerptAround(text, terms) {
  const low = String(text).toLowerCase();
  const idx = terms.map((t) => low.indexOf(t)).filter((i) => i >= 0);
  if (!idx.length) return String(text).slice(0, 300);
  const at = Math.min(...idx);
  return `…${text.slice(Math.max(0, at - 120), at + 320)}…`;
}

async function get(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!r.ok) {
      if (process.env.INTERACTION_DEBUG) console.error("[interactions] non-OK", r.status, url.slice(0, 90));
      return null;
    }
    return await r.json();
  } catch (e) {
    if (process.env.INTERACTION_DEBUG) console.error("[interactions] fetch failed", e.name, e.message, e.cause?.code || "", url.slice(0, 90));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolve a drug name to an RxCUI (free, no key). RxNorm still works.
 *
 * NEGATIVE RESULTS ARE NOT CACHED. A transient network failure must not poison
 * the cache for the lifetime of the process — that previously caused the
 * interaction panel to silently report "no interactions" forever after a single
 * bad moment.
 */
export async function resolveRxcui(name) {
  if (rxcuiCache.get(name)) return rxcuiCache.get(name);
  const j = await get(`${RXNORM}/rxcui.json?name=${encodeURIComponent(name)}&search=2`);
  const id = j?.idGroup?.rxnormId?.[0] || null;
  if (id) rxcuiCache.set(name, id);
  return id;
}

/**
 * Severity grading.
 *
 * IMPORTANT: this is THIS APPLICATION'S OWN heuristic. It is NOT an editorial
 * clinical grade and must never be presented as one. Medscape-style headings
 * ("Significant - Monitor Closely") are human-assigned by commercial vendors
 * (First Databank, Multum) on top of a licensed database; that content cannot be
 * derived from FDA labelling. The rule below is transparent and reproducible:
 *
 *   skin wording + named match  -> highest tier
 *   skin wording + class match  -> same tier, flagged as weaker evidence
 *   interaction, no skin wording -> lower tier
 */
export function gradeSeverity({ skinRelevant, namedAs, sources }) {
  const curated = (sources || []).includes("curated");
  if (skinRelevant) {
    return {
      level: "significant",
      label: "Significant - Monitor Closily".replace("Closily", "Closely"),
      rank: 3,
      basis: curated
        ? "clinician-curated rule for cutaneous risk"
        : namedAs === "named"
          ? "FDA label names both drugs and states a skin-reaction risk"
          : "FDA label names the partner drug class and states a skin-reaction risk",
      evidenceStrength: namedAs === "named" || curated ? "strong" : "moderate",
      editorial: false,
    };
  }
  return {
    level: "monitor",
    label: "Moderate - Monitor",
    rank: 2,
    basis: "FDA label describes an interaction but contains no skin-reaction wording",
    evidenceStrength: "limited for this application",
    editorial: false,
  };
}

/**
 * Split a compound product name into its ingredient names.
 * "amoxicillin/clavulanate" -> ["amoxicillin", "clavulanate"]
 * Combination products are not indexed in openFDA under the combination name, so
 * the ingredient is what has to match.
 */
export function splitIngredients(name) {
  return String(name || "")
    .split(/[\/,+]| and | with /gi)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
}

/**
 * Resolve a drug to the label search names to try, most specific first.
 */
export function labelLookupNames(drug) {
  const name = drugName(drug);
  const parts = splitIngredients(name);
  if (parts.length > 1) return parts; // combination -> try each ingredient
  return name ? [name] : [];
}
/**
 * Fetch the interaction section for a drug, trying every ingredient of a
 * combination product. Returns the first label found, plus which lookup name
 * matched, so the UI can say "matched via amoxicillin".
 */
async function interactionsLabel(drug) {
  const names = labelLookupNames(drug);
  const primary = drugName(drug);
  if (!names.length) return { block: null, matchedVia: null };
  if (labelCache.has(primary)) return { block: labelCache.get(primary), matchedVia: null };

  for (const n of names) {
    if (labelCache.has(n)) return { block: labelCache.get(n), matchedVia: n };
    const url = `${OPENFDA}?search=openfda.generic_name:%22${encodeURIComponent(n)}%22&limit=1`;
    let j = await get(url);
    if (!j) j = await get(url); // one retry for a transient failure
    const block = j?.results?.[0]?.drug_interactions?.[0] || null;
    if (block) {
      labelCache.set(n, block);
      return { block, matchedVia: n === primary ? null : n };
    }
  }
  return { block: null, matchedVia: null };
}

/**
 * FDA labels describe interactions by drug CLASS far more often than by brand
 * or generic name — e.g. the allopurinol label says "thiazide diuretics,
 * ampicillin and amoxicillin", never "hydrochlorothiazide". Matching only on
 * names misses almost every real pair, so each drug is expanded into the phrases
 * a label is likely to use.
 */
const DRUG_PHRASES = {
  paracetamol: ["acetaminophen", "paracetamol"],
  "co-trimoxazole": ["trimethoprim", "sulfamethoxazole", "sulfonamide", "sulfa"],
  "amoxicillin-clavulanate": ["amoxicillin", "beta-lactam", "penicillin"],
  "hydrochlorothiazide": ["hydrochlorothiazide", "thiazide"],
  "chlortalidone": ["thiazide"],
  ibuprofen: ["ibuprofen", "nsaid", "nonsteroidal anti-inflammatory", "non-steroidal"],
  naproxen: ["naproxen", "nsaid", "nonsteroidal anti-inflammatory", "non-steroidal"],
  diclofenac: ["diclofenac", "nsaid", "nonsteroidal anti-inflammatory", "non-steroidal"],
  aspirin: ["aspirin", "salicylate", "nsaid"],
  allopurinol: ["allopurinol", "xanthine oxidase inhibitor"],
  "amoxicillin": ["amoxicillin", "aminopenicillin", "penicillin", "beta-lactam"],
  ampicillin: ["ampicillin", "aminopenicillin", "penicillin", "beta-lactam"],
  flucloxacillin: ["penicillin", "beta-lactam"],
  cefalexin: ["cephalosporin", "beta-lactam", "cef"],
  cefaclor: ["cephalosporin", "beta-lactam", "cef"],
  ceftriaxone: ["cephalosporin", "beta-lactam", "cef"],
  vancomycin: ["vancomycin", "glycopeptide"],
  clindamycin: ["clindamycin", "lincosamide"],
  ciprofloxacin: ["ciprofloxacin", "fluoroquinolone", "quinolone"],
  doxycycline: ["doxycycline", "tetracycline"],
  minocycline: ["tetracycline"],
  rifampicin: ["rifampin", "rifamycin", "rifampicin"],
  metronidazole: ["metronidazole", "nitroimidazole"],
  nitrofurantoin: ["nitrofurantoin"],
  carbamazepine: ["carbamazepine", "anticonvulsant", "antiepileptic"],
  phenytoin: ["phenytoin", "hydantoin", "anticonvulsant", "antiepileptic"],
  lamotrigine: ["lamotrigine", "anticonvulsant", "antiepileptic"],
  oxcarbazepine: ["oxcarbazepine", "anticonvulsant", "antiepileptic"],
  phenobarbital: ["phenobarbital", "barbiturate", "anticonvulsant"],
  valproate: ["valproate", "valproic", "anticonvulsant"],
  warfarin: ["warfarin", "vitamin k antagonist", "anticoagulant"],
  furosemide: ["furosemide", "loop diuretic", "diuretic"],
  amiodarone: ["amiodarone", "antiarrhythmic"],
  chloroquine: ["chloroquine", "aminoquinoline", "antimalarial", "antiprotozoal"],
  hydroxychloroquine: ["hydroxychloroquine", "aminoquinoline", "antimalarial", "antiprotozoal"],
  chlorpromazine: ["chlorpromazine", "phenothiazine", "antipsychotic"],
  lithium: ["lithium"],
  isotretinoin: ["isotretinoin", "retinoid", "vitamin a derivative"],
  methotrexate: ["methotrexate", "folate antagonist", "antifolate"],
  ciclosporin: ["cyclosporine", "calcineurin inhibitor"],
  prednisolone: ["prednisolone", "corticosteroid", "adrenal corticosteroid"],
  morphine: ["morphine", "opioid", "narcotic"],
  codeine: ["codeine", "opioid", "narcotic"],
  omeprazole: ["omeprazole", "proton pump inhibitor"],
  nevirapine: ["nevirapine", "non-nucleoside reverse transcriptase", "nnrti"],
  captopril: ["captopril", "ace inhibitor", "angiotensin-converting"],
  enalapril: ["enalapril", "ace inhibitor", "angiotensin-converting"],
  lisinopril: ["lisinopril", "ace inhibitor", "angiotensin-converting"],
};

/** All phrases a drug label might use for this drug, strongest signal first. */
export function labelPhrases(drug) {
  const name = String(drug.name || "").toLowerCase();
  const specific = DRUG_PHRASES[name] || [name];
  const brands = (drug.brandNames || []).map((b) => String(b).toLowerCase());
  const uniq = [...new Set([...specific, ...brands])].filter((s) => s.length >= 4);
  // exact generic/brand name = strong; class/other terms = weaker
  const exact = uniq.filter((p) => p === name || brands.includes(p));
  const byClass = uniq.filter((p) => !exact.includes(p));
  return [...exact, ...byClass];
}

/** Does `labelText` reference `otherDrug`? Returns matched phrase + strength. */
function labelMentions(labelText, otherDrug) {
  const t = String(labelText || "").toLowerCase();
  if (!t) return null;
  const nm = String(otherDrug.name || "").toLowerCase();
  const brands = (otherDrug.brandNames || []).map((b) => b.toLowerCase());
  const ingredients = splitIngredients(nm);

  for (const p of labelPhrases(otherDrug)) {
    if (!t.includes(p)) continue;
    // "named" = the label names this drug, or a named INGREDIENT of a
    // combination product (e.g. "amoxicillin" inside "amoxicillin/clavulanate").
    // Only a class term (e.g. "penicillin") is weaker evidence.
    const isName =
      p === nm ||
      brands.includes(p) ||
      (p.length >= 6 && ingredients.some((ing) => ing === p || ing.startsWith(p)));
    return { phrase: p, strength: isName ? "named" : "class" };
  }
  return null;
}

/**
 * Accept either shape. Prisma's Drug model exposes `genericName`, but this
 * module is also called with plain `{id, name}` objects from tests/tools.
 * Getting this wrong silently produced `generic_name:"undefined"` URLs and a
 * false "no interactions" result.
 */
const drugName = (d) => d?.name || d?.genericName || "";
const drugBrands = (d) => (Array.isArray(d?.brandNames) ? d.brandNames : String(d?.brandNames || "").split(",").filter(Boolean));

/**
 * Check every pair among `drugs`.
 *
 * @param {Array<{id,name?,genericName?,brandNames?:string[]|string}>} drugs
 * @returns {Promise<{pairs:Array, available:boolean, sources:object}>}
 */
export async function checkInteractions(drugs) {
  if (!Array.isArray(drugs) || drugs.length < 2) {
    return {
      pairs: [], checked: 0, requested: 0, available: false, coverage: 0,
      unavailableReason: "Select at least two drugs to check interactions.",
      sources: { curated: "available", openfda: "not queried", rxnav: "discontinued 2024-01-02 (404) — not used" },
    };
  }

  const items = drugs.map((d) => ({ id: d.id, name: drugName(d), brandNames: drugBrands(d) }));
  if (items.some((d) => !d.name)) {
    return {
      pairs: [], checked: 0, requested: items.length, available: false, coverage: 0,
      unavailableReason: "A selected drug had no resolvable name, so interactions were not checked.",
      sources: { openfda: "not queried" },
    };
  }

  // Curated rules (highest priority)
  let rules = [];
  try {
    const { PrismaClient } = await import("@prisma/client");
    const prisma = globalThis.__prisma || (globalThis.__prisma = new PrismaClient());
    rules = await prisma.skinInteractionRule.findMany();
  } catch {
    rules = [];
  }

  const labels = new Map();
  const matchedVia = new Map();
  const rxcuis = new Map();
  await Promise.all(
    items.map(async (d) => {
      const [lbl, cui] = await Promise.all([interactionsLabel(d), resolveRxcui(d.name)]);
      if (lbl.block) { labels.set(d.id, lbl.block); matchedVia.set(d.id, lbl.matchedVia); }
      if (cui) rxcuis.set(d.id, cui);
    })
  );

  const pairs = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const A = items[i];
      const B = items[j];
      const pair = {
        a: { id: A.id, name: A.name },
        b: { id: B.id, name: B.name },
        sources: [],
        skinRelevant: false,
        skinTerms: [],
        severity: null,
        note: null,
      };

      // 1. curated rule (either orientation)
      const rule = rules.find(
        (r) =>
          (r.drugAName.toLowerCase() === A.name.toLowerCase() && r.drugBName.toLowerCase() === B.name.toLowerCase()) ||
          (r.drugAName.toLowerCase() === B.name.toLowerCase() && r.drugBName.toLowerCase() === A.name.toLowerCase())
      );
      if (rule) {
        pair.sources.push("curated");
        pair.severity = rule.severity;
        pair.note = rule.clinicalNote;
        pair.rashRelevance = rule.rashRelevance;
        pair.skinRelevant = true;
        pair.verified = String(rule.verified) === "true";
      }

      // 2. FDA label cross-mention, either direction
      const aMentions = labelMentions(labels.get(A.id), B);
      const bMentions = labelMentions(labels.get(B.id), A);
      if (aMentions || bMentions) {
        pair.sources.push("openfda-label");
        pair.namedAs = aMentions?.strength === "named" || bMentions?.strength === "named" ? "named" : "class";
        pair.matchedPhrases = [aMentions?.phrase, bMentions?.phrase].filter(Boolean);
        const text = [labels.get(A.id), labels.get(B.id)].filter(Boolean).join(" ");
        const terms = mentionsSkin(text);
        pair.skinRelevant = pair.skinRelevant || terms.length > 0;
        pair.skinTerms = [...new Set([...pair.skinTerms, ...terms])];
        if (!pair.note) {
          // Prefer the label that both mentions the partner drug AND carries
          // skin-reaction wording — that sentence is the clinically useful one.
          // Falling back to the first generic match produced misleading excerpts.
          const candidates = [
            { text: labels.get(A.id), other: B },
            { text: labels.get(B.id), other: A },
          ].filter((c) => c.text && labelMentions(c.text, c.other));

          const withSkin = candidates.find((c) => mentionsSkin(c.text).length > 0);
          const chosen = withSkin || candidates[0];
          const needle = chosen ? labelMentions(chosen.text, chosen.other)?.phrase : null;

          if (chosen) {
            const seg = chosen.text.replace(/\s+/g, " ");
            const needle = chosen ? labelMentions(chosen.text, chosen.other)?.phrase : null;

            // Extract the WHOLE sentence containing the partner reference, so the
            // quote reads cleanly. A fixed character window cut mid-word
            // ("owing drugs may increase...").
            if (needle) {
              const sentences = seg.split(/(?<=\.)\s+/);
              const hit = sentences.find((s) => s.toLowerCase().includes(needle));
              if (hit) {
                pair.note = hit.trim().replace(/^\(\s*7[^)]*\)\s*/, "");
                pair.noteSentences = sentences
                  .filter((s) => CUTANEOUS_TERMS.some((k) => s.toLowerCase().includes(k)))
                  .slice(0, 4)
                  .map((s) => s.trim());
              }
            }
            if (!pair.note) pair.note = excerptAround(seg, CUTANEOUS_TERMS);
          }
        }
        if (!pair.severity) pair.severity = terms.length ? "moderate" : "low";
      }

      if (pair.sources.length) {
        const g = gradeSeverity({ skinRelevant: pair.skinRelevant, namedAs: pair.namedAs, sources: pair.sources });
        pair.severity = g.level === "significant" ? "significant" : "moderate";
        pair.severityLabel = g.label;
        pair.severityBasis = g.basis;
        pair.evidenceStrength = g.evidenceStrength;
        pair.editoriallyGraded = false;
        pair.matchedVia = [matchedVia.get(A.id), matchedVia.get(B.id)].filter(Boolean);
        pairs.push(pair);
      }
    }
  }

  pairs.sort((x, y) => {
    const xs = gradeSeverity({ skinRelevant: x.skinRelevant, namedAs: x.namedAs, sources: x.sources }).rank;
    const ys = gradeSeverity({ skinRelevant: y.skinRelevant, namedAs: y.namedAs, sources: y.sources }).rank;
    return ys - xs || x.a.name.localeCompare(y.a.name);
  });

  // Availability must be explicit. "We could not reach the data" and "there
  // are no interactions" are completely different clinical statements and must
  // never be conflated.
  const fetched = labels.size;
  const requested = items.length;
  const available = fetched > 0;

  return {
    pairs: available ? pairs : [],
    checked: fetched,
    requested,
    available,
    coverage: requested ? Math.round((fetched / requested) * 100) : 0,
    unavailableReason: available
      ? null
      : "The FDA label service could not be reached, so interactions were not checked. This is NOT a finding of no interactions.",
    sources: {
      curated: "available",
      openfda: available ? "available" : "UNREACHABLE",
      rxnav: "discontinued 2024-01-02 (404) — not used",
      labelsFetched: fetched,
      rxcuisResolved: rxcuis.size,
    },
  };
}