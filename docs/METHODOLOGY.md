# Methodology: Source and Derivation of the Causality Probability

**System:** Drug-Induced Cutaneous Rash Probability App
**Purpose:** To document exactly where the reported probability comes from, so that
any result can be traced back to a specific, reviewable record and a fixed set of
published rules.

**Status:** Decision-support only. Not a diagnostic device.

---

## 1. Executive summary

The probability shown by the system is **not** a prediction, a machine-learning
output, or an inference drawn by the software. It is a **deterministic
transformation of a record that a clinician has authored**, adjusted by two
rules that depend only on data the user entered.

For any given result there are exactly four inputs:

| # | Input | Source |
|---|-------|--------|
| 1 | A stored drug–rash association record | Local knowledge base, authored by the user |
| 2 | Latency (interval between drug start and rash onset) | Computed by the system from two dates the user entered |
| 3 | Systemic clinical features present | Checkboxes the user ticked |
| 4 | The onset window and expected features stored in record 1 | Local knowledge base |

No other source contributes to the number. In particular, **no external service
contributes any part of the probability.** External terminology services are used
only to suggest a standard name for the rash morphology the user typed; they have
no influence on the score.

---

## 2. Data sources and their authority

### 2.1 Authoritative — the local knowledge base

This is the only source that can produce a probability.

Current contents:

| Table | Records |
|---|---|
| `drugs` | 48 |
| `rash_types` (curated, reviewed) | 23 |
| `drug_rash_associations` | 64 |
| `rash_terminology` (search seeds, not scored) | 178 |

Every association record carries these fields, each authored by a clinician:

| Field | Meaning | Example |
|---|---|---|
| `documentedProbabilityLabel` | The clinician's prior belief before seeing this patient | `Probable` |
| `baseProbabilityScore` | The clinician's weight for that association, 0–10 | `8` |
| `typicalOnsetMinDays` / `MaxDays` | The interval in which this reaction usually appears | `7` / `42` |
| `systemicFeaturesExpected` | Features expected to accompany this reaction | `fever, lymphadenopathy, eosinophilia, increased liver enzymes` |
| `rashDetails`, `furtherInvestigation` | Narrative clinical guidance | — |
| `references` | Literature citations | PMID 20010267 |

**This is the evidentiary basis of the whole system.** When a direct record
exists for a drug + morphology pair it is always used. If no record exists, the
system derives a **class-based estimate** from documented records for other drugs
in the same class (see §3.6). This estimate is clearly labelled in the UI, the
PDF and the API as `isInferred: true`; it is never presented as a documented
association.

### 2.2 Supporting — terminology seeds

The `rash_terminology` table holds 178 dermatological morphology terms with their
synonyms, imported from a curated CSV. **These do not generate probability.** They
serve only to normalise free-text input, so that a clinician describing a rash in
ordinary language reaches the correct record.

Of the 178, **90 are mapped** to a curated `rash_type`, and for **72** of those the
mapped type has at least one drug association and can therefore produce a score.
The remaining 88 are searchable but will always return *"not documented"*.

All 178 were supplied with `verified_for_drug_association = False`. Unverified
terms are visibly labelled **"unverified"** in the interface and can never
silently enter the causality rules.

### 2.3 Non-contributory — external terminology (optional)

An optional BioPortal connection (default ontologies NCIT, FMA, RxNorm) can supply
a standard term name and code for a morphology the user typed that matches neither
the knowledge base nor the terminology seeds.

**This service is consulted only when the local terminology match scores below
85%. It contributes a name and a code, and nothing else.** A morphology resolved
this way always yields *"Unknown / Not established"*, because no association
record can exist for a term the knowledge base has never seen.

BioPortal is a terminology service. It holds **no drug–adverse-effect
relationships** and cannot express causality. It is not a source of probability
under any circumstances.

---

## 3. The derivation algorithm

Implemented in `server/src/utils/scoringEngine.js`. It is a pure function with no
database access, and it is the only place probability is computed.

### 3.1 Level scale

```
index 0  Certain        ← highest confidence
index 1  Probable
index 2  Possible
index 3  Unlikely
index 4  Unrelated      ← lowest
```

Lower index = higher probability.

### 3.2 Step 1 — Establish the baseline

```
level = indexOf(record.documentedProbabilityLabel)
```

The clinician's stored label becomes the starting point. This is the entire
content of the knowledge base's opinion about that drug–rash pairing. If the
stored label is missing or unrecognised, the baseline defaults to `Possible`
(index 2).

