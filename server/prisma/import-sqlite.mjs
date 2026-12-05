import { DatabaseSync } from "node:sqlite";
import { PrismaClient } from "../node_modules/.prisma/postgres/index.js";
import { resolve } from "node:path";

if (!/^postgres(ql)?:/.test(process.env.DATABASE_URL || "")) {
  throw new Error("Set DATABASE_URL to the destination PostgreSQL database.");
}
const source = new DatabaseSync(resolve(process.argv[2] || "prisma/local.db"), { readOnly: true });
const prisma = new PrismaClient();
const tables = [
  ["Drug", "drug"],
  ["RashType", "rashType"],
  ["RashTerminology", "rashTerminology"],
  ["drug_rash_associations", "drugRashAssociation"],
  ["skin_interaction_rules", "skinInteractionRule"],
];

try {
  const data = tables.map(([table, model]) => ({
    table, model,
    rows: source.prepare(`SELECT * FROM "${table}"`).all().map((row) => {
      const converted = { ...row };
      for (const key of ["createdAt", "updatedAt", "drugStartDate", "rashOnsetDate"]) {
        if (converted[key] != null) converted[key] = new Date(converted[key]);
      }
      if (model === "drugRashAssociation") {
        converted.documentedProbabilityLabel = converted.documented_probability_label;
        converted.baseProbabilityScore = converted.base_probability_score;
        delete converted.documented_probability_label;
        delete converted.base_probability_score;
      }
      return converted;
    }),
  }));
  await prisma.$transaction(async (transaction) => {
    for (const { model } of data) {
      if (await transaction[model].count()) {
        throw new Error("Destination contains records. Import requires an empty database.");
      }
    }
    for (const { model, rows } of data) {
      for (const row of rows) await transaction[model].create({ data: row });
    }
  }, { timeout: 120000 });
  for (const { table, rows } of data) console.log(`${table}: imported ${rows.length} records`);
} finally {
  source.close();
  await prisma.$disconnect();
}
