import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const terms = await prisma.rashTerminology.findMany({
  orderBy: [{ category: "asc" }, { canonicalName: "asc" }],
});

const byCat = new Map();
for (const t of terms) {
  if (!byCat.has(t.category)) byCat.set(t.category, []);
  byCat.get(t.category).push(t);
}

console.log(`TOTAL: ${terms.length} terms across ${byCat.size} categories\n`);

const mapped = terms.filter((t) => t.mappedRashTypeId);
console.log(`Mapped to a reviewed rash_type: ${mapped.length}`);
mapped.forEach((t) => console.log(`  ${t.seedId}  ${t.canonicalName}`));
console.log(`\nUnmapped (searchable only, cannot score yet): ${terms.length - mapped.length}\n`);

const sorted = [...byCat.entries()].sort((a, b) => b[1].length - a[1].length);
for (const [cat, list] of sorted) {
  console.log(`--- ${cat.toUpperCase()} (${list.length}) ---`);
  console.log(list.map((t) => t.canonicalName).join(" | "));
  console.log();
}

const noSyn = terms.filter((t) => !t.synonyms);
console.log(`terms with no synonyms: ${noSyn.length}`);
console.log(`total synonyms stored: ${terms.reduce((s, t) => s + (t.synonyms ? t.synonyms.split(";").filter(Boolean).length : 0), 0)}`);

await prisma.$disconnect();
