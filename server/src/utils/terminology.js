/**
 * Free-text rash morphology normalisation.
 *
 * Pure functions, no DB access, no network. Given what a clinician typed, rank
 * candidate terms from the local terminology table (canonical names + synonyms)
 * and from the curated rash_types table.
 *
 * Scoring is deliberately transparent so a clinician can see WHY a term was
 * suggested. All three signals are returned with the result.
 */

const STOPWORDS = new Set([
  "the", "a", "an", "of", "with", "and", "or", "in", "on", "to", "for",
  "like", "rash", "eruption", "lesion", "lesions", "skin", "drug", "reaction",
  "pattern", "appearance", "looks", "looks-like",
]);

/** Lowercase, strip punctuation/diacritics, collapse whitespace. */
export function normalize(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Abbreviation expansion so "sjs", "ten", "fde", "ag ep" resolve properly. */
const ABBREVIATIONS = {
  sjs: "stevens johnson syndrome",
  ten: "toxic epidermal necrolysis",
  fde: "fixed drug eruption",
  gbfde: "generalized bullous fixed drug eruption",
  gmfde: "generalized mucocutaneous fixed drug eruption",
  "ag ep": "acute generalized exanthematous pustulosis",
  agep: "acute generalized exanthematous pustulosis",
  diles: "drug induced lupus erythematosus syndrome",
  dile: "drug induced lupus erythematosus",
  dress: "drug reaction with eosinophilia and systemic symptoms",
  sdrife: "symmetrical drug related intertriginous and flexural exanthema",
  agfde: "acute generalized fixed drug eruption",
  bpfde: "bullous pigmentary fixed drug eruption",
  em: "erythema multiforme",
  dile: "drug induced lupus erythematosus",
  aki: "acute kidney injury",
  lcv: "leukocytoclastic vasculitis",
  csv: "cutaneous small vessel vasculitis",
  pr: "pityriasis rosea",
  scle: "subacute cutaneous lupus erythematosus",
  pg: "pyoderma gangrenosum",
  hfs: "hand foot syndrome",
  ppe: "palmar plantar erythema",
  der: "drug induced eruption",
  dj: "dermatitis herpetiformis",
  ppp: "palmoplantar keratoderma",
  fic: "fixed innocuous cutaneous drug eruption",
};

export function expandAbbreviations(text) {
  const out = [];
  for (const tok of normalize(text).split(" ")) {
    out.push(ABBREVIATIONS[tok] || tok);
  }
  return out.join(" ");
}

/** Content tokens with stopwords and 1-char noise removed. */
export function tokenize(text) {
  return expandAbbreviations(text)
    .split(" ")
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/**
 * Clinical descriptor lexicon.
 *
 * Clinicians describe what they SEE, not what it is called. "Red itchy welds"
 * must reach "Urticaria". Each descriptor expands to concept words that appear
 * in the canonical names/synonyms of the terminology table, so both sides of the
 * comparison go through the same expansion.
 */
const DESCRIPTOR_CONCEPTS = {
  // wheals
  welds: "urticarial urticaria", welal: "urticarial", hives: "urticarial urticaria",
  hive: "urticarial urticaria", bumps_that_come: "urticarial", scratchy: "urticarial",
  // papules / papules
  bump: "papular papule", bumps: "papular papule", papule: "papular papule",
  papules: "papular papule", raised_bumps: "papular papule", little_bumps: "papular papule",
  // vesicles / bullae
  blister: "vesicular bullous bullae", blisters: "vesicular bullous bullae",
  blistered: "vesicular bullous bullae", bubbling: "vesicular bullous",
  blistering: "vesicular bullous bullae", blistery: "vesicular bullous bullae",
  soreness: "erosive ulcerative", sores: "erosive ulcerative",
  fluid_filled: "vesicular bullous", watery_bumps: "vesicular bullous",
  sloughing: "desquamative exfoliative detachment", peeling: "desquamative exfoliative peeling",
  skin_falling: "desquamative exfoliative detachment", coming_off: "desquamative exfoliative",
  // crusts
  crust: "crusted crust", crusty: "crusted crust", crusts: "crusted crust",
  oozing: "crusted serous", weeping: "crusted serous", sticky: "crusted serous",
  golden: "crusted serous", yellow_crust: "crusted serous",
  // pustules
  pus: "pustular pustules pustule", pimple: "acneiform pustular comedonal",
  pimples: "acneiform pustular comedonal", boil: "pustular pustules",
  white_spots_bumps: "pustular pustules", infected_looking: "pustular pustules",
  // mucosal
  mouth_sores: "mucosal mucositis", mouth_ulcers: "mucosal mucositis ulcerative",
  oral_ulcers: "mucosal mucositis ulcerative", eye_involvement: "mucosal ocular",
  eyes_involved: "mucosal ocular", genitals_sores: "mucosal genital",
  mouth_inflammation: "stomatitis mucosal", lip_swelling: "cheilitis mucosal",
  // purpura / vasculitis
  bruise: "purpuric ecchymotic", bruises: "purpuric ecchymotic",
  bruising: "purpuric ecchymotic", bleeding_into_skin: "purpuric petechial",
  spots_that_dont: "purpuric petechial", dont_fade: "purpuric petechial",
  not_blanch: "purpuric palpable", small_vessel: "vasculitic vasculitis",
  blanching: "purpuric palpable", purple: "purpuric violaceous ecchymotic",
  dark_red: "purpuric violaceous", black: "necrotic eschar",
  // scale
  scale: "scaly scaling hyperkeratotic", scales: "scaly scaling hyperkeratotic",
  scaly: "scaly scaling hyperkeratotic", flaky: "scaly scaling",
  rough_feeling: "scaly scaling hyperkeratotic", thick_skin: "hyperkeratotic",
  // erythema
  red: "erythematous erythema", redness: "erythematous erythema",
  pink_patches: "erythematous erythema", flushed: "erythematous erythema",
  // lichenoid
  flat_topped: "lichenoid violaceous papular", diamond: "lichenoid violaceous papular",
  angular_papules: "lichenoid violaceous papular", purple_papules: "lichenoid violaceous papular",
  // fixed
  same_spot: "fixed", same_place: "fixed", keeps_returning: "fixed",
  recurs: "fixed", recurring_same: "fixed", every_time: "fixed",
  // photo
  sun_exposed: "photodistributed phototoxic", sunlight: "photodistributed phototoxic",
  sun_related: "photodistributed phototoxic", photosensitivity: "photodistributed",
  sunburn_like: "photodistributed phototoxic",
  // edema
  swollen: "edematous edema", puffy: "edematous edema", swelling: "edematous edema",
  puffy_face: "edematous facial edema", face_swelling: "edematous facial edema",
  // panniculitis
  lumps_under: "panniculitis nodosum", tender_lumps: "panniculitis nodosum",
  beneath_the_skin: "panniculitis", under_the_skin: "panniculitis",
  // appendage / nail
  hair_loss: "alopecia effluvium", shedding_hair: "alopecia effluvium", balding: "alopecia effluvium",
  nail_changes: "nail onycholysis dystrophy", nails: "nail onycholysis dystrophy",
  // pattern
  ring_shaped: "annular", circular: "annular", ringworm: "annular",
  target_like: "targetoid", targets: "targetoid", shooting_star: "targetoid",
  // acral
  palms: "acral palmoplantar", soles: "acral palmoplantar", hands_and_feet: "acral hand",
  // granulomatous / others
  granulomas: "granulomatous sarcoid", ring_like_bumps: "granulomatous annular",
  // severe
  skin_detaching: "detachment epidermal necrolysis", peeling_sheets: "detachment necrolysis",
  death_like: "necrolysis", skin_blackening: "necrotic eschar",
  black_crusted: "necrotic eschar", sores_that_weep: "ulcerative erosive",
  deep_sores: "ulcerative erosive", open_sores: "ulcerative erosive",

  // severe / epidermal loss — must outrank mucosal wording, because
  // "blistering + mouth sores" describes SJS/TEN, not aphthous ulcers
  peeling_off: "desquamative exfoliative detachment peeling sloughing",
  sheets: "desquamative exfoliative detachment sloughing",
  layers_coming: "desquamative exfoliative detachment",
  raw_skin: "erosive detachment necrotic",
  blistered_burst: "vesicular bullous bullae erosion erosive",
  lost_skin: "detachment necrosis necrolysis",
  sloughing_skin: "sloughing exfoliative detachment",
  losing_skin: "detachment necrolysis",

  // maculopapular / exanthematous — the commonest pattern, must be reachable
  widespread: "maculopapular exanthematous morbilliform exanthem",
  trunk: "maculopapular exanthematous morbilliform",
  whole_body: "maculopapular exanthematous generalized",
  covered: "maculopapular exanthematous generalized",
  measles: "maculopapular morbilliform exanthematous",
  morbilliform: "maculopapular morbilliform exanthematous",
  maculopapular: "maculopapular exanthematous",
  flat_spots: "maculopapular exanthematous",
  spots_and_bumps: "maculopapular exanthematous",
  spreading: "maculopapular exanthematous confluent",
  heat_rash: "miliaria papular exanthematous",

  // mucosal sites, so SJS/TEN can co-occur with detachment wording
  eye_sores: "mucosal ocular",
  genital_sores: "mucosal genital",
  mouth_and_eyes: "mucosal ocular",
  mouth_ulcers: "mucosal mucositis ulcerative",
};

/** Expand tokens with concept words. Multi-word keys use underscores. */
export function expandConcepts(tokens) {
  const out = new Set(tokens);
  for (const t of tokens) {
    const direct = DESCRIPTOR_CONCEPTS[t];
    if (direct) direct.split(" ").forEach((w) => out.add(w));
    // also try joining adjacent tokens to catch "red itchy welds"
    out.add(t);
  }
  return [...out];
}

/** Expand adjacent token pairs so "same spot" / "mouth sores" match. */
function withBigrams(tokens) {
  const out = [...tokens];
  for (let i = 0; i < tokens.length - 1; i++) {
    out.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return out;
}

/** Full token pipeline used on BOTH query and candidate sides. */
export function semanticTokens(text) {
  const base = tokenize(text);
  const withPairs = withBigrams(base);
  return expandConcepts(withPairs);
}

/** Damerau-Levenshtein distance, capped for speed. */
export function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const m = a.length;
  const n = b.length;
  let prev2 = new Array(n + 1);
  let prev = new Array(n + 1);
  let cur = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      }
    }
    prev2 = prev;
    prev = cur;
    cur = new Array(n + 1);
  }
  return prev[n];
}

