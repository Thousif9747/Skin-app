import { Router } from "express";
import { rankTerms, parseList, parseJson, normalize } from "../utils/terminology.js";
import { isEnabled as externalEnabled, searchExternal } from "../utils/bioportal.js";

/** Curated rash types as terminology candidates. */
function curatedCandidates(rashTypes) {
  return rashTypes.map((r) => ({
    id: r.id,
    name: r.name,
    synonyms: parseList(r.synonyms),
    category: r.category || null,
    verified: String(r.verified) === "true",
    kind: "curated",
    mappedRashTypeId: r.id,
    hasDefinition: true,
  }));
}

/** Unverified seed terms as terminology candidates. */
function seedCandidates(terms) {
  return terms.map((t) => ({
    id: t.id,
    name: t.canonicalName,
    synonyms: t.synonyms ? t.synonyms.split(";").filter(Boolean) : [],
    category: t.category,
    verified: String(t.verified) === "true",
    kind: "seed",
    seedId: t.seedId,
    mappedRashTypeId: t.mappedRashTypeId,
    hasDefinition: false,
    notes: t.notes,
  }));
}

export function router(prisma) {
  const r = Router();

  /** Load the full candidate pool once per request batch. */
  async function pool() {
    const [rashTypes, terms] = await Promise.all([
      prisma.rashType.findMany({ orderBy: { name: "asc" } }),
      prisma.rashTerminology.findMany({ orderBy: { canonicalName: "asc" } }),
    ]);
    return [...curatedCandidates(rashTypes), ...seedCandidates(terms)];
  }

  r.get("/", async (req, res) => {
    try {
      const rashTypes = await prisma.rashType.findMany({
        orderBy: [{ verified: "desc" }, { name: "asc" }],
        include: { _count: { select: { associations: true } } },
      });
      res.json(
        rashTypes.map((rt) => ({
          ...rt,
          verified: String(rt.verified) === "true",
          synonyms: parseList(rt.synonyms),
          associationCount: rt._count.associations,
          _count: undefined,
        }))
      );
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/categories", async (req, res) => {
    try {
      const grouped = await prisma.rashTerminology.groupBy({
        by: ["category"],
        _count: { _all: true },
      });
      const curated = await prisma.rashType.groupBy({
        by: ["category"],
        _count: { _all: true },
      });
      const map = new Map();
      grouped.forEach((g) => map.set(g.category, { category: g.category, seedCount: g._count._all, curatedCount: 0 }));
      curated.forEach((c) => {
        if (!c.category) return;
        const e = map.get(c.category) || { category: c.category, seedCount: 0, curatedCount: 0 };
        e.curatedCount = c._count._all;
        map.set(c.category, e);
      });
      res.json([...map.values()].sort((a, b) => b.seedCount - a.seedCount));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  /**
   * Free-text normalisation. Primary path is the LOCAL terminology table.
   * External (BioPortal) is only consulted when a key is configured.
   */
  r.get("/lookup", async (req, res) => {
    try {
      const q = String(req.query.q || "").trim();
      if (q.length < 2) {
        return res.json({ query: q, matches: [], externalAvailable: externalEnabled(), external: [] });
      }

      const candidates = await pool();
      const matches = rankTerms(q, candidates);

      // If local results are weak and external is enabled, offer external terms.
      let external = [];
      const bestLocal = matches[0]?.confidence ?? 0;
      if (externalEnabled() && bestLocal < 85) {
        const ext = await searchExternal(q, { limit: 6 });
        if (ext.available) {
          external = ext.results.map((e) => ({
            name: e.name,
            code: e.code,
            ontology: e.ontology,
            definition: e.definition,
            confidence: null,
            kind: "external",
          }));
        }
      }

      res.json({
        query: q,
        normalized: normalize(q),
        matches,
        externalAvailable: externalEnabled(),
        external,
        totalCandidates: candidates.length,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  /** Promote a seed term into a curated rash_type (admin action). */
  r.post("/promote/:seedId", async (req, res) => {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ error: "Unauthorized" });
    let role = null;
    try {
      role = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString()).role;
    } catch {
      return res.status(401).json({ error: "Invalid token" });
    }
    if (role !== "ADMIN") return res.status(403).json({ error: "Forbidden" });

    try {
      const term = await prisma.rashTerminology.findUnique({ where: { seedId: req.params.seedId } });
      if (!term) return res.status(404).json({ error: "Seed term not found" });
      if (term.mappedRashTypeId) {
        const existing = await prisma.rashType.findUnique({ where: { id: term.mappedRashTypeId } });
        return res.status(200).json({ promoted: false, rashType: existing, reason: "Already mapped" });
      }

      const definition =
        req.body?.definition ||
        "Definition not yet recorded. Please have a clinician review and describe this morphology before using it in causality assessment.";

      const created = await prisma.rashType.create({
        data: {
          name: term.canonicalName,
          definition,
          description: req.body?.description || term.notes || null,
          typicalDistribution: req.body?.typicalDistribution || null,
          verified: "false",
          category: term.category,
          synonyms: term.synonyms,
        },
      });
      await prisma.rashTerminology.update({
        where: { seedId: term.seedId },
        data: { mappedRashTypeId: created.id },
      });
      res.status(201).json({ promoted: true, rashType: created });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.get("/:id", async (req, res) => {
    try {
      const rashType = await prisma.rashType.findUnique({
        where: { id: req.params.id },
        include: {
          associations: { include: { drug: true } },
          terminologyMappings: { select: { seedId: true, canonicalName: true } },
        },
      });
      if (!rashType) return res.status(404).json({ error: "Not found" });
      res.json({
        ...rashType,
        verified: String(rashType.verified) === "true",
        synonyms: parseList(rashType.synonyms),
        externalIds: parseJson(rashType.externalIds),
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.post("/", async (req, res) => {
    try {
      const { name, definition, description, typicalDistribution, category, synonyms, verified } = req.body;
      const created = await prisma.rashType.create({
        data: {
          name,
          definition,
          description,
          typicalDistribution,
          category: category || null,
          synonyms: Array.isArray(synonyms) ? synonyms.join(",") : synonyms || null,
          verified: verified === false ? "false" : "true",
        },
      });
      res.status(201).json({ ...created, verified: String(created.verified) === "true", synonyms: parseList(created.synonyms) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.put("/:id", async (req, res) => {
    try {
      const { name, definition, description, typicalDistribution, category, synonyms, verified } = req.body;
      const updated = await prisma.rashType.update({
        where: { id: req.params.id },
        data: {
          name,
          definition,
          description,
          typicalDistribution,
          category: category ?? undefined,
          synonyms: Array.isArray(synonyms) ? synonyms.join(",") : synonyms,
          verified: verified === false ? "false" : verified === true ? "true" : undefined,
        },
      });
      res.json({ ...updated, verified: String(updated.verified) === "true", synonyms: parseList(updated.synonyms) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.delete("/:id", async (req, res) => {
    try {
      await prisma.rashType.delete({ where: { id: req.params.id } });
      res.json({ message: "Deleted" });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
