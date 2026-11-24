import { Router } from "express";

export function router(prisma) {
  const r = Router();

  r.get("/", async (req, res) => {
    try {
      const cases = await prisma.case.findMany({
        include: { drug: true, rashType: true },
        orderBy: { createdAt: "desc" },
        take: 100,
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

  r.get("/:id", async (req, res) => {
    try {
      const c = await prisma.case.findUnique({
        where: { id: req.params.id },
        include: { drug: true, rashType: true },
      });
      const formatted = {
        ...c,
        systemicSymptoms: c.systemicSymptoms ? c.systemicSymptoms.split(",").filter(Boolean) : [],
        computedResult: typeof c.computedResult === "string" ? JSON.parse(c.computedResult) : c.computedResult,
      };
      res.json(formatted);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
