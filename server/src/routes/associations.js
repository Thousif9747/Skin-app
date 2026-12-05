import { Router } from "express";

function formatAssoc(assoc) {
  return {
    ...assoc,
    brandNames: assoc.drug ? assoc.drug.brandNames.split(",").filter(Boolean) : [],
    systemicFeaturesExpected: parseList(assoc.systemicFeaturesExpected),
    references: parseJson(assoc.references),
  };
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

export function router(prisma, { requireUser, requireAdmin }) {
  const r = Router();
  r.use(requireUser, requireAdmin);

  r.get("/", async (req, res) => {
    try {
      const assocs = await prisma.drugRashAssociation.findMany({
        include: { drug: true, rashType: true },
        orderBy: { createdAt: "desc" },
      });
      res.json(assocs.map(formatAssoc));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.post("/", async (req, res) => {
    try {
      const { drugId, rashTypeId, typicalOnsetMinDays, typicalOnsetMaxDays, systemicFeaturesExpected, documentedProbabilityLabel, baseProbabilityScore, rashDetails, furtherInvestigation, references } = req.body;
      const data = {
        drugId, rashTypeId, typicalOnsetMinDays, typicalOnsetMaxDays,
        systemicFeaturesExpected: Array.isArray(systemicFeaturesExpected) ? systemicFeaturesExpected.join(",") : systemicFeaturesExpected,
        documentedProbabilityLabel, baseProbabilityScore, rashDetails, furtherInvestigation,
        references: Array.isArray(references) ? JSON.stringify(references) : references,
      };
      const assoc = await prisma.drugRashAssociation.create({ data, include: { drug: true, rashType: true } });
      res.status(201).json(formatAssoc(assoc));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.put("/:id", async (req, res) => {
    try {
      const updates = req.body;
      if (Array.isArray(updates.systemicFeaturesExpected)) {
        updates.systemicFeaturesExpected = updates.systemicFeaturesExpected.join(",");
      }
      if (Array.isArray(updates.references)) {
        updates.references = JSON.stringify(updates.references);
      }
      const assoc = await prisma.drugRashAssociation.update({
        where: { id: req.params.id }, data: updates, include: { drug: true, rashType: true },
      });
      res.json(formatAssoc(assoc));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.delete("/:id", async (req, res) => {
    try {
      await prisma.drugRashAssociation.delete({ where: { id: req.params.id } });
      res.json({ message: "Deleted" });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
