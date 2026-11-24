# Data Provenance: Drug–Drug Interaction Source

**System:** Drug-Induced Cutaneous Rash Probability App
**Component:** Drug–drug interaction checker (multi-drug assessment)
**Purpose:** To document, completely and verifiably, where interaction data comes
from, what it contains, what it does not contain, and what it may not be used for.

---

## 1. Source identification

| Attribute | Value |
|---|---|
| **Service** | openFDA drug product labelling API |
| **Endpoint** | `https://api.fda.gov/drug/label.json` |
| **Field consumed** | `drug_interactions` |
| **Underlying dataset** | FDA Structured Product Labeling (SPL) |
| **Submitter** | Drug manufacturers and distributors |
| **Regulatory reference** | 21 CFR Part 207 (drug labelling submissions) |
| **API key required** | No |
| **Cost** | Free |
| **Documentation** | https://open.fda.gov/apis/drug/label/ |
| **Update frequency** | Weekly |
| **Coverage period** | Predominantly June 2009 to present |

The SPL is the machine-readable form of the prescribing information that
manufacturers are legally required to submit to the FDA. It is a **regulatory
filing**, not a consumer or editorial product.

---

## 2. What is actually read

Only the `drug_interactions` element of each retrieved label. This corresponds to
**Section 7, "Drug Interactions", of the US Prescribing Information**.

Typical content, quoted from a real response used by this system:

> "7 DRUG INTERACTIONS The following drugs may increase the risk of serious skin
> reactions: bendamustine, thiazide diuretics, ampicillin and amoxicillin.
> ( 7.1 ) Capecitabine: Avoid concomitant use. ( 7.2 ) Mercaptopurine or
> Azathioprine: Reduce mercaptopurine or azathioprine dose…"

The system performs **no interpretation beyond string matching**. It does not
infer, infer severity, or infer clinical significance. Any clinical reading of a
flagged pair is the reader's own.

---

## 3. Derivation of a flagged pair

A drug pair is reported only if **all** of the following hold:

1. Both drugs have a retrievable label with a `drug_interactions` block.
2. The text of one drug's interaction section mentions the other — either by
   generic name, brand name, **or drug-class term**.
3. The combined text also contains at least one cutaneous term from a fixed
   vocabulary.

The third step is the app-specific filter. The source data contains all drug-drug
interactions; this application deliberately discards any pair whose supporting
text does not mention a skin reaction. **This narrows output deliberately.**

### 3.1 Class-term matching

FDA labels describe interactions by drug **class** far more often than by specific
product. The allopurinol label says *"thiazide diuretics"* — it never writes
"hydrochlorothiazide". A name-only matcher therefore misses the majority of real
pairs.

The system therefore expands each drug to the phrases a label is likely to use:

| Drug | Phrases searched |
|---|---|
| Hydrochlorothiazide | `hydrochlorothiazide`, `thiazide` |
| Ibuprofen | `ibuprofen`, `nsaids`, `nonsteroidal anti-inflammatory` |
| Amoxicillin | `amoxicillin`, `aminopenicillin`, `penicillin`, `beta-lactam` |
| Lamotrigine | `lamotrigine`, `anticonvulsant`, `antiepileptic` |
| Isotretinoin | `isotretinoin`, `retinoid`, `vitamin a derivative` |

Every match is labelled in the output as either **`named`** (exact generic or brand
name) or **`class`** (class term), so the user can weight the evidence.

### 3.2 Cutaneous filter vocabulary

`skin reaction`, `cutaneous`, `rash`, `dermatitis`, `hypersensitivity`,
`stevens-johnson`, `toxic epidermal`, `exanthem`, `exanthematous`, `urticaria`,
`hives`, `angioedema`, `pruritus`, `bullous`, `photosensitiv`, `alopecia`,
`pigment`, `mucosa`, `mucosal`, `anaphylax`, `allergic`

---

## 4. Measured coverage

Measured empirically against all 48 drugs in the knowledge base. These figures are
reproducible using the procedure in §8.

| Measure | Count | % |
|---|---|---|
| Drugs in knowledge base | 48 | 100% |
| Found in openFDA | 42 | 88% |
| Have a `drug_interactions` block | 33 | 69% |
| **…and mention a skin reaction** | **7** | **15%** |

### 4.1 Drugs with skin-relevant interaction wording (7)

| Drug | Interaction text length |
|---|---|
| Allopurinol | 5,875 chars |
| Amoxicillin | 2,566 chars |
| Ampicillin | 899 chars |
| Enalapril | 4,483 chars |
| Hydrochlorothiazide | 6,636 chars |
| Lisinopril | 6,636 chars |
| Valproate | 13,834 chars |

### 4.2 Drugs with interaction data but no skin wording (26)

Amiodarone, Captopril, Carbamazepine, Cefaclor, Ciprofloxacin, Clindamycin,
Codeine, Doxycycline, Furosemide, Hydroxychloroquine, Isotretinoin, Lamotrigine,
Lithium, Methotrexate, Metronidazole, Minocycline, Morphine, Naproxen, Nevirapine,
Nitrofurantoin, Oxcarbazepine, Phenobarbital, Phenytoin, Sulfamethoxazole,
Vancomycin, Warfarin

These have genuine, retrievable interaction data. It is simply not about
cutaneous reactions, so this app does not surface it.

### 4.3 Drugs yielding no data at all (15)

**No US label match (6)** — the name used in US labelling differs from the name in
our database:

| Our name | Likely US label name |
|---|---|
| Paracetamol | **Acetaminophen** |
| Co-trimoxazole | Sulfamethoxazole / trimethoprim |
| Amoxicillin-clavulanate | Amoxicillin (clavulanate is a component) |
| Cefalexin | Cephalexin (spelling) |
| Flucloxacillin | Not marketed in the US |
| Ciclosporin | Cyclosporine (spelling) |

**Label exists but has no interactions section (9)** — OTC and older labels
frequently omit it:

Aspirin, Ibuprofen, Diclofenac, Omeprazole, Prednisolone, Rifampicin,
Ceftriaxone, Chloroquine, Chlorpromazine

---

## 5. ⚠️ Source-disclaimed limitations

The following are **FDA's own disclaimers**, reproduced from the official API
documentation. They constrain how this feature may be presented or relied upon.

> "Do not rely on openFDA to make decisions regarding medical care."

> "The drug labeling and other information has been reformatted to make it easier
> to read but its content has neither been altered nor verified by FDA."

> "The drug labeling provided in this API may not be the labeling on currently
> distributed products or identical to the labeling that is approved."

> "Most OTC drugs are not reviewed and approved by FDA; however, they may be
> marketed if they comply with applicable regulations and policies described in
> monographs."

> The labelling "is a 'living document' that changes over time to reflect increased
> knowledge about the safety and effectiveness of the drug."

**Consequence for this application:** the interaction panel must never be
presented as a verified or exhaustive interaction check. It is a screen against a
subset of regulatory filings, with known blind spots (§4.3) and a source that
explicitly disclaims medical-decision use.

---

## 6. Safety behaviour built into the UI

Because of §5, the panel distinguishes three states. These are never conflated.

| State | User-visible message |
|---|---|
| Data retrieved, no interaction | "No interactions found in FDA labelling… **this is not evidence that the combination is safe.**" |
| Partial coverage | Coverage percentage shown, with the note that some products (notably OTC) carry no interaction section |
| Service unreachable | ⚠️ "**Interaction check unavailable**" — explicitly "NOT a finding of no interactions" |

An earlier build silently reported "no interactions found" when the fetch had
failed. That conflation was treated as a defect and is now structurally
impossible.

---

## 7. What this source is not

| Not included | Consequence |
|---|---|
| DrugBank | No mechanism, CYP, or transporter detail |
| First Databank / Medi-Span / Multum | No editorial severity grading |
| CredibleMeds / ONCHigh | No QT-prolongation risk detection |
| Medscape-class editorial review | No human-curated significance ranking |
| Non-US products | UK/INN names and non-US-only drugs absent |
| Unapproved / homeopathic / medical gas products | Present in openFDA, not evaluated by FDA — not filtered by this app, and must be read with care |
| Interaction *severity* | Not present in the source. The severity shown ("moderate"/"low") is this app's own heuristic based on presence of skin wording, **not** a source attribute |

---

## 8. Reproducing the coverage figures

The figures in §4 were obtained by issuing, for each of the 48 drugs in the
knowledge base:

    GET https://api.fda.gov/drug/label.json
        ?search=openfda.generic_name:"<genericName>"
        &limit=1

and inspecting whether `results[0].drug_interactions` is present, and whether its
text matches the cutaneous vocabulary in §3.2.

The same procedure can be run for any drug name at any time. Note that responses
are cached for 24 hours in the application; restarting the server clears the cache.

**Failure handling:** network failures are never cached, so a transient outage
cannot permanently disable the feature. Failures surface as the "unavailable"
state described in §6.

---

## 9. Caching behaviour

- Label text cached **in memory only**, per drug name, **24 hours**.
- Negative results are **never cached** — a transient failure must not disable the
  feature for the life of the process.
- Nothing is written to the database. Interaction data is not persisted, so the
  knowledge base never mixes regulatory filing text with clinician-authored
  content.

---

## 10. Alternatives considered

| Source | Rejected because |
|---|---|
| **NIH RxNav interaction API** | **Permanently discontinued 2 January 2024.** Endpoints return HTTP 404. It was fed by ONCHigh and DrugBank. Verified non-functional before rejection. |
| OpenFDA `drug/interaction.json` | Endpoint does not exist (HTTP 404). |
| DrugBank API | Commercial licence required. |
| First Databank / Medi-Span | Commercial licence required. |
| Commercial all-drug DDI subscription | Cost prohibitive for a single-clinician tool. |

openFDA was selected as the only free, official, no-key, machine-readable source
that carries FDA-approved interaction wording.

---

## 11. Outstanding work

| Item | Status |
|---|---|
| Drug name aliases (paracetamol → acetaminophen, cefalexin → cephalexin, ciclosporin → cyclosporine, co-trimoxazole → sulfamethoxazole) | **Not implemented.** Would recover ~4 of the 6 unmatched drugs. |
| Brand-name fallback when generic name misses | Not implemented |
| Filtering of unapproved / homeopathic product entries | Not implemented |
| Periodic re-measurement of coverage after label updates | Not automated |

---

## 12. Summary statement for reviewers

> Interaction data in this application is derived exclusively from the
> `drug_interactions` section of FDA Structured Product Labeling records retrieved
> from openFDA. It covers 88% of the drugs in the knowledge base by label presence,
> 69% by having interaction content, and 15% by containing skin-reaction wording.
> It is a screening aid against regulatory filings only. It is not a substitute for
> a licensed interaction database, and FDA explicitly states the data should not be
> relied upon to make decisions regarding medical care. Absence of a flag is not
> evidence of safety.

---

*Figures in §4 were measured on the live API and reflect label content at that
time. Label data is updated weekly upstream and is a 'living document'; re-measure
before relying on these figures in an audit.*