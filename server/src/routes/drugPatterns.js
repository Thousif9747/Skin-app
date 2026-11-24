import { Router } from "express";
import { parseList, parseJson } from "../utils/terminology.js";

/**
 * Reverse lookup: drug -> the rash patterns documented for it.
 *
 * Read-only and derived purely from the client's own knowledge base, so every
 * row is traceable to a record she created. No external service is consulted.
 */
export function router(prisma) {
  const r = Router();

  const include = {
    associations: {
      include: { rashType: true },
      orderBy: { rashType: { name: "asc" } },
    },
  };

  const shape = (drug) => ({
    id: drug.id,
    genericName: drug.genericName,
    brandNames: parseList(drug.brandNames),
    drugClass: drug.drugClass,
    patternCount: drug.associations.length,
    patterns: drug.associations
      .map((a) => ({
        associationId: a.id,
        rashTypeId: a.rashTypeId,
        rashName: a.rashType?.name || "(removed rash type)",
        rashDefinition: a.rashType?.definition || null,
        rashVerified: String(a.rashType?.verified) === "true",
        category: a.rashType?.category || null,
        onsetMinDays: a.typicalOnsetMinDays,
        onsetMaxDays: a.typicalOnsetMaxDays,
        onsetWindow: `${a.typicalOnsetMinDays}–${a.typicalOnsetMaxDays} days`,
        label: a.documentedProbabilityLabel,
        baseScore: a.baseProbabilityScore,
        expectedFeatures: parseList(a.systemicFeaturesExpected),
        furtherInvestigation: a.furtherInvestigation,
        references: parseJson(a.references) || [],
        updatedAt: a.updatedAt,
      }))
      .sort((x, y) => y.baseScore - x.baseScore || x.rashName.localeCompare(y.rashName)),
  });

  /** All drugs with their pattern counts. */
  r.get("/", async (req, res) => {
    try {
      const drugs = await prisma.drug.findMany({
        include: { _count: { select: { associations: true } } },
        orderBy: { genericName: "asc" },
      });
      res.json(
        drugs.map((d) => ({
          id: d.id,
          genericName: d.genericName,
          brandNames: parseList(d.brandNames),
          drugClass: d.drugClass,
          patternCount: d._count.associations,
        }))
      );
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  /** Search by generic or brand name and return the matching drug(s) + patterns. */
  r.get("/search", async (req, res) => {
    try {
      const q = String(req.query.q || "").trim();
      const drugs = await prisma.drug.findMany({
        where: q
          ? {
              OR: [
                { genericName: { contains: q } },
                { brandNames: { contains: q } },
              ],
            }
          : undefined,
        include,
        orderBy: { genericName: "asc" },
      });
      res.json({ query: q, drugs: drugs.map(shape), total: drugs.length });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/:id", async (req, res) => {
    try {
      const drug = await prisma.drug.findUnique({ where: { id: req.params.id }, include });
      if (!drug) return res.status(404).json({ error: "Drug not found" });
      res.json(shape(drug));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  /** Aggregate: which drugs are documented for a given rash type. */
  r.get("/rash-type/:rashTypeId/drugs", async (req, res) => {
    try {
      const rows = await prisma.drugRashAssociation.findMany({
        where: { rashTypeId: req.params.rashTypeId },
        include: { drug: true, rashType: true },
        orderBy: { baseProbabilityScore: "desc" },
      });
      res.json(
        rows.map((a) => ({
          associationId: a.id,
          drugId: a.drugId,
          genericName: a.drug?.genericName,
          brandNames: parseList(a.drug?.brandNames),
          drugClass: a.drug?.drugClass,
          rashName: a.rashType?.name,
          onsetWindow: `${a.typicalOnsetMinDays}–${a.typicalOnsetMaxDays} days`,
          label: a.documentedProbabilityLabel,
          baseScore: a.baseProbabilityScore,
        }))
      );
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