### 3.3 Step 2 — Chronology adjustment

```
latency_days = round((rash_onset_date − drug_start_date) / 1 day)

if latency_days within [typicalOnsetMinDays, typicalOnsetMaxDays]:
    no adjustment
else:
    level = level + 1        (capped at 4)
```

Rationale: a reaction that appears outside its documented onset window is less
likely to be attributable to that drug. The adjustment is a **single level** —
one step down, never more — so that a well-documented, strongly supported
association cannot be erased by a single timing discrepancy.

### 3.4 Step 3 — Systemic feature adjustment

Expected features are read from the record and compared with the features the
user ticked. Matching is **alias-aware**: an expected feature is satisfied if any
of its accepted equivalents is present (e.g. the legacy term `facial edema` is
satisfied by `edema`). This exists so that records written before the controlled
vocabulary was introduced do not silently fail to match.

```
if expected features are defined:
    if NO expected feature is satisfied:
        level = level + 1                  (one step down)

    elif ALL expected features are satisfied:
        level = level − 1                  (one step up)

    else (partial match):
        no adjustment
else:
    no adjustment
```

The rationale for requiring **all** expected features before upgrading is
conservative by design: partial agreement is common by chance in a drug-exposed
patient, whereas complete agreement with a documented syndrome is meaningful
evidence.

### 3.5 Step 4 — Convert the level to a numeric score

```
multiplier = (5 − 1 − level) / (5 − 1)
score      = round(baseProbabilityScore × multiplier, 2)
```

| Level | Multiplier | Effect on score |
|---|---|---|
| Certain (0) | 1.00 | full base score retained |
| Probable (1) | 0.75 | 75% of base |
| Possible (2) | 0.50 | 50% of base |
| Unlikely (3) | 0.25 | 25% of base |
| Unrelated (4) | 0.00 | zero |

The base score is **never increased** above the clinician's stored value. An
upgrade can restore the base score but cannot exceed it. This means the output
can never be more confident than the underlying knowledge-base record.

### 3.6 No-record branch — class-based estimate

If no association exists for the drug + morphology pair, `classPriors.js`
builds a synthetic record from the knowledge base:

1. Look for documented pairs of **the same drug class + same morphology**;
   use their modal label, mean base score, onset-window envelope and the union
   of their expected systemic features.
2. Otherwise use documented pairs of the **same class, other morphologies**.
3. Otherwise use a broad reference prior.

That synthetic record is scored with the **same rules as a documented pair**,
so timing and systemic features still adjust the result. The response is marked:

```
isDocumented    = false
isInferred      = true
evidenceBasis   = "<how the estimate was derived>"
probabilityLabel / probabilityScore = calculated estimate
```

Absence of a record is still **not evidence against causation**. Every inferred
result is labelled as an estimate, is not clinically validated, and is flagged
for clinician review. A true "Unknown / Not established" with score 0 is only
returned when neither a drug nor a morphology can be resolved at all.

---

## 4. Worked examples

### Example 1 — Upgrade path

**Input**

| Field | Value |
|---|---|
| Drug | Allopurinol |
| Morphology | `stevens johnson syndrome` → resolves to *SJS / TEN spectrum* |
| Features ticked | fever, mucosal involvement, eosinophilia |
| Drug start | 2026-09-01 |
| Rash onset | 2026-09-15 |

**Stored record:** label `Certain`, base score `9`, window `7–42 days`,
expected `fever, mucosal involvement, eosinophilia`

**Derivation**

| Step | Value |
|---|---|
| Baseline | `Certain` (level 0) |
| Latency | 14 days → inside 7–42 → no adjustment |
| Systemic | 3 of 3 expected satisfied → **level − 1** (already at ceiling) |
| Final level | 0 — `Certain` |
| Multiplier | 1.00 |
| **Result** | **`Certain`, 9 / 9** |

### Example 2 — Downgrade path

**Input**

| Field | Value |
|---|---|
| Drug | Captopril |
| Morphology | `lichenoid eruption` |
| Features ticked | none |
| Drug start | 2026-09-01 |
| Rash onset | 2026-11-20 |

**Stored record:** label `Probable`, base score `6`, window `7–28 days`,
no expected features defined

**Derivation**

