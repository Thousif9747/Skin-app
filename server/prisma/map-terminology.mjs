/**
 * Map 178 terminology seeds onto the newly created curated rash types so that
 * free-text entry in the assessment form routes to a scorable record instead of
 * falling through to "not documented".
 *
 * Only seeds whose CATEGORY matches the curated type's category are mapped, so
 * this cannot accidentally link, say, a purpuric term to a vasculitis record.
 * Idempotent: existing mappings are left alone unless -Force is passed.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const FORCE = process.argv.includes("-Force");

// curated rash type -> seed categories it can legitimately absorb
const MAP = {
  "Maculopapular exanthem": ["exanthematous"],
  "Urticaria (hives)": ["urticarial"],
  "Fixed drug eruption": ["named_reaction"],
  "SJS / TEN spectrum": ["named_reaction"],
  "DRESS-pattern eruption": ["named_reaction"],
  "Photodistributed eruption": ["photodistributed"],
  "Photosensitive eruption": ["photodistributed"],
  "Phototoxic eruption": ["photodistributed"],
  "Lichenoid eruption": ["lichenoid"],
  "AGEP (acute generalized exanthematous pustulosis)": ["named_reaction"],
  "SDRIFE (symmetrical drug-related intertriginous and flexural exanthema)": ["named_reaction"],
  "Cutaneous small-vessel vasculitis": ["vasculitic"],
  "Acneiform eruption": ["acneiform"],
  "Eczematous eruption": ["eczematous"],
  "Contact dermatitis": ["eczematous"],
  "Alopecia / hair loss": ["appendage"],
  "Nail dystrophy": ["nail"],
  "Pigmentation changes": ["pigmentary"],
  "Erythroderma (exfoliative dermatitis)": ["scaly"],
  "Panniculitis": ["panniculitic"],
  "Psoriasiform eruption": ["papulosquamous"],
  "Pityriasis rosea-like eruption": ["papulosquamous"],
  "Stomatitis / mucositis": ["mucosal"],
};

// `named_reaction` is shared by several curated types, so those need explicit
// term lists rather than the whole category.
const EXPLICIT = {
  "Fixed drug eruption": [
    "Fixed drug eruption", "Generalized fixed drug eruption", "Mucosal fixed drug eruption",
    "Nonpigmenting fixed drug eruption", "Purpuric fixed drug eruption", "Bullous fixed drug eruption",
    "Generalized bullous fixed drug eruption",
  ],
  "SJS / TEN spectrum": [
    "Stevens-Johnson syndrome", "Toxic epidermal necrolysis", "SJS/TEN overlap",
    "Epidermal detachment", "Epidermal sloughing", "Nikolsky-positive eruption",
  ],
  "DRESS-pattern eruption": [
    "DRESS eruption", "Drug hypersensitivity syndrome", "Facial edema with drug eruption",
  ],
  "AGEP (acute generalized exanthematous pustulosis)": [
    "Acute generalized exanthematous pustulosis", "Nonfollicular pustules",
  ],
  "SDRIFE (symmetrical drug-related intertriginous and flexural exanthema)": [
    "Symmetrical drug-related intertriginous and flexural exanthema", "Flexural exanthem",
  ],
};

async function main() {
  const rashTypes = await prisma.rashType.findMany({ select: { id: true, name: true, category: true } });
  const byName = new Map(rashTypes.map((r) => [r.name, r]));
  const seeds = await prisma.rashTerminology.findMany();

  let linked = 0;
  let alreadyHad = 0;
  const report = [];

  for (const rt of rashTypes) {
    const allowed = MAP[rt.name];
    if (!allowed) continue;

    const explicit = EXPLICIT[rt.name];
    for (const seed of seeds) {
      // category gate (named_reaction types rely on the explicit list instead)
      const categoryOk = explicit ? true : allowed.includes(seed.category);
      const nameOk = explicit ? explicit.includes(seed.canonicalName) : true;
      if (!categoryOk || !nameOk) continue;

      if (seed.mappedRashTypeId && !FORCE) { alreadyHad++; continue; }
      if (seed.mappedRashTypeId === rt.id) continue;

      await prisma.rashTerminology.update({
        where: { seedId: seed.seedId },
        data: { mappedRashTypeId: rt.id },
      });
      linked++;
      report.push(`  ${seed.seedId}  ${seed.canonicalName}  ->  ${rt.name}`);
    }
  }

  console.log(`linked: ${linked}   already mapped: ${alreadyHad}`);
  if (report.length) console.log(report.join("\n"));

  // which mapped terms now have at least one drug association?
  const mappedSeeds = await prisma.rashTerminology.findMany({
    where: { mappedRashTypeId: { not: null } },
    include: { mappedRashType: { include: { _count: { select: { associations: true } } } } },
  });
  const scorable = mappedSeeds.filter((s) => (s.mappedRashType?._count?.associations ?? 0) > 0);
  const distinctPatterns = new Set(scorable.map((s) => s.mappedRashTypeId));

  console.log(`\nseeds mapped to a curated type: ${mappedSeeds.length}`);
  console.log(`  ...of which that type has >=1 drug association: ${scorable.length}`);
  console.log(`  distinct scorable patterns reachable by free text: ${distinctPatterns.size}`);

  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
