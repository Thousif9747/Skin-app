import fs from "fs";
const env = fs.readFileSync(".env.neon", "utf8");
process.env.DATABASE_URL = env.match(/DATABASE_URL="([^"]+)"/)[1];
const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();
try {
  const cols = await prisma.$queryRaw`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = 'neon_auth' AND table_name = 'user'
    ORDER BY ordinal_position`;
  console.log("neon_auth.user columns:", cols.map((c) => c.column_name).join(", "));
} catch (e) {
  console.log("COLUMNS QUERY ERROR:", e.message.split("\n").slice(0, 3).join(" | "));
}
try {
  const subject = "00000000-0000-0000-0000-000000000000";
  const user = await prisma.$queryRaw`
    SELECT id, email, name, role FROM neon_auth."user"
    WHERE id = CAST(${subject} AS uuid)
      AND ("banned" IS NOT TRUE OR "banExpires" <= CURRENT_TIMESTAMP)`;
  console.log("FIXED SESSION QUERY OK, rows:", user.length);
  const count = await prisma.$queryRaw`SELECT count(*)::int AS n FROM neon_auth."user"`;
  console.log("AUTH USERS COUNT:", count[0].n);
  const accounts = await prisma.$queryRaw`
    SELECT email, name, role, "emailVerified", "createdAt" FROM neon_auth."user" ORDER BY "createdAt"`;
  for (const a of accounts) {
    console.log(`ACCOUNT: ${a.email} | name=${a.name || "-"} | role=${a.role || "(none)"} | verified=${a.emailVerified} | created=${a.createdAt?.toISOString?.() || a.createdAt}`);
  }
} catch (e) {
  console.log("SESSION QUERY ERROR:", e.message.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 6).join(" | "));
}
await prisma.$disconnect();
