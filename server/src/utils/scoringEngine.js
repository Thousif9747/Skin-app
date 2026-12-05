const PROBABILITY_LEVELS = ["Certain", "Probable", "Possible", "Unlikely", "Unrelated"];

import { equivalentsFor } from "./clinicalFeatures.js";

/**
 * Match an expected feature against what was entered.
 *
 * An expected feature counts as present when any of its equivalents is present,
 * so a record written with legacy wording ("facial edema") still matches the
 * current vocabulary ("edema"). Returns the matched entered value, or null.
 */
function matchFeature(expected, enteredSet) {
  for (const eq of equivalentsFor(expected)) {
    if (enteredSet.has(eq)) return eq;
  }
  // fall back to substring containment for free-text entries
  for (const eq of equivalentsFor(expected)) {
    for (const entered of enteredSet) {
      if (entered.includes(eq) || eq.includes(entered)) return entered;
    }
  }
  return null;
}

function parseList(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  return String(val).split(",").map((s) => s.trim()).filter(Boolean);
}

function parseJson(val) {
  if (!val) return null;
  if (typeof val === "object") return val;
  try { return JSON.parse(val); } catch { return null; }
}

export function assess(params) {
  const { association, inference, drugStartDate, rashOnsetDate, systemicSymptoms } = params;
  // An inferred (class-based) record is scored with exactly the same rules as a
  // documented one; it is marked as an estimate in the returned metadata.
  const record = association || inference;

  if (!record) {
    return {
      isDocumented: false,
      isInferred: false,
      probabilityLabel: "Unknown / Not established",
      probabilityScore: 0,
      level: -1,
      details: null,
      furtherInvestigation: null,
      references: null,
      chronologyNote: null,
      systemicNote: null,
      latencyDays: null,
      isChronologyMatch: null,
      isSystemicMatch: null,
    };
  }

  const latencyDays = Math.round((rashOnsetDate - drugStartDate) / (1000 * 60 * 60 * 24));
  const expectedFeatures = parseList(record.systemicFeaturesExpected);
  const enteredFeatures = Array.isArray(systemicSymptoms) ? systemicSymptoms : parseList(systemicSymptoms);
  const enteredSet = new Set(enteredFeatures.map((f) => String(f).trim().toLowerCase()));

  // Alias-aware overlap: which EXPECTED features were actually satisfied.
  const overlappingFeatures = [];
  const unsatisfiedFeatures = [];
  for (const exp of expectedFeatures) {
    const hit = matchFeature(exp, enteredSet);
    if (hit) overlappingFeatures.push(hit);
    else unsatisfiedFeatures.push(exp);
  }
  const isSystemicMatch = overlappingFeatures.length > 0;
  const { typicalOnsetMinDays, typicalOnsetMaxDays, documentedProbabilityLabel, baseProbabilityScore, rashDetails, furtherInvestigation, references, drug, rashType } = record;

  const isChronologyMatch = latencyDays >= typicalOnsetMinDays && latencyDays <= typicalOnsetMaxDays;
  let level = PROBABILITY_LEVELS.indexOf(documentedProbabilityLabel);
  if (level === -1) level = 2;

  let chronologyNote = "";
  let systemicNote = "";

  const expectedSummary = expectedFeatures.join(", ") || "none recorded";

  if (!isChronologyMatch) {
    level = Math.min(PROBABILITY_LEVELS.length - 1, level + 1);
    chronologyNote = `Latency of ${latencyDays} days is outside the typical onset window (${typicalOnsetMinDays}–${typicalOnsetMaxDays} days). Probability downgraded.`;
  } else {
    chronologyNote = `Latency of ${latencyDays} days falls within the typical onset window (${typicalOnsetMinDays}–${typicalOnsetMaxDays} days).`;
  }

  if (!isSystemicMatch && expectedFeatures.length > 0) {
    level = Math.min(PROBABILITY_LEVELS.length - 1, level + 1);
    systemicNote = `None of the expected features were present. Expected for this reaction: ${expectedSummary}. Flagged as an atypical presentation.`;
  } else if (isSystemicMatch && unsatisfiedFeatures.length === 0) {
    level = Math.max(0, level - 1);
    systemicNote = `All expected features were present (${overlappingFeatures.join(", ")}), which supports the association.`;
  } else if (isSystemicMatch) {
    systemicNote = `Partially matched (${overlappingFeatures.join(", ")}). Still expected but not reported: ${unsatisfiedFeatures.join(", ")}.`;
  } else {
    systemicNote = "No systemic features were entered, and this record does not define any expected features.";
  }

  const probabilityLabel = PROBABILITY_LEVELS[level];
  const scoreMultiplier = (PROBABILITY_LEVELS.length - 1 - level) / (PROBABILITY_LEVELS.length - 1);
  const probabilityScore = Math.round(baseProbabilityScore * scoreMultiplier * 100) / 100;

  return {
    isDocumented: Boolean(association),
    isInferred: Boolean(!association && inference),
    evidenceBasis: inference?.basis || null,
    inferenceScope: inference?.scope || null,
    inferenceSampleSize: inference?.sampleSize ?? null,
    probabilityLabel,
    probabilityScore,
    level,
    details: {
      drugName: drug.genericName,
      drugClass: drug.drugClass,
      rashTypeName: rashType.name,
      rashDefinition: rashType.definition,
      typicalDistribution: rashType.typicalDistribution,
      typicalOnsetWindow: `${typicalOnsetMinDays}–${typicalOnsetMaxDays} days`,
      rashDetails,
      systemicFeaturesExpected: expectedFeatures,
      baseProbabilityScore,
      documentedProbabilityLabel,
      isInferred: Boolean(!association && inference),
      evidenceBasis: inference?.basis || null,
    },
    furtherInvestigation,
    references: parseJson(references),
    chronologyNote,
    systemicNote,
    latencyDays,
    isChronologyMatch,
    isSystemicMatch,
    expectedFeatures,
    matchedFeatures: overlappingFeatures,
    unsatisfiedFeatures,
  };
}

export { PROBABILITY_LEVELS };
