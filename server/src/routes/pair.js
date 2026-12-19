import { Router } from "express";
import { assess } from "../utils/scoringEngine.js";
import { buildClassPriors, inferAssociation } from "../utils/classPriors.js";
import { checkInteractions } from "../utils/interactions.js";

export function router(prisma) {
  const r = Router();

  r.post("/", async (req, res) => {
    try {
      const { drugA: drugAId, drugB: drugBId, rashTypeId, systemicSymptoms, drugStartDate, rashOnsetDate } = req.body;

      if (typeof drugAId !== "string" || typeof drugBId !== "string" || !drugAId || !drugBId || drugAId === drugBId) {
        return res.status(400).json({ error: "Select two different medications." });
      }

      const [drugA, drugB, rashType] = await Promise.all([
        prisma.drug.findUnique({ where: { id: drugAId } }),
        prisma.drug.findUnique({ where: { id: drugBId } }),
        rashTypeId ? prisma.rashType.findUnique({ where: { id: rashTypeId } }) : null,
      ]);

      if (!drugA || !drugB || (rashTypeId && !rashType)) {
        return res.status(404).json({ error: "Drug(s) or rash type not found" });
      }

      const drugStart = new Date(drugStartDate);
      const rashOnset = new Date(rashOnsetDate);
      if (rashType && (!drugStartDate || !rashOnsetDate || Number.isNaN(drugStart.getTime()) || Number.isNaN(rashOnset.getTime()))) {
        return res.status(400).json({ error: "Invalid date format" });
      }
      if (rashType && rashOnset < drugStart) {
        return res.status(400).json({ error: "Rash onset cannot be before drug start date" });
      }

      const latencyDays = Math.round((rashOnset - drugStart) / (1000 * 60 * 60 * 24));

      // Find the association for this specific pair
      const association = rashType && await prisma.drugRashAssociation.findFirst({
        where: {
          OR: [
            { drugId: drugA.id, rashTypeId: rashType.id },
            { drugId: drugB.id, rashTypeId: rashType.id },
          ],
        },
        include: { drug: true, rashType: true },
        orderBy: { drugId: "asc" },
      });

      const inference = association || !rashType
        ? null
        : inferAssociation(await buildClassPriors(prisma), drugA, rashType);
      const result = rashType && assess({ association, inference, drugStartDate: drugStart, rashOnsetDate: rashOnset, systemicSymptoms: systemicSymptoms || [] });

      // Check interaction
      const interactionResult = await checkInteractions([
        { id: drugA.id, name: drugA.genericName, brandNames: drugA.brandNames.split(",").filter(Boolean) },
        { id: drugB.id, name: drugB.genericName, brandNames: drugB.brandNames.split(",").filter(Boolean) },
      ], prisma);
      const firstPair = interactionResult.pairs?.[0];

      res.json({
        drugA: { id: drugA.id, name: drugA.genericName, brandNames: drugA.brandNames.split(",").filter(Boolean), class: drugA.drugClass },
        drugB: { id: drugB.id, name: drugB.genericName, brandNames: drugB.brandNames.split(",").filter(Boolean), class: drugB.drugClass },
        rashType: rashType && { id: rashType.id, name: rashType.name },
        probability: result && {
          isDocumented: !!association,
          isInferred: !!result.isInferred,
          evidenceBasis: result.evidenceBasis,
          estimatedFor: association?.drug.genericName ?? (inference ? drugA.genericName : null),
          label: result.probabilityLabel,
          score: result.probabilityScore,
          baseScore: result.details?.baseProbabilityScore,
          latencyDays,
          onsetWindow: result.details?.typicalOnsetWindow ?? (result.details ? null : undefined),
          isChronologyMatch: result.isChronologyMatch,
          isSystemicMatch: result.isSystemicMatch,
        },
        chronology: result?.chronologyNote,
        systemic: result?.systemicNote,
        interaction: firstPair ? {
          present: true,
          drugA: drugA.genericName,
          drugB: drugB.genericName,
          severityBasis: firstPair.namedAs === "class"
            ? "Medication class mentioned in product labelling"
            : firstPair.namedAs === "named" ? "Medication or ingredient named in product labelling" : "Curated pair rule",
          matchedAs: firstPair.namedAs,
          matchedVia: firstPair.matchedVia,
          skinRelevant: firstPair.skinRelevant,
          skinTerms: firstPair.skinTerms,
          noteSentences: firstPair.noteSentences,
          labelEvidence: firstPair.labelEvidence,
          curatedNote: firstPair.curatedNote,
          curatedSource: firstPair.curatedSource,
          sources: firstPair.sources,
          interactionSources: firstPair.sources.map((source) => source === "curated" ? "Curated rule" : "openFDA").join(", "),
        } : { present: false },
        interactionAvailable: interactionResult.available,
        interactionCoverage: interactionResult.coverage,
        interactionLabelsChecked: interactionResult.checked,
        interactionUnavailableReason: interactionResult.unavailableReason,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
