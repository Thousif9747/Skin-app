/**
 * Class-based priors for drug/rash pairs that have no documented association.
 *
 * The knowledge base only contains a finite set of documented pairs. This
 * utility derives a transparent estimate from the records that DO exist:
 * drugs in the same class are assumed to share a similar rash risk profile.
 * Everything produced here is explicitly marked as an estimate — it is never
 * presented as a documented association or as clinically validated evidence.
 */

const LEVELS = ["Certain", "Probable", "Possible", "Unlikely", "Unrelated"];

const norm = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const classKey = (drugClass) => norm(drugClass) || "unclassified";

function summarise(rows) {
  const counts = new Map();
  for (const row of rows) {
    const label = LEVELS.includes(row.documentedProbabilityLabel) ? row.documentedProbabilityLabel : "Possible";
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  // Most common label; ties resolve to the more severe level.
  const label = [...counts.entries()].sort((a, b) => b[1] - a[1] || LEVELS.indexOf(a[0]) - LEVELS.indexOf(b[0]))[0][0];
  const scores = rows.map((r) => Number(r.baseProbabilityScore) || 0);
  const features = new Set();
  for (const row of rows) {
    const list = Array.isArray(row.systemicFeaturesExpected)
      ? row.systemicFeaturesExpected
      : String(row.systemicFeaturesExpected || "").split(",");
    for (const feature of list) {
      const value = String(feature).trim();
      if (value) features.add(value);
    }
  }
  return {
    label,
    score: Math.round((scores.reduce((sum, n) => sum + n, 0) / scores.length) * 100) / 100,
    min: Math.min(...rows.map((r) => Number(r.typicalOnsetMinDays) || 1)),
    max: Math.max(...rows.map((r) => Number(r.typicalOnsetMaxDays) || 28)),
    expected: [...features],
    count: rows.length,
  };
}

/** Build class -> rash and class -> any prior summaries from the full knowledge base. */
export async function buildClassPriors(prisma) {
  const rows = await prisma.drugRashAssociation.findMany({ include: { drug: true } });
  const byClassRash = new Map();
  const byClass = new Map();

  for (const row of rows) {
    const cls = classKey(row.drug?.drugClass);
    const pairKey = `${cls}|${row.rashTypeId}`;
    if (!byClassRash.has(pairKey)) byClassRash.set(pairKey, []);
    byClassRash.get(pairKey).push(row);
    if (!byClass.has(cls)) byClass.set(cls, []);
    byClass.get(cls).push(row);
  }

  const pairSummaries = new Map([...byClassRash].map(([key, list]) => [key, summarise(list)]));
  const classSummaries = new Map([...byClass].map(([key, list]) => [key, summarise(list)]));
  const overall = rows.length
    ? summarise(rows)
    : { label: "Possible", score: 4, min: 1, max: 28, expected: [], count: 0 };

  return { byClassRash: pairSummaries, byClass: classSummaries, overall };
}

/**
 * Return a synthetic association to score an undocumented drug/rash pair.
 * Returns null only when the drug or rash type is missing entirely.
 */
export function inferAssociation(priors, drug, rashType) {
  if (!drug || !rashType) return null;

  const cls = classKey(drug.drugClass);
  const matchedPair = priors.byClassRash.get(`${cls}|${rashType.id}`);
  const matchedClass = priors.byClass.get(cls);
  const prior = matchedPair || matchedClass || priors.overall;
  const basis = matchedPair
    ? `Estimated from ${prior.count} documented ${drug.drugClass || "drug class"} record(s) for ${rashType.name}.`
    : matchedClass
      ? `Estimated from ${prior.count} documented ${drug.drugClass || "drug class"} record(s) for other rash patterns.`
      : "Broad reference estimate — this class has no documented record in the knowledge base.";

  return {
    id: `inferred-${drug.id}-${rashType.id}`,
    drugId: drug.id,
    rashTypeId: rashType.id,
    typicalOnsetMinDays: prior.min,
    typicalOnsetMaxDays: prior.max,
    systemicFeaturesExpected: prior.expected.join(","),
    documentedProbabilityLabel: prior.label,
    baseProbabilityScore: prior.score,
    rashDetails: null,
    furtherInvestigation: null,
    references: null,
    drug,
    rashType,
    basis,
    sampleSize: prior.count,
    scope: matchedPair ? "class-and-rash" : matchedClass ? "class" : "global",
    inference: {
      basis,
      sampleSize: prior.count,
      drugClass: drug.drugClass,
      scope: matchedPair ? "class-and-rash" : matchedClass ? "class" : "global",
    },
  };
}
