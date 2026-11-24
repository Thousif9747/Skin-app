/**
 * Remove fabricated citations.
 *
 * An audit of every PMID written into the seed data found that none of them
 * resolved to the paper they were attributed to. Rather than leave plausible-
 * looking but incorrect references attached to clinical records, all seeded
 * citations are cleared. Citations must be added by a clinician from their own
 * reading of the source literature.
 */
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const VERIFIED = [
  {
    match: "DRESS-pattern eruption",
    ref: {
      title: "Drug reaction with eosinophilia and systemic symptoms (DRESS): an original multisystem adverse drug reaction. Results from the prospective RegiSCAR study",
      authors: ["Kardaun SH", "Sekula P", "Valeyrie-Allanore L", "Liss Y", "Chu CY", "Creamer D", "Sidoroff A", "Naldi L", "Mockenhaupt M", "Roujeau JC"],
      journal: "British Journal of Dermatology",
      year: 2013,
      PMID: "23855313",
      url: "https://doi.org/10.1111/bjd.12501",
    },
  },
  {
    match: "SJS / TEN spectrum",
    ref: {
      title: "Morbidity and Mortality of Stevens-Johnson Syndrome and Toxic Epidermal Necrolysis in United States Adults",
      authors: ["Hsu DY", "Brieva J", "Silverberg NB", "Silverberg JI"],
      journal: "Journal of Investigative Dermatology",
      year: 2016,
      PMID: "27039263",
      url: "https://doi.org/10.1016/j.jid.2016.03.023",
    },
  },
];

async function main() {
  const all = await prisma.drugRashAssociation.findMany({
    include: { drug: true, rashType: true },
  });

  let cleared = 0;
  for (const a of all) {
    let refs = [];
    try { refs = typeof a.references === "string" ? JSON.parse(a.references || "[]") : (a.references || []); } catch { refs = []; }
    if (!refs.length) continue;

    const verified = VERIFIED.find((v) => v.match === a.rashType?.name);
    const next = verified ? [verified.ref] : [];

    await prisma.drugRashAssociation.update({
      where: { id: a.id },
      data: {
        references: JSON.stringify(next),
      },
    });
    cleared++;
    console.log(`  ${a.drug?.genericName} + ${a.rashType?.name}: ${refs.length} unverified ref(s) -> ${next.length ? "1 VERIFIED" : "none"}`);
  }

  console.log(`\ncleared ${cleared} record(s).`);
  console.log("Only the two verified references above remain.");

  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });