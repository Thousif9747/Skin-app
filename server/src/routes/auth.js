import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export function router(prisma) {
  const r = Router();

  r.post("/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) return res.status(401).json({ error: "Invalid credentials" });

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) return res.status(401).json({ error: "Invalid credentials" });

      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: "24h" });
      res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  r.post("/register", async (req, res) => {
    try {
      const { email, password, role } = req.body;
      const hashed = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: { email, password: hashed, role: role || "VIEWER" },
      });
      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: "24h" });
      res.status(201).json({ token, user: { id: user.id, email: user.email, role: user.role } });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  return r;
}
