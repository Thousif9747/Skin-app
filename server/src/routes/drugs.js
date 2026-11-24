import { Router } from "express";
import { fetchSkinLabel } from "../utils/interactions.js";

function formatDrug(d) {
  return { ...d, brandNames: d.brandNames ? d.brandNames.split(",").filter(Boolean) : [] };
}

export function router(prisma) {
  const r = Router();

  r.get("/", async (req, res) => {
    try {
      const { q } = req.query;
      const drugs = await prisma.drug.findMany({
        where: q ? { OR: [{ genericName: { contains: q, mode: "insensitive" } }, { brandNames: { contains: q, mode: "insensitive" } }] } : undefined,
        orderBy: { genericName: "asc" },
      });
      res.json(drugs.map(formatDrug));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/:id/label", async (req, res) => {
    try {
      const drug = await prisma.drug.findUnique({ where: { id: req.params.id } });
      if (!drug) return res.status(404).json({ error: "Drug not found" });
      const label = await fetchSkinLabel(drug);
      res.json(label);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/:id", async (req, res) => {
    try {
      const drug = await prisma.drug.findUnique({
        where: { id: req.params.id },
        include: { associations: { include: { rashType: true } } },
      });
      res.json(formatDrug(drug));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.post("/", async (req, res) => {
    try {
      const { genericName, brandNames, drugClass } = req.body;
      const drug = await prisma.drug.create({
        data: { genericName, brandNames: brandNames.join(","), drugClass },
      });
      res.status(201).json(formatDrug(drug));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.put("/:id", async (req, res) => {
    try {
      const { genericName, brandNames, drugClass } = req.body;
      const drug = await prisma.drug.update({
        where: { id: req.params.id },
        data: { genericName, brandNames: brandNames.join(","), drugClass },
      });
      res.json(formatDrug(drug));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.delete("/:id", async (req, res) => {
    try {
      await prisma.drug.delete({ where: { id: req.params.id } });
      res.json({ message: "Deleted" });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
