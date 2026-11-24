/**
 * One-off: rewrite legacy systemic-feature wording in existing knowledge-base
 * records to the current canonical vocabulary.
 *
 * Safe to run repeatedly. Only touches `systemicFeaturesExpected` and only when
 * the value still contains a legacy term, so clinician edits to any other field
 * are preserved. The alias layer in scoringEngine.js already handles legacy
 * values at match time, so this is a data-hygiene pass rather than a fix.
 */
import { PrismaClient } from "@prisma/client";
import { ALL_FEATURES } from "../src/utils/clinicalFeatures.js";

const prisma = new PrismaClient();

// legacy term -> replacement. Only include unambiguous, one-to-one mappings.
const REPLACEMENTS = {
  "facial edema": "edema",
  "organ involvement": "increased liver enzymes",
  "hepatic involvement": "increased liver enzymes",
  "renal involvement": "increased creatinine",
};

const LEGACY_COMPOUND = "organ involvement (liver/kidney)";

async function main() {
  const records = await prisma.drugRashAssociation.findMany({
    include: { drug: true, rashType: true },
  });

  let changed = 0;

  for (const r of records) {
    const current = (r.systemicFeaturesExpected || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!current.length) continue;

    const out = [];
    for (const term of current) {
      const key = term.toLowerCase();

      if (key === LEGACY_COMPOUND) {
        // Expand into the specific lab findings it actually referred to.
        for (const t of ["increased liver enzymes", "increased creatinine"]) {
          if (!out.includes(t)) out.push(t);
        }
        continue;
      }
      if (REPLACEMENTS[key]) {
        const t = REPLACEMENTS[key];
        if (!out.includes(t)) out.push(t);
        continue;
      }
      if (!out.includes(term)) out.push(term);
    }

    const next = out.join(",");
    if (next === (r.systemicFeaturesExpected || "")) continue;

    await prisma.drugRashAssociation.update({
      where: { id: r.id },
      data: { systemicFeaturesExpected: next },
    });
    changed++;
    console.log(`  updated  ${r.drug.genericName} + ${r.rashType.name}`);
    console.log(`           "${r.systemicFeaturesExpected}"  ->  "${next}"`);
  }

  console.log(`\n${changed} record(s) updated.`);

  // Report anything still using wording that is not in the canonical list, so a
  // clinician can decide whether it is intentional or a typo.
  const unknown = new Set();
  const updated = await prisma.drugRashAssociation.findMany();
  for (const r of updated) {
    for (const t of (r.systemicFeaturesExpected || "").split(",").map((s) => s.trim()).filter(Boolean)) {
      if (!ALL_FEATURES.includes(t)) unknown.add(t);
    }
  }
  if (unknown.size) {
    console.log("\nTerms not in the canonical vocabulary (review these):");
    [...unknown].forEach((t) => console.log(`  - ${t}`));
  } else {
    console.log("\nAll records use the canonical vocabulary.");
  }

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
