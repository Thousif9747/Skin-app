import { Router } from "express";
import { assess } from "../utils/scoringEngine.js";
import { buildClassPriors, inferAssociation } from "../utils/classPriors.js";
import { checkInteractions } from "../utils/interactions.js";

const LEVELS = ["Certain", "Probable", "Possible", "Unlikely", "Unrelated"];

/**
 * Multi-drug / multi-morphology assessment.
 *
 * Evaluates every (drug x morphology) pair with the SAME scoring engine used for
 * a single pair, so no pair is scored differently from the single-drug case.
 *
 * Combined attribution:
 *   The question a combined score must answer is "is a drug reaction the likely
 *   explanation overall?", which is NOT simply the best single pair. When several
 *   selected drugs are all documented causes of the same morphology, the
 *   probability that SOME drug is responsible rises, while confidence in any one
 *   particular drug falls. That asymmetry is what the combined figure encodes.
 */
export function router(prisma) {
  const r = Router();

  r.post("/", async (req, res) => {
    try {
      const {
        drugIds = [], rashTypeIds = [], systemicSymptoms = [],
        duration, drugStartDate, rashOnsetDate,
        enteredMorphologies = {},
      } = req.body;

      if (!Array.isArray(drugIds) || !drugIds.length) return res.status(400).json({ error: "Select at least one drug" });
      if (!Array.isArray(rashTypeIds) || !rashTypeIds.length) return res.status(400).json({ error: "Select at least one rash morphology" });
      if (!drugStartDate || !rashOnsetDate) return res.status(400).json({ error: "Both dates are required" });

      const drugStart = new Date(drugStartDate);
      const rashOnset = new Date(rashOnsetDate);
      if (Number.isNaN(drugStart.getTime()) || Number.isNaN(rashOnset.getTime())) return res.status(400).json({ error: "Invalid date format" });
      if (rashOnset < drugStart) return res.status(400).json({ error: "Rash onset cannot be before the drug start date" });

      const drugs = await prisma.drug.findMany({ where: { id: { in: drugIds } } });
      const rashTypes = await prisma.rashType.findMany({ where: { id: { in: rashTypeIds } } });

      // every association for the selected combinations, in one query
      const associations = await prisma.drugRashAssociation.findMany({
        where: { drugId: { in: drugIds }, rashTypeId: { in: rashTypeIds } },
        include: { drug: true, rashType: true },
      });
      const byKey = new Map(associations.map((a) => [`${a.drugId}|${a.rashTypeId}`, a]));
      // One shared set of class priors for all undocumented pairs.
      const priors = await buildClassPriors(prisma);

      const latencyDays = Math.round((rashOnset - drugStart) / (1000 * 60 * 60 * 24));
      const durationDays = Number.parseInt(duration, 10);

      // ---- evaluate every pair ----
      const pairs = [];
      for (const d of drugs) {
        for (const rt of rashTypes) {
          const association = byKey.get(`${d.id}|${rt.id}`) || null;
          const inference = association ? null : inferAssociation(priors, d, rt);
          const r = assess({ association, inference, drugStartDate: drugStart, rashOnsetDate: rashOnset, systemicSymptoms });
          pairs.push({
            drugId: d.id,
            drugName: d.genericName,
            rashTypeId: rt.id,
            rashTypeName: rt.name,
            isDocumented: r.isDocumented,
            isInferred: r.isInferred,
            evidenceBasis: r.evidenceBasis,
            probabilityLabel: r.probabilityLabel,
            probabilityScore: r.probabilityScore,
            level: r.level,
            baseScore: r.details?.baseProbabilityScore ?? null,
            onsetWindow: r.details?.typicalOnsetWindow ?? null,
            chronologyNote: r.chronologyNote,
            systemicNote: r.systemicNote,
            furtherInvestigation: r.furtherInvestigation,
            references: r.references,
            freeText: enteredMorphologies?.[rt.id] || null,
          });
        }
      }

      // level 0 = Certain = BEST. Documented pairs outrank undocumented ones
      // (which carry level -1), so sort documented-first then level ascending.
      pairs.sort((a, b) => {
        const ad = a.isDocumented ? 0 : 1;
        const bd = b.isDocumented ? 0 : 1;
        if (ad !== bd) return ad - bd;
        if (a.level !== b.level) return a.level - b.level;
        return (b.probabilityScore || 0) - (a.probabilityScore || 0);
      });

      const documented = pairs.filter((p) => p.isDocumented);
      // Any scored pair (documented or class-based estimate) can lead when no
      // documented pair exists for the selected morphologies.
      const scored = pairs.filter((p) => p.level >= 0);
      const top = scored[0] || null;

      // ---- attribution: which drugs compete for this morphology ----
      const attribution = {};
      for (const p of scored) {
        if (!attribution[p.rashTypeId]) attribution[p.rashTypeId] = [];
        attribution[p.rashTypeId].push(p);
      }
      const ambiguous = Object.entries(attribution)
        .filter(([, list]) => {
          const best = list[0].level;
          return list.filter((x) => x.level === best).length > 1;
        })
        .map(([id, list]) => ({
          rashTypeId: id,
          rashTypeName: list[0].rashTypeName,
          tiedDrugs: list.filter((x) => x.level === list[0].level).map((x) => x.drugName),
        }));

      // ---- combined attribution probability ----
      let combined = {
        label: "Unknown / Not established",
        basis: "No scored association between any selected drug and morphology",
        driver: null,
        upliftApplied: false,
      };

      if (top) {
        const competitors = attribution[top.rashTypeId] || [];
        // how many selected drugs are documented causes of the leading morphology?
        const nDoc = competitors.filter((c) => c.isDocumented).length;
        let level = top.level;

        // More plausible culprits => more likely a drug is responsible, but less
        // confident about which. Escalate at most one level.
        if (nDoc >= 2 && level > 1) {
          level = level - 1;
          combined.upliftApplied = true;
        }

        combined = {
          label: LEVELS[level],
          basis: `Best single pair: ${top.drugName} + ${top.rashTypeName} (${top.probabilityLabel}${top.isInferred ? ", class-based estimate" : ""})`,
          driver: { drugId: top.drugId, drugName: top.drugName, rashTypeId: top.rashTypeId, rashTypeName: top.rashTypeName },
          competitors: competitors.filter((c) => c.isDocumented).map((c) => c.drugName),
          upliftApplied: combined.upliftApplied,
          upliftReason:
            nDoc >= 2
              ? `${nDoc} of the selected drugs are documented causes of ${top.rashTypeName}, so a drug cause is more likely — but the culprit is harder to pin down.`
              : null,
        };
      }

      // ---- drug-drug interactions (skin scoped) ----
      let interactions = { pairs: [], sources: null, available: false };
      try {
        interactions = await checkInteractions(drugs.map((d) => ({ ...d, brandNames: (d.brandNames || "").split(",").filter(Boolean) })), prisma);
      } catch {
        interactions = {
          pairs: [], available: false, coverage: 0,
          unavailableReason: "The interaction check failed unexpectedly. This is NOT a finding of no interactions.",
          sources: null,
        };
      }

      const result = {
        latencyDays,
        durationDays: Number.isFinite(durationDays) ? durationDays : 0,
        drugs: drugs.map((d) => ({ id: d.id, name: d.genericName, class: d.drugClass })),
        morphologies: rashTypes.map((t) => ({ id: t.id, name: t.name })),
        pairs,
        documentedPairs: documented.length,
        inferredPairs: pairs.filter((p) => p.isInferred).length,
        totalPairs: pairs.length,
        ambiguous,
        combined,
        interactions: interactions.pairs,
        interactionAvailable: interactions.available,
        interactionCoverage: interactions.coverage,
        interactionUnavailableReason: interactions.unavailableReason,
        interactionSources: interactions.sources,
      };

      // ---- persist ----
      const caseRecord = await prisma.case.create({
        data: {
          drugId: drugs[0]?.id || null,
          rashTypeId: rashTypes[0]?.id || null,
          drugIds: drugs.map((d) => d.id).join(","),
          rashTypeIds: rashTypes.map((t) => t.id).join(","),
          systemicSymptoms: Array.isArray(systemicSymptoms) ? systemicSymptoms.join(",") : (systemicSymptoms || ""),
          durationDays: Number.isFinite(durationDays) ? durationDays : 0,
          drugStartDate: drugStart,
          rashOnsetDate: rashOnset,
          latencyDays,
          computedResult: JSON.stringify(result),
        },
      });

      res.json({ ...result, caseId: caseRecord.id });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}