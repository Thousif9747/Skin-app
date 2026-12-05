import { PrismaClient } from "../node_modules/.prisma/postgres/index.js";
import { writeFile } from "node:fs/promises";

const prisma = new PrismaClient();
const names = [
  "ampicillin", "cephalexin", "ceftriaxone", "cefaclor", "sulfamethoxazole",
  "trimethoprim", "doxycycline", "minocycline", "ciprofloxacin", "rifampin",
  "vancomycin", "clindamycin", "metronidazole", "naproxen", "aspirin",
  "diclofenac", "acetaminophen", "captopril", "enalapril", "lisinopril",
  "carbamazepine", "phenytoin", "lamotrigine", "oxcarbazepine", "phenobarbital",
  "valproic acid", "hydrochlorothiazide", "furosemide", "amiodarone",
  "chloroquine", "hydroxychloroquine", "chlorpromazine", "lithium",
  "isotretinoin", "warfarin", "methotrexate", "cyclosporine", "prednisolone",
  "morphine", "codeine", "omeprazole", "nitrofurantoin", "nevirapine",
];
const source = "https://dermnetnz.org/topics/drug-eruptions";
const patterns = [
  ["Angioedema", "Swelling affecting deeper skin or mucosal tissue."],
  ["AGEP (acute generalized exanthematous pustulosis)", "A widespread eruption with numerous small pustules."],
  ["Lichenoid eruption", "A medication-associated pattern resembling lichen planus."],
  ["Photosensitive eruption", "A reaction affecting areas exposed to light."],
  ["Bullous drug eruption", "A medication-associated eruption featuring blisters."],
  ["Drug-induced lupus erythematosus", "A lupus-like reaction associated with medication exposure."],
  ["Cutaneous small-vessel vasculitis", "Inflammation involving small blood vessels in the skin."],
  ["Pigmentation changes", "Changes in skin colour associated with medication exposure."],
];

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error(`Source request failed with HTTP ${response.status}`);
  return response.json();
}

try {
  const imported = [];
  const skipped = [];
  // Small batches keep requests to the public RxNorm service bounded.
  for (let offset = 0; offset < names.length; offset += 3) {
    const batch = await Promise.all(names.slice(offset, offset + 3).map(async (name) => {
      const url = `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(name)}&search=0`;
      const match = await getJson(url);
      const ids = match.idGroup?.rxnormId || [];
      if (ids.length !== 1) return { name, skipped: true };
      const properties = await getJson(`https://rxnav.nlm.nih.gov/REST/rxcui/${ids[0]}/properties.json`);
      const drug = properties.properties;
      if (!drug || drug.tty !== "IN") return { name, skipped: true };
      return { name, rxcui: drug.rxcui, canonicalName: drug.name, source: url };
    }));
    for (const item of batch) {
      if (item.skipped) { skipped.push(item.name); continue; }
      const existing = await prisma.drug.findFirst({
        where: { OR: [{ rxcui: item.rxcui }, { genericName: { equals: item.canonicalName, mode: "insensitive" } }] },
      });
      if (!existing) {
        await prisma.drug.create({ data: {
          genericName: item.canonicalName, brandNames: "", drugClass: "Class not yet recorded", rxcui: item.rxcui,
        } });
      }
      imported.push(item);
    }
  }
  for (const [name, definition] of patterns) {
    await prisma.rashType.upsert({
      where: { name }, update: {},
      create: {
        name, definition, verified: "false",
        description: `Reference source: ${source}. Imported terminology; clinician review pending.`,
        category: "drug reaction",
      },
    });
  }
  await writeFile(new URL("./catalog-source-manifest.json", import.meta.url), JSON.stringify({
    retrievedAt: new Date().toISOString(), drugs: imported, skipped,
    rashPatterns: patterns.map(([name]) => ({ name, source })),
  }, null, 2) + "\n");
  console.log(JSON.stringify({
    matchedRxNormIngredients: imported.length, skipped,
    drugs: await prisma.drug.count(), rashTypes: await prisma.rashType.count(),
    associations: await prisma.drugRashAssociation.count(),
  }));
} finally {
  await prisma.$disconnect();
}
