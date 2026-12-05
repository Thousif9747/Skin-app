import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { router as drugRoutes } from "./routes/drugs.js";
import { router as rashTypeRoutes } from "./routes/rashTypes.js";
import { router as associationRoutes } from "./routes/associations.js";
import { router as assessRouter } from "./routes/assess.js";
import { router as assessMultiRouter } from "./routes/assessMulti.js";
import { router as pairRouter } from "./routes/pair.js";
import { createAuth } from "./routes/auth.js";
import { router as caseRoutes } from "./routes/cases.js";
import { router as clinicalFeatureRoutes } from "./routes/clinicalFeatures.js";
import { router as drugPatternRoutes } from "./routes/drugPatterns.js";

dotenv.config({ path: [".env.neon", ".env"] });

// Dynamic bare-specifier import, deliberately AFTER dotenv has run:
// 1. Prisma's generated client loads .env at import time and would otherwise
//    pick the local sqlite DATABASE_URL over .env.neon.
// 2. A relative-path import into node_modules gets bundled by Vercel into ESM
//    output, where the generated client's __dirname breaks ("__dirname is
//    not defined"). The bare "@prisma/client" specifier is externalized and
//    traced as a normal dependency, preserving the CJS generated client.
// The standard generated client is Postgres (see prisma/postgres/schema.prisma
// output + the generate:postgres build step).
const { PrismaClient } = await import("@prisma/client");

const app = express();
const prisma = new PrismaClient();
const auth = createAuth(prisma, process.env.NEON_AUTH_URL);

app.use(cors());
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

app.use("/api/drugs", drugRoutes(prisma));
app.use("/api/rash-types", rashTypeRoutes(prisma, auth));
app.use("/api/associations", associationRoutes(prisma, auth));
app.use("/api/assess", assessRouter(prisma));
app.use("/api/assess-multi", assessMultiRouter(prisma));
app.use("/api/pair", pairRouter(prisma));
app.use("/api/auth", auth.router);
app.use("/api/cases", caseRoutes(prisma));
app.use("/api/clinical-features", clinicalFeatureRoutes());
app.use("/api/drug-patterns", drugPatternRoutes(prisma));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../../client/dist");

// Local / single-process mode serves the built client from the same Express
// app. On Vercel the client is a separate service and only /api/* reaches this
// server, so serve static files only when the build output actually exists.
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

const PORT = process.env.PORT || 3001;

async function main() {
  await prisma.$connect();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Drug Rash Server running on port ${PORT}`);
  });
}

// Only open a port when this file is run directly (local dev / Render / Docker).
// On Vercel the same Express app is imported by the serverless handler, which
// must not start its own listener.
const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

export { app, prisma };
export default app;
