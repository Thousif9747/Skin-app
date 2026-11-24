import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";
import { router as drugRoutes } from "./routes/drugs.js";
import { router as rashTypeRoutes } from "./routes/rashTypes.js";
import { router as associationRoutes } from "./routes/associations.js";
import { router as assessRouter } from "./routes/assess.js";
import { router as assessMultiRouter } from "./routes/assessMulti.js";
import { router as pairRouter } from "./routes/pair.js";
import { router as authRouter } from "./routes/auth.js";
import { router as caseRoutes } from "./routes/cases.js";
import { router as clinicalFeatureRoutes } from "./routes/clinicalFeatures.js";
import { router as drugPatternRoutes } from "./routes/drugPatterns.js";

dotenv.config();

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

app.use("/api/drugs", drugRoutes(prisma));
app.use("/api/rash-types", rashTypeRoutes(prisma));
app.use("/api/associations", associationRoutes(prisma));
app.use("/api/assess", assessRouter(prisma));
app.use("/api/assess-multi", assessMultiRouter(prisma));
app.use("/api/pair", pairRouter(prisma));
app.use("/api/auth", authRouter(prisma));
app.use("/api/cases", caseRoutes(prisma));
app.use("/api/clinical-features", clinicalFeatureRoutes());
app.use("/api/drug-patterns", drugPatternRoutes(prisma));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../../client/dist");

app.use(express.static(clientDist));
app.get("*", (req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

const PORT = process.env.PORT || 3001;

async function main() {
  await prisma.$connect();
  app.listen(PORT, () => {
    console.log(`Drug Rash Server running on port ${PORT}`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

export { app, prisma };
