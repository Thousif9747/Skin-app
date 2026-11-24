import { Router } from "express";
import { FEATURE_GROUPS, ALL_FEATURES } from "../utils/clinicalFeatures.js";

/**
 * Serves the canonical clinical feature vocabulary so the UI and the seed data
 * can never drift apart.
 */
export function router() {
  const r = Router();

  r.get("/", (req, res) => {
    res.json({ groups: FEATURE_GROUPS, all: ALL_FEATURES });
  });

  return r;
}
