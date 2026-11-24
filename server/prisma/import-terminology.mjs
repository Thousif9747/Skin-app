import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { parseSynonyms } from "../src/utils/terminology.js";

const prisma = new PrismaClient();

/**
 * Minimal RFC-4180 CSV parser (handles quoted fields and embedded commas).
 * The seed file has no embedded newlines but this is cheap insurance.
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') { inQuotes = true; continue; }
    if (ch === ",") { row.push(field); field = ""; continue; }
    if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; continue; }
    if (ch === "\r") continue;
    field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/**
 * Map seed terms onto the curated rash_types that already exist, so a common
 * free-text input resolves to the reviewed record and runs the normal scoring
 * path. Keys are matched on normalised canonical name / synonym.
 */
const MAPPING_RULES = [
  { match: ["urticaria", "urticarial eruption", "urticarial plaque", "urticaria-like eruption", "dermographism"], rashType: "Urticaria (hives)" },
  { match: ["fixed drug eruption", "generalized fixed drug eruption", "nonpigmenting fixed drug eruption", "mucosal fixed drug eruption"], rashType: "Fixed drug eruption" },
  { match: ["stevens-johnson syndrome", "sjs/ten overlap", "toxic epidermal necrolysis"], rashType: "SJS / TEN spectrum" },
  { match: ["dress eruption", "drug hypersensitivity syndrome", "drug reaction with eosinophilia and systemic symptoms"], rashType: "DRESS-pattern eruption" },
  { match: ["maculopapular exanthem", "morbilliform eruption", "exanthematous eruption"], rashType: "Maculopapular exanthem" },
  { match: ["photodistributed eruption", "phototoxic eruption", "photoallergic eruption"], rashType: "Photodistributed eruption" },
];

function buildMapping(normalize) {
  const map = new Map();
  for (const rule of MAPPING_RULES) {
    for (const m of rule.match) map.set(normalize(m), rule.rashType);
  }
  return map;
}

async function main() {
  const csvPath =
    process.argv[2] ||
    path.resolve(process.cwd(), "../../Downloas/drug_rash_morphology_seed.csv");

  if (!fs.existsSync(csvPath)) {
    console.error("CSV not found:", csvPath);
    process.exit(1);
  }

  // minimal normaliser (avoid importing the whole module twice)
  const normalize = (t) =>
    String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();

  const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
  const header = rows[0].map((h) => h.trim());
  console.log("CSV columns:", header.join(" | "));

  const idx = (name) => header.indexOf(name);
  const iSeed = idx("seed_id");
  const iName = idx("canonical_name");
  const iSyn = idx("synonyms");
  const iCat = idx("category");
  const iVer = idx("verified_for_drug_association");
  const iNotes = idx("notes");

  for (const [label, i] of [["seed_id", iSeed], ["canonical_name", iName], ["synonyms", iSyn], ["category", iCat], ["verified_for_drug_association", iVer]]) {
    if (i === -1) {
      console.error(`Missing required column: ${label}`);
      process.exit(1);
    }
  }

  const rashTypes = await prisma.rashType.findMany({ select: { id: true, name: true } });
  const mapping = buildMapping(normalize);
  const nameToId = new Map(rashTypes.map((r) => [normalize(r.name), r.id]));

  let created = 0;
  let updated = 0;
  let mapped = 0;

  for (const r of rows.slice(1)) {
    const seedId = (r[iSeed] || "").trim();
    const canonicalName = (r[iName] || "").trim();
    if (!seedId || !canonicalName) continue;

    const synonyms = parseSynonyms(r[iSyn]);
    const category = (r[iCat] || "uncategorised").trim();
    const verified = String(r[iVer] || "").trim().toLowerCase() === "true" ? "true" : "false";
    const notes = (r[iNotes] || "").trim();

    // resolve a curated mapping from the canonical name or any synonym
    let mappedId = null;
    const probe = [canonicalName, ...synonyms];
    for (const p of probe) {
      const target = mapping.get(normalize(p));
      if (target && nameToId.has(normalize(target))) { mappedId = nameToId.get(normalize(target)); break; }
    }
    if (mappedId) mapped++;

    const data = {
      canonicalName,
      synonyms: synonyms.join(";"),
      category,
      verified,
      notes: notes || null,
      source: "csv-seed",
      mappedRashTypeId: mappedId,
    };

    const existing = await prisma.rashTerminology.findUnique({ where: { seedId } });
    if (existing) {
      await prisma.rashTerminology.update({ where: { seedId }, data });
      updated++;
    } else {
      await prisma.rashTerminology.create({ data: { seedId, ...data } });
      created++;
    }
  }

  // Mark the curated rash_types as verified (they are clinician-reviewed and
  // already carry definitions + real associations).
  for (const r of rashTypes) {
    await prisma.rashType.update({ where: { id: r.id }, data: { verified: "true" } });
  }

  const total = await prisma.rashTerminology.count();
  const byCat = await prisma.rashTerminology.groupBy({ by: ["category"], _count: { _all: true } });

  console.log(`\nTerminology import complete`);
  console.log(`  created: ${created}   updated: ${updated}`);
  console.log(`  mapped to a curated rash type: ${mapped}`);
  console.log(`  total in rash_terminology: ${total}`);
  console.log(`  categories: ${byCat.length}`);
  byCat.sort((a, b) => b._count._all - a._count._all).slice(0, 12).forEach((c) => console.log(`    ${c.category}: ${c._count._all}`));

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
