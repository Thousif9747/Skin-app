/**
 * Enrich the live Neon database from the bundled clinical reference dataset.
 *
 * Unlike seed-clinical.mjs, this script resolves reference drug names to the
 * drugs already in the catalog (case-insensitively, plus known synonyms) so it
 * does NOT create duplicate rows. Existing drug classes are filled in, the
 * clinical rash types are upserted, and the 63 documented drug/rash pairs are
 * attached to the canonical drugs.
 *
 * Usage:  node prisma/enrich-all.mjs
 */
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const envText = fs.readFileSync(path.join(here, "..", ".env.neon"), "utf8");
const urlMatch = envText.match(/DATABASE_URL="([^"]+)"/);
if (!urlMatch) throw new Error("DATABASE_URL not found in .env.neon");
process.env.DATABASE_URL = urlMatch[1];

const { PrismaClient } = await import("../node_modules/.prisma/postgres/index.js");
const prisma = new PrismaClient();

const source = fs.readFileSync(path.join(here, "seed-clinical.mjs"), "utf8");
function extract(name, kind = "[") {
  const open = kind === "[" ? "\\[" : "\\{";
  const close = kind === "[" ? "\\]" : "\\}";
  const match = source.match(new RegExp(`const ${name} = (${open}[\\s\\S]*?\\n${close});`));
  if (!match) throw new Error(`Could not extract ${name} from seed-clinical.mjs`);
  return Function(`"use strict"; return (${match[1]});`)();
}
const DRUGS = extract("DRUGS");
const ALIASES = extract("ALIASES", "{");
const RASH_TYPES = extract("RASH_TYPES");
const ASSOCIATIONS = extract("A");

const norm = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Reference names that differ from the catalog's RxNorm names.
const NAME_ALIASES = {
  paracetamol: "acetaminophen",
  cefalexin: "cephalexin",
  ciclosporin: "cyclosporine",
  rifampicin: "rifampin",
  "co trimoxazole": "sulfamethoxazole",
};

const byNorm = new Map();
for (const drug of await prisma.drug.findMany()) byNorm.set(norm(drug.genericName), drug);

let classesFilled = 0;
let drugsCreated = 0;
const drugIds = new Map();

for (const [generic, brandsRaw, drugClass] of DRUGS) {
  const key = NAME_ALIASES[norm(generic)] || norm(generic);
  let drug = byNorm.get(key);
  const brandNames = ALIASES[brandsRaw] || brandsRaw;
  if (drug) {
    if (drug.drugClass === "Class not yet recorded" || !drug.drugClass) classesFilled++;
    drug = await prisma.drug.update({
      where: { id: drug.id },
      data: { drugClass, brandNames },
    });
  } else {
    drug = await prisma.drug.create({
      data: { genericName: generic, brandNames, drugClass },
    });
    byNorm.set(norm(generic), drug);
    drugsCreated++;
  }
  drugIds.set(generic, drug.id);
  if (NAME_ALIASES[norm(generic)]) drugIds.set(norm(generic), drug.id);
}
console.log(`Drugs: ${classesFilled} classes filled, ${drugsCreated} new reference drugs added`);

const rashIds = new Map();
for (const rash of await prisma.rashType.findMany()) rashIds.set(norm(rash.name), rash.id);
let rashesCreated = 0;
for (const rash of RASH_TYPES) {
  let existing = await prisma.rashType.findUnique({ where: { name: rash.name } });
  if (!existing) {
    existing = await prisma.rashType.create({
      data: {
        name: rash.name,
        definition: rash.definition,
        category: rash.category,
        synonyms: rash.synonyms,
        verified: "false",
      },
    });
    rashesCreated++;
  } else {
    await prisma.rashType.update({
      where: { id: existing.id },
      data: { category: rash.category, synonyms: rash.synonyms },
    });
  }
  rashIds.set(norm(rash.name), existing.id);
}
for (const name of [
  "Maculopapular exanthem",
  "Urticaria (hives)",
  "Fixed drug eruption",
  "SJS / TEN spectrum",
  "DRESS-pattern eruption",
]) {
  const existing = await prisma.rashType.findUnique({ where: { name } });
  if (existing) rashIds.set(norm(name), existing.id);
}
console.log(`Rash types: ${rashesCreated} new, ${rashIds.size} available for matching`);

let created = 0;
let updated = 0;
let skipped = 0;
for (const [drug, rash, min, max, label, score, expected, notes, workup, ref] of ASSOCIATIONS) {
  const drugId = drugIds.get(drug) || drugIds.get(norm(drug));
  const rashTypeId = rashIds.get(norm(rash));
  if (!drugId || !rashTypeId) {
    skipped++;
    console.log(`  SKIP: ${drug} + ${rash}`);
    continue;
  }
  const data = {
    typicalOnsetMinDays: min,
    typicalOnsetMaxDays: max,
    systemicFeaturesExpected: expected,
    documentedProbabilityLabel: label,
    baseProbabilityScore: score,
    rashDetails: notes,
    furtherInvestigation: workup,
    references: JSON.stringify(ref ? [{ title: ref.split(". ")[0], journal: ref.split(". ")[1] || "", year: null }] : []),
  };
  const existing = await prisma.drugRashAssociation.findFirst({ where: { drugId, rashTypeId } });
  if (existing) {
    await prisma.drugRashAssociation.update({ where: { id: existing.id }, data });
    updated++;
  } else {
    await prisma.drugRashAssociation.create({ data: { drugId, rashTypeId, ...data } });
    created++;
  }
}
console.log(`Associations: ${created} created, ${updated} updated, ${skipped} skipped`);

const totals = {
  drugs: await prisma.drug.count(),
  rashTypes: await prisma.rashType.count(),
  associations: await prisma.drugRashAssociation.count(),
  unclassifiedDrugs: await prisma.drug.count({ where: { drugClass: "Class not yet recorded" } }),
};
console.log("Totals:", JSON.stringify(totals));
await prisma.$disconnect();
