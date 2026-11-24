/**
 * Give the highest-risk and most common curated rash types the clinical
 * vocabulary that free-text description matching depends on.
 *
 * Without synonyms, "SJS / TEN spectrum" tokenised to only {sjs, ten, spectrum}
 * and "Maculopapular exanthem" to {maculopapular, exanthem}, so a clinician
 * describing the rash in ordinary words could never reach them — the two most
 * important categories in the whole system.
 */
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const ADD = {
  "SJS / TEN spectrum":
    "stevens johnson syndrome,toxic epidermal necrolysis,sjs,ten,sjs ten overlap," +
    "epidermal detachment,skin detachment,skin peeling,epidermal sloughing," +
    "blistering,blisters,tense bullae,flaccid bullae,epidermal necrolysis," +
    "mucosal involvement,oral erosions,ocular involvement,genital erosions," +
    "nikolsky positive,skin peeling away",
  "Maculopapular exanthem":
    "morbilliform rash,morbilliform eruption,maculopapular rash,exanthem," +
    "exanthematous eruption,exanthematous drug eruption,toxic erythema," +
    "generalized exanthem,widespread rash,truncal rash,measles like rash," +
    "viral like rash,confluent erythema,generalized red rash",
  "Urticaria (hives)": "hives,wheals,urticarial eruption,urticarial rash,itchy welds",
  "DRESS-pattern eruption":
    "dress,drug reaction with eosinophilia and systemic symptoms," +
    "drug hypersensitivity syndrome,di hs,delayed rash with fever,facial edema",
  "Fixed drug eruption":
    "fde,fixed drug rash,fixed drug reaction,fixed pigmented erythema," +
    "recurring fixed rash,dark patch that recurs",
};

for (const [name, extra] of Object.entries(ADD)) {
  const rt = await prisma.rashType.findUnique({ where: { name } });
  if (!rt) { console.log(`  MISSING: ${name}`); continue; }
  const existing = (rt.synonyms || "").split(",").map((s) => s.trim()).filter(Boolean);
  const merged = [...new Set([...existing, ...extra.split(",").map((s) => s.trim())])];
  await prisma.rashType.update({ where: { id: rt.id }, data: { synonyms: merged.join(",") } });
  console.log(`  ${name.padEnd(28)} ${existing.length} -> ${merged.length} synonyms`);
}

await prisma.$disconnect();