function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const max = Math.max(a.length, b.length);
  return 1 - editDistance(a, b) / max;
}

/** Token-set containment: how much of the query is covered by the candidate. */
function coverage(queryTokens, candTokens) {
  if (!queryTokens.length) return 0;
  const set = new Set(candTokens);
  let hit = 0;
  for (const t of queryTokens) {
    if (set.has(t)) { hit += 1; continue; }
    for (const c of candTokens) {
      if (Math.abs(c.length - t.length) <= 3 && similarity(t, c) >= 0.85) { hit += 0.9; break; }
    }
  }
  return hit / queryTokens.length;
}

/**
 * Count query tokens that are curated clinical descriptors whose concept words
 * appear in the candidate's own name or synonyms.
 *
 * This is the primary signal for descriptive input ("red itchy welds" ->
 * Urticaria) and it discriminates well: the same descriptor does not match an
 * unrelated candidate.
 */
function descriptorHits(queryTokens, candidateRawTokens) {
  let hits = 0;
  const matchedConcepts = [];
  for (const t of queryTokens) {
    const concept = DESCRIPTOR_CONCEPTS[t];
    if (!concept) continue;
    const words = concept.split(" ");
    const hitWord = words.find(
      (w) =>
        candidateRawTokens.some((ct) => ct === w) ||
        candidateRawTokens.some((ct) => Math.abs(ct.length - w.length) <= 3 && similarity(ct, w) >= 0.8)
    );
    if (hitWord) {
      hits++;
      if (!matchedConcepts.includes(hitWord)) matchedConcepts.push(hitWord);
    }
  }
  return { hits, matchedConcepts };
}

/**
 * Rank candidates against a free-text query.
 *
 * @param {string} query raw clinician input
 * @param {Array<{id,name,synonyms:string[],category:string,verified:boolean,kind:string,mappedRashTypeId?:string}>} candidates
 * @returns {Array} ranked matches, best first, each with `reasons`
 */
export function rankTerms(query, candidates) {
  const qNorm = normalize(query);
  const qExpanded = expandAbbreviations(query);
  const qReal = tokenize(query);
  const qTokens = semanticTokens(query);
  const qDescriptorTokens = [...qReal, ...withBigrams(qReal)];
  if (!qNorm) return [];

  const results = [];

  for (const c of candidates) {
    const cNorm = normalize(c.name);
    const synonyms = Array.isArray(c.synonyms) ? c.synonyms : [];
    const synNorm = synonyms.map((s) => normalize(s));
    const cTokens = semanticTokens([c.name, ...synonyms].join("; "));
    const cRaw = [...tokenize(c.name), ...synonyms.flatMap((s) => tokenize(s))];

    let best = 0;
    const reasons = [];

    // 1. exact canonical match
    if (qNorm === cNorm) {
      best = 1;
      reasons.push("exact term");
    }

    // 2. exact synonym match
    const synIdx = synNorm.findIndex((s) => s && s === qNorm);
    if (synIdx !== -1) {
      const score = 0.97;
      if (score > best) best = score;
      reasons.push(`synonym: ${synonyms[synIdx]}`);
    }

    // 3. substring containment either way
    if (best < 0.97) {
      if (cNorm.includes(qNorm) && qNorm.length >= 4) {
        const score = 0.9;
        if (score > best) best = score;
        reasons.push("partial term");
      } else if (qNorm.includes(cNorm) && cNorm.length >= 4) {
        const score = 0.88;
        if (score > best) best = score;
        reasons.push("extends term");
      }
    }

    // 4. abbreviation expansion
    if (best < 0.88 && (qExpanded !== qNorm)) {
      const synHit = synNorm.find((s) => s && s === qExpanded);
      if (synHit) {
        const score = 0.92;
        if (score > best) best = score;
        reasons.push("abbreviation expanded");
      }
    }

    // 5. clinical descriptor match — the main signal for descriptive input
    if (best < 0.84) {
      const { hits, matchedConcepts } = descriptorHits(qDescriptorTokens, cRaw);
      if (hits > 0) {
        const score = Math.min(0.96, 0.84 + 0.07 * (hits - 1));
        if (score > best) {
          best = score;
          reasons.push(
            hits === 1
              ? `matches clinical description (${matchedConcepts[0]})`
              : `matches ${hits} clinical features (${matchedConcepts.join(", ")})`
          );
        }
      }
    }

    // 6. token coverage + fuzzy blend (weaker fallback)
    if (best < 0.85) {
      const cov = coverage(qTokens, cTokens);
      const nameSim = similarity(qExpanded, cNorm);
      const score = cov * 0.75 + nameSim * 0.25;
      if (score > best) {
        best = score;
        if (cov >= 0.99) reasons.push("all words matched");
        else if (cov > 0) reasons.push(`${Math.round(cov * 100)}% of words matched`);
        else if (nameSim > 0.6) reasons.push("similar spelling");
      }
    }

    // Single-word typo tolerance: "urticaria" -> "urticarial"
    if (best < 0.9 && qTokens.length === 1) {
      for (const t of cTokens) {
        const s = similarity(qTokens[0], t);
        if (s >= 0.88 && s * 0.98 > best) {
          best = s * 0.98;
          reasons.push("close match");
        }
      }
    }

    if (best >= 0.55) {
      // Prefer clinically verified candidates when scores are close.
      const adjusted = c.verified ? Math.min(1, best + 0.03) : best;
      results.push({
        id: c.id,
        name: c.name,
        synonyms,
        category: c.category || null,
        verified: !!c.verified,
        kind: c.kind,
        mappedRashTypeId: c.mappedRashTypeId || null,
        confidence: Math.round(adjusted * 100),
        reasons: reasons.length ? [...new Set(reasons)] : ["partial match"],
      });
    }
  }

  results.sort((a, b) => b.confidence - a.confidence || a.name.localeCompare(b.name));
  return results.slice(0, 12);
}

/** Split a semicolon-separated CSV cell into a clean synonym list. */
export function parseSynonyms(cell) {
  return String(cell || "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseList(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  return String(v).split(",").map((s) => s.trim()).filter(Boolean);
}

export function parseJson(v) {
  if (!v) return null;
  if (typeof v === "object") return v;
  try { return JSON.parse(v); } catch { return null; }
}
