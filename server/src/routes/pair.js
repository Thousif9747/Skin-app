import { Router } from "express";
import { assess } from "../utils/scoringEngine.js";
import { buildClassPriors, inferAssociation } from "../utils/classPriors.js";
import { checkInteractions } from "../utils/interactions.js";

export function router(prisma) {
  const r = Router();

  r.post("/", async (req, res) => {
    try {
      const { drugA: drugAId, drugB: drugBId, rashTypeId, systemicSymptoms, duration, drugStartDate, rashOnsetDate } = req.body;

      if (!drugAId || !drugBId || !rashTypeId) {
        return res.status(400).json({ error: "drugA, drugB and rashTypeId are required" });
      }

      const [drugA, drugB, rashType] = await Promise.all([
        prisma.drug.findUnique({ where: { id: drugAId } }),
        prisma.drug.findUnique({ where: { id: drugBId } }),
        prisma.rashType.findUnique({ where: { id: rashTypeId } }),
      ]);

      if (!drugA || !drugB || !rashType) {
        return res.status(404).json({ error: "Drug(s) or rash type not found" });
      }

      const drugStart = new Date(req.body.drugStartDate);
      const rashOnset = new Date(req.body.rashOnsetDate);
      if (Number.isNaN(drugStart.getTime()) || Number.isNaN(rashOnset.getTime())) {
        return res.status(400).json({ error: "Invalid date format" });
      }
      if (rashOnset < drugStart) {
        return res.status(400).json({ error: "Rash onset cannot be before drug start date" });
      }

      const latencyDays = Math.round((rashOnset - drugStart) / (1000 * 60 * 60 * 24));

      // Find the association for this specific pair
      const association = await prisma.drugRashAssociation.findFirst({
        where: {
          OR: [
            { drugId: drugA.id, rashTypeId: rashType.id },
            { drugId: drugB.id, rashTypeId: rashType.id },
          ],
        },
        include: { drug: true, rashType: true },
      });

      const inference = association
        ? null
        : inferAssociation(await buildClassPriors(prisma), drugA, rashType);
      const result = assess({ association, inference, drugStartDate: drugStart, rashOnsetDate: rashOnset, systemicSymptoms: req.body.systemicSymptoms || [] });

      // Check interaction
      const interactionResult = await checkInteractions([
        { id: drugA.id, name: drugA.genericName, brandNames: drugA.brandNames.split(",").filter(Boolean) },
        { id: drugB.id, name: drugB.genericName, brandNames: drugB.brandNames.split(",").filter(Boolean) },
      ]);
      const firstPair = interactionResult.pairs?.[0];

      res.json({
        drugA: { id: drugA.id, name: drugA.genericName, brandNames: drugA.brandNames.split(",").filter(Boolean), class: drugA.drugClass },
        drugB: { id: drugB.id, name: drugB.genericName, brandNames: drugB.brandNames.split(",").filter(Boolean), class: drugB.drugClass },
        rashType: { id: rashType.id, name: rashType.name },
        probability: {
          isDocumented: !!association,
          isInferred: !!result.isInferred,
          evidenceBasis: result.evidenceBasis,
          estimatedFor: inference ? drugA.genericName : null,
          label: result.probabilityLabel,
          score: result.probabilityScore,
          baseScore: result.details?.baseProbabilityScore,
          latencyDays,
          onsetWindow: result.details?.typicalOnsetWindow ?? (result.details ? null : undefined),
          isChronologyMatch: result.isChronologyMatch,
          isSystemicMatch: result.isSystemicMatch,
        },
        chronology: result.chronologyNote,
        systemic: result.systemicNote,
        interaction: firstPair ? {
          present: true,
          drugA: drugA.genericName,
          drugB: drugB.genericName,
          severityLabel: firstPair.severityLabel,
          severityBasis: firstPair.severityBasis,
          matchedAs: firstPair.namedAs,
          matchedVia: firstPair.matchedVia,
          skinRelevant: firstPair.skinRelevant,
          skinTerms: firstPair.skinTerms,
          noteSentences: firstPair.noteSentences,
          interactionSources: "openFDA",
        } : { present: false },
        interactionAvailable: interactionResult.available,
        interactionCoverage: interactionResult.coverage,
        interactionUnavailableReason: interactionResult.unavailableReason,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
