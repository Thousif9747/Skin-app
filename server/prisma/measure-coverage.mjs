/**
 * Measure real interaction-data coverage across every drug in the knowledge base,
 * so the limitation is quantified rather than asserted.
 */
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const UA = { "User-Agent": "drug-rash-app/1.0" };
const OPENFDA = "https://api.fda.gov/drug/label.json";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function probe(name) {
  const url = `${OPENFDA}?search=openfda.generic_name:%22${encodeURIComponent(name)}%22&limit=1`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
      if (r.status === 404) return { found: false, hasInteractions: false };
      if (r.status === 429) { await sleep(2500); continue; }
      if (!r.ok) return { found: false, hasInteractions: false, err: r.status };
      const j = await r.json();
      const res = j.results?.[0];
      const block = res?.drug_interactions?.[0] || null;
      return {
        found: !!res,
        hasInteractions: !!block,
        len: block ? block.length : 0,
        skin: block ? /rash|skin|dermatitis|hypersensitiv|urticaria|angioedema|exanthem|anaphylax/i.test(block) : false,
      };
    } catch (e) {
      await sleep(1500);
    }
  }
  return { found: false, hasInteractions: false, err: "fail" };
}

const drugs = await prisma.drug.findMany({ orderBy: { genericName: "asc" } });
console.log(`Probing ${drugs.length} drugs against openFDA drug labelling...\n`);

const rows = [];
for (const d of drugs) {
  const r = await probe(d.genericName);
  rows.push({ name: d.genericName, ...r });
  await sleep(300);
}

const labelFound = rows.filter((r) => r.found);
const withInteractions = rows.filter((r) => r.hasInteractions);
const withSkin = rows.filter((r) => r.skin);

const pct = (n) => `${n} (${Math.round((n / rows.length) * 100)}%)`;
console.log("=== COVERAGE ===");
console.log(`drugs in knowledge base      : ${rows.length}`);
console.log(`found in openFDA             : ${pct(labelFound.length)}`);
console.log(`have a DRUG INTERACTIONS block: ${pct(withInteractions.length)}`);
console.log(`...and mention a SKIN reaction: ${pct(withSkin.length)}`);

console.log("\n=== NO INTERACTION DATA (these will silently yield nothing) ===");
rows.filter((r) => !r.hasInteractions).forEach((r) => {
  const why = !r.found ? "no US label match" : "label has no interactions section";
  console.log(`  ${r.name.padEnd(24)} ${why}`);
});

console.log("\n=== SKIN-RELEVANT LABELS PRESENT ===");
withSkin.forEach((r) => console.log(`  ${r.name.padEnd(24)} ${r.len} chars`));

console.log("\n=== NON-SKIN INTERACTION LABELS (generic DDI only) ===");
rows.filter((r) => r.hasInteractions && !r.skin).forEach((r) => console.log(`  ${r.name}`));

await prisma.$disconnect();