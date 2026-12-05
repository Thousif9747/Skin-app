import { Router } from "express";
import { assess } from "../utils/scoringEngine.js";
import { buildClassPriors, inferAssociation } from "../utils/classPriors.js";

export function router(prisma) {
  const r = Router();

  r.post("/", async (req, res) => {
    try {
      const { drugId, rashTypeId, systemicSymptoms, duration, drugStartDate, rashOnsetDate } = req.body;
      const enteredMorphology = String(req.body.enteredMorphology || "").trim() || null;
      const resolvedMorphology = String(req.body.resolvedMorphology || "").trim() || null;

      if (!drugId) {
        return res.status(400).json({ error: "drugId is required" });
      }
      if (!rashTypeId && !enteredMorphology) {
        return res.status(400).json({ error: "Select a rash morphology, or choose \"Other\" and describe it." });
      }
      if (!drugStartDate || !rashOnsetDate) {
        return res.status(400).json({ error: "drugStartDate and rashOnsetDate are required" });
      }

      const drugStart = new Date(drugStartDate);
      const rashOnset = new Date(rashOnsetDate);
      if (Number.isNaN(drugStart.getTime()) || Number.isNaN(rashOnset.getTime())) {
        return res.status(400).json({ error: "Invalid date format" });
      }
      if (rashOnset < drugStart) {
        return res.status(400).json({ error: "Rash onset date cannot be before the drug start date" });
      }

      // Prisma rejects `null` in a `where` clause, so skip the lookup entirely
      // when the morphology was only supplied as free text with no resolved term.
      const association = rashTypeId
        ? await prisma.drugRashAssociation.findFirst({
            where: { drugId, rashTypeId },
            include: { drug: true, rashType: true },
          })
        : null;

      // When there is no documented pair, fall back to a clearly-labelled
      // class-based estimate so every drug/rash combination can be scored.
      let inference = null;
      let inferredRashType = null;
      if (!association) {
        const [drug, rashType] = await Promise.all([
          prisma.drug.findUnique({ where: { id: drugId } }),
          rashTypeId ? prisma.rashType.findUnique({ where: { id: rashTypeId } }) : null,
        ]);
        inferredRashType = rashType;
        if (drug && rashType) {
          inference = inferAssociation(await buildClassPriors(prisma), drug, rashType);
        }
      }

      const latencyDays = Math.round((rashOnset - drugStart) / (1000 * 60 * 60 * 24));

      const result = assess({
        association,
        inference,
        drugStartDate: drugStart,
        rashOnsetDate: rashOnset,
        systemicSymptoms,
      });

      // Surface how the free-text morphology was resolved, so the result is
      // always traceable back to what was actually scored.
      const resolution = {
        enteredMorphology,
        matchedBy: rashTypeId ? (enteredMorphology ? "curated-term-after-search" : "direct-selection") : "unmatched-free-text",
        resolvedTerm: association?.rashType?.name || inferredRashType?.name || resolvedMorphology || enteredMorphology || null,
        needsReview: !association,
      };

      const durationDays = Number.parseInt(duration, 10);
      const caseRecord = await prisma.case.create({
        data: {
          drugId,
          rashTypeId: rashTypeId || null,
          systemicSymptoms: Array.isArray(systemicSymptoms) ? systemicSymptoms.join(",") : (systemicSymptoms || ""),
          durationDays: Number.isFinite(durationDays) ? durationDays : 0,
          drugStartDate: drugStart,
          rashOnsetDate: rashOnset,
          latencyDays,
          computedResult: JSON.stringify({ ...result, resolution }),
        },
      });

      res.json({ ...result, resolution, caseId: caseRecord.id });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/cases", async (req, res) => {
    try {
      const cases = await prisma.case.findMany({
        include: { drug: true, rashType: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      const formatted = cases.map((c) => ({
        ...c,
        systemicSymptoms: c.systemicSymptoms ? c.systemicSymptoms.split(",").filter(Boolean) : [],
        computedResult: typeof c.computedResult === "string" ? JSON.parse(c.computedResult) : c.computedResult,
      }));
      res.json(formatted);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
