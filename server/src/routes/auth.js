import { Router } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";

export function createAuth(prisma, authUrl) {
  const issuer = authUrl && new URL(authUrl).origin;
  const jwks = authUrl && createRemoteJWKSet(new URL(`${authUrl.replace(/\/$/, "")}/.well-known/jwks.json`));

  async function requireUser(req, res, next) {
    if (!jwks) return res.status(503).json({ error: "Authentication is unavailable." });
    const token = req.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: "Sign in to continue." });

    let subject;
    try {
      const { payload } = await jwtVerify(token, jwks, {
        issuer,
        audience: issuer,
        algorithms: ["EdDSA"],
        requiredClaims: ["sub", "exp"],
      });
      subject = payload.sub;
    } catch {
      return res.status(401).json({ error: "Invalid or expired session." });
    }

    try {
      const [user] = await prisma.$queryRaw`
        SELECT id, email, name, role FROM neon_auth."user"
        WHERE id = CAST(${subject} AS uuid)
          AND ("banned" IS NOT TRUE OR "banExpires" <= CURRENT_TIMESTAMP)
      `;
      if (!user) return res.status(401).json({ error: "Account unavailable." });
      req.user = { ...user, role: user.role?.split(",").includes("admin") ? "ADMIN" : "VIEWER" };
      next();
    } catch {
      return res.status(503).json({ error: "Authentication is unavailable." });
    }
  }

  function requireAdmin(req, res, next) {
    if (req.user.role !== "ADMIN") return res.status(403).json({ error: "Forbidden" });
    next();
  }

  const router = Router();
  router.get("/session", requireUser, (req, res) => res.json({ user: req.user }));
  router.use((_req, res) => res.status(404).json({ error: "Authentication route not found." }));
  return { router, requireUser, requireAdmin };
}
