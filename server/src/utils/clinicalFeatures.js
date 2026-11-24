/**
 * Canonical clinical feature vocabulary.
 *
 * Single source of truth shared by the seed script and the frontend (served at
 * GET /api/clinical-features), so the terms a clinician can tick always match
 * the terms stored in `systemicFeaturesExpected`.
 *
 * Clinical features are presented in two groups but scored as ONE flat set,
 * because `systemic_features_expected` in the knowledge base does not
 * distinguish a bedside sign from a lab result.
 */

export const SYMPTOMS = [
  { value: "fever", label: "Fever" },
  { value: "mucosal involvement", label: "Mucosal involvement" },
  { value: "edema", label: "Edema" },
  { value: "tenderness", label: "Tenderness" },
  { value: "lymphadenopathy", label: "Lymphadenopathy" },
];

export const LAB_FINDINGS = [
  { value: "increased blood count", label: "Increased blood count" },
  { value: "eosinophilia", label: "Eosinophilia" },
  { value: "electrolyte imbalance", label: "Electrolyte imbalance" },
  { value: "increased liver enzymes", label: "Increased liver enzymes" },
  { value: "increased urea", label: "Increased urea" },
  { value: "increased creatinine", label: "Increased creatinine" },
];

export const ALL_FEATURES = [...SYMPTOMS, ...LAB_FINDINGS].map((f) => f.value);

export const FEATURE_GROUPS = [
  { key: "symptoms", label: "Symptoms", hint: "Clinical features observed on examination.", items: SYMPTOMS },
  { key: "labs", label: "Lab investigations", hint: "Relevant laboratory findings.", items: LAB_FINDINGS },
];

/**
 * Legacy -> current term aliases.
 *
 * Knowledge-base records created before the vocabulary changed still store
 * older wording. Rather than silently failing to match (which would downgrade
 * a correct case), an expected feature is satisfied when ANY of its
 * equivalents is present. Keep this list append-only.
 */
export const FEATURE_ALIASES = {
  "facial edema": ["edema", "facial edema"],
  "organ involvement (liver/kidney)": [
    "increased liver enzymes",
    "increased urea",
    "increased creatinine",
    "organ involvement (liver/kidney)",
  ],
  "organ involvement": ["increased liver enzymes", "increased urea", "increased creatinine", "organ involvement"],
  "renal involvement": ["increased urea", "increased creatinine", "renal involvement"],
  "hepatic involvement": ["increased liver enzymes", "hepatic involvement"],
  "eosinophilia": ["eosinophilia"],
  "rash": [],
  "swelling": ["edema"],
};

/** Accepted spellings for one expected-feature string. */
export function equivalentsFor(feature) {
  const f = String(feature || "").trim().toLowerCase();
  if (!f) return [];
  if (FEATURE_ALIASES[f]) return FEATURE_ALIASES[f];
  return [f];
}