| Step | Value |
|---|---|
| Baseline | `Probable` (level 1) |
| Latency | 80 days → outside 7–28 → **level + 1** → 2 |
| Systemic | none defined → no adjustment |
| Final level | 2 — `Possible` |
| Multiplier | 0.50 |
| **Result** | **`Possible`, 3 / 6** |

### Example 3 — Undocumented pair

**Input:** Amoxicillin + *Pityriasis rosea-like eruption* (no association record)

**Derivation:** no record located → **branch at 3.6**

**Result:** `Unknown / Not established`, no score.

---

## 5. Traceability

Every assessment produces a permanent record (`cases` table) containing the inputs,
the computed result in full, and the resolution of any free-text morphology:

| Field | Content |
|---|---|
| `drugId`, `rashTypeId` | what was assessed |
| `systemicSymptoms` | what was ticked |
| `durationDays`, `drugStartDate`, `rashOnsetDate` | timing inputs |
| `latencyDays` | computed interval |
| `computedResult` | complete output including both narrative notes |
| `resolution` | entered text → resolved term → matching method |
| `createdAt` | timestamp |

The `resolution` block answers, for any result: *what did the clinician type, what
standard term was it matched to, and by what method.* The four possible matching
methods are `direct-selection`, `curated-term-after-search`, `unmatched-free-text`,
and `synonym-match`.

Knowledge-base records additionally carry `createdAt` and `updatedAt`.

---

## 6. What the system does **not** do

Stated explicitly because these are the common misreadings:

- It does **not** diagnose.
- It does **not** infer causality from patient data. It does no learning, no
  statistical modelling, and no natural-language inference.
- It does **not** consult external drug–adverse-effect data. No external source
  participates in the score.
- It does **not** present a class-based estimate as a documented association, and
  does not treat absence of a record as evidence against causation.
- It does **not** replace clinical judgement, and is not a substitute for
  examination, history-taking, or investigation.

---

## 7. Known limitations

| Limitation | Effect |
|---|---|
| Onset windows are ranges, not distributions | A latency one day outside the window is penalised identically to one 30 days outside |
| Upgrade and downgrade are each capped at one level | Cannot correct a badly wrong stored record; that requires editing the record |
| Drug dose, route, renal and hepatic function are not captured | Clinically material — e.g. allopurinol risk rises in renal impairment |
| Dechallenge / rechallenge is not recorded | The strongest single causal criterion is not represented |
| Concurrent drugs are not considered | Polypharmacy is a common confounder |
| Patient age, sex and HLA status are not captured | Relevant to several reactions |
| Reference dataset is not clinician-verified | New records carry an explicit "pending review" flag and must be validated before clinical use |

**The system implements a labelled rule set, not a validated formal scale.**
It is not currently equivalent to Naranjo, WHO-UMC, or the Bradford criteria, and
its output should not be described as such. Adoption of a formal instrument, with
dechallenge/rechallenge captured, is the recommended next development.

---

## 8. Data provenance summary

| Element | Provenance | Review status |
|---|---|---|
| Drug–rash associations (64) | Assembled from standard textbook drug-allergy knowledge | **Not clinician-verified.** Flagged "pending review" |
| Onset windows | Literature ranges, approximate | Not clinician-verified |
| Morphology terms + synonyms (178) | Client-supplied CSV | Client-supplied, marked unverified for causality |
| Drug names and classes (48) | Standard international nomenclature | Brand names illustrative |
| Class-based estimates (§3.6) | Aggregated from the 64 documented pairs above | Unverified — always labelled as estimates |
| Expected systemic features (11 options) | Client-directed vocabulary | Client-approved |
| Scoring rules (§3) | Fixed rules, no data dependence | Deterministic, unit-tested by worked example |
| External terminology | BioPortal (NCIT, FMA, RxNorm) | Terminology only — no effect on probability |

---

## 9. Verification

The behaviour described in §3 can be reproduced by any reviewer:

| Scenario | Expected output |
|---|---|
| Allopurinol + SJS/TEN, latency 14 d, all 3 features present | `Certain`, 9 / 9 |
| Captopril + Lichenoid, latency 80 d (window 7–28) | `Possible`, 3 / 6 |
| Allopurinol + DRESS, latency 19 d, 3 of 4 features | `Probable`, 6 / 8 |
| Any drug + morphology with no record | `Unknown / Not established`, no score |

The calculation is a pure function of the stored record and the entered data. Given
identical inputs it always produces identical output.

---

*Prepared for clinical governance review. All figures reflect the database state
at the time of writing and should be re-verified against the live system.*
