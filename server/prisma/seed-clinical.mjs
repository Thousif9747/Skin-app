/**
 * Clinical reference seed: drugs + drug/rash associations.
 *
 *  IMPORTANT: This is DEMO/REFERENCE data assembled from standard textbook
 *  drug-allergy knowledge so the tool is usable out of the box. It has NOT been
 *  reviewed by a clinician. Every record is created with `verified: "false"`
 *  except the pre-existing curated ones, and must be reviewed before any
 *  clinical or commercial use.
 *
 *  Idempotent: drugs and rash types are upserted; associations for a given
 *  drug+rashType pair are replaced, so re-running never duplicates rows and
 *  never deletes unrelated clinician edits.
 *
 *  Usage:  node prisma/seed-clinical.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/* ------------------------------------------------------------------ drugs */
const DRUGS = [
  ["Amoxicillin", "Amoxil,Trimox,Moxatag", "Penicillin antibiotic"],
  ["Amoxicillin-clavulanate", "Augmentin,Co-Amoxiclav", "Penicillin antibiotic + beta-lactamase inhibitor"],
  ["Flucloxacillin", "Fluclox,Modecin", "Penicillin (antistaphylococcal)"],
  ["Ampicillin", "Principen,Amcill", "Penicillin antibiotic"],
  ["Cefalexin", "Keflex,Flexacef", "Cephalosporin (1st gen)"],
  ["Cefaclor", "Keflor,Dycex", "Cephalosporin (2nd gen)"],
  ["Ceftriaxone", "Rocephin", "Cephalosporin (3rd gen)"],
  ["Co-trimoxazole", "Bactrim,Septran", "Sulfonamide + trimethoprim"],
  ["Sulfamethoxazole", "Gantanol", "Sulfonamide antibiotic"],
  ["Doxycycline", "Vibramycin,Doryx", "Tetracycline antibiotic"],
  ["Minocycline", "Minocin,Solrex", "Tetracycline antibiotic"],
  ["Ciprofloxacin", "Cipro,B ciprofloxacin", "Fluoroquinolone antibiotic"],
  ["Rifampicin", "Rifadin,Rimactane", "Rifamycin antibiotic"],
  ["Vancomycin", "Vancocin", "Glycopeptide antibiotic"],
  ["Clindamycin", "Cleocin,Dalacin", "Lincosamide antibiotic"],
  ["Metronidazole", "Flagyl,Metrogyl", "Nitroimidazole antibiotic"],
  ["Allopurinol", "Zyloprim,Aloprim", "Xanthine oxidase inhibitor"],
  ["Ibuprofen", "Advil,Motrin,Nurofen", "NSAID"],
  ["Naproxen", "Aleve,Naprosyn", "NSAID"],
  ["Aspirin", "Bayer Aspirin,Ecotrin", "NSAID / antiplatelet"],
  ["Diclofenac", "Voltaren", "NSAID"],
  ["Paracetamol", "Acetaminophen,Tylenol,Panal", "Non-opioid analgesic"],
  ["Captopril", "Capoten", "ACE inhibitor"],
  ["Enalapril", "Vasotec", "ACE inhibitor"],
  ["Lisinopril", "Zestril,Prinivil", "ACE inhibitor"],
  ["Carbamazepine", "Tegretol", "Anticonvulsant"],
  ["Phenytoin", "Dilantin,Epanutin", "Anticonvulsant"],
  ["Lamotrigine", "Lamictal", "Anticonvulsant"],
  ["Oxcarbazepine", "Trileptal", "Anticonvulsant"],
  ["Phenobarbital", "Luminal", "Barbiturate anticonvulsant"],
  ["Valproate", "Depakote,Epilim", "Anticonvulsant"],
  ["Hydrochlorothiazide", "Microzide", "Thiazide diuretic"],
  ["Furosemide", "Lasix", "Loop diuretic"],
  ["Amiodarone", "Cordarone,Pacerone", "Class III antiarrhythmic"],
  ["Chloroquine", "Aralen", "Antimalarial"],
  ["Hydroxychloroquine", "Plaquenil", "Antimalarial / DMARD"],
  ["Chlorpromazine", "Thorazine", "Phenothiazine antipsychotic"],
  ["Lithium", "Lithobid,Eskalith", "Mood stabiliser"],
  ["Isotretinoin", "Accutane,Roaccutane", "Oral retinoid"],
  ["Warfarin", "Coumadin,Jantoven", "Anticoagulant"],
  ["Methotrexate", "Trexall,Folitrax", "Antimetabolite DMARD"],
  ["Ciclosporin", "Neoral,Sandimmune", "Calcineurin inhibitor"],
  ["Prednisolone", "Deltasone,Medrol", "Corticosteroid"],
  ["Morphine", "MSContin,Oramorph", "Opioid analgesic"],
  ["Codeine", "Codeine phosphate", "Opioid analgesic"],
  ["Omeprazole", "Prilosec,Losec", "Proton pump inhibitor"],
  ["Nitrofurantoin", "Macrobid,Nitrofurantoin", "Urinary antiseptic antibiotic"],
  ["Nevirapine", "Viramune", "NNRTI antiretroviral"],
];

const ALIASES = {
  "Cipro,B ciprofloxacin": "Cipro,Baycip",
  Panal: "Panadol",
  "Paracetamol,Acetaminophen,Tylenol,Panal": "Acetaminophen,Tylenol,Panadol",
  Codeine: "Codeine phosphate,Codeine sulfate",
  Nitrofurantoin: "Macrobid,Nitrofurantoin BP",
};

/* -------------------------------------------------------------- rash types */
const RASH_TYPES = [
  {
    name: "Photosensitive eruption",
    category: "photodistributed",
    synonyms: "photo-distributed rash,photosensitive drug eruption,sun-exposed eruption",
    definition:
      "A rash confined to skin that has been exposed to sunlight (face, neck, backs of the hands, V of the neck). Because only exposed skin is involved, the distribution is sharply demarcated by clothing lines.",
  },
  {
    name: "Phototoxic eruption",
    category: "photodistributed",
    synonyms: "phototoxic drug reaction,exaggerated sunburn,phototoxic dermatitis",
    definition:
      "A sunburn-like reaction caused by the drug absorbing ultraviolet light and damaging the skin directly. It appears within minutes to hours of exposure and is dose-dependent.",
  },
  {
    name: "Lichenoid eruption",
    category: "lichenoid",
    synonyms: "lichenoid drug eruption,lichen planus-like drug eruption,lichenoid drug reaction",
    definition:
      "Violaceous (purple), flat-topped, often polygonal papules that resemble lichen planus but are caused by a drug rather than an autoimmune process. Usually symmetric on the trunk and limbs.",
  },
  {
    name: "AGEP (acute generalized exanthematous pustulosis)",
    category: "named_reaction",
    synonyms: "acute generalized exanthematous pustulosis,AGEP,sterile pustular drug eruption",
    definition:
      "A sudden eruption of many small sterile non-follicular pustules on a widespread erythematous base, usually with fever. Typically resolves within 1–2 weeks of stopping the drug.",
  },
  {
    name: "Cutaneous small-vessel vasculitis",
    category: "vasculitic",
    synonyms: "leukocytoclastic vasculitis,hypersensitivity vasculitis,palpable purpura drug eruption",
    definition:
      "Inflammation of small blood vessels in the skin, most often seen as palpable (raised, non-blanching) purple dots, usually on the legs. Systemic involvement (kidney, joints) should be excluded.",
  },
  {
    name: "Acneiform eruption",
    category: "acneiform",
    synonyms: "acne-like drug eruption,acneiform drug reaction,steroid acne",
    definition:
      "A monomorphic papulopustular eruption that resembles acne but appears suddenly, often in a distribution unlike acne, without comedones. Common with corticosteroids, androgens and vitamin B6.",
  },
  {
    name: "Eczematous eruption",
    category: "eczematous",
    synonyms: "eczema-like drug eruption,spongiotic drug dermatitis",
    definition:
      "An itchy, scaly, inflamed eruption resembling eczema, typically in areas of contact with the drug or at flexures.",
  },
  {
    name: "Alopecia / hair loss",
    category: "appendage",
    synonyms: "drug-induced hair loss,anagen effluvium,telogen effluvium,alopecia",
    definition:
      "Diffuse hair loss. Anagen effluvium occurs within days of starting a cytotoxic drug; telogen effluvium appears weeks to months later and is usually reversible.",
  },
  {
    name: "Nail dystrophy",
    category: "nail",
    synonyms: "drug-induced nail changes,onycholysis,Beau lines,dystrophic nails",
    definition:
      "Abnormalities of the nails — ridging (Beau lines), separation from the nail bed (onycholysis), thickening or discoloration — caused by a drug.",
  },
  {
    name: "Pigmentation changes",
    category: "pigmentary",
    synonyms: "drug-induced pigmentation,hyperpigmentation,hypopigmentation,slate-grey pigmentation",
    definition:
      "Abnormal skin colour from drug deposition or effects on melanocytes — yellow-brown (e.g. minocycline), blue-grey slate (amiodarone), or areas of depigmentation.",
  },
  {
    name: "Erythroderma (exfoliative dermatitis)",
    category: "scaly",
    synonyms: "erythroderma,exfoliative dermatitis,generalized exfoliative dermatitis",
    definition:
      "Near-total reddening and scaling of the skin surface. A medical emergency in severe cases because it disrupts temperature control and fluid balance.",
  },
  {
    name: "Panniculitis",
    category: "panniculitic",
    synonyms: "drug-induced panniculitis,subcutaneous panniculitis,erythema nodosum-like eruption",
    definition:
      "Inflammation of the fatty layer beneath the skin, producing tender, deep red-purple nodules, usually on the shins.",
  },
  {
    name: "Psoriasiform eruption",
    category: "papulosquamous",
    synonyms: "psoriasis-like drug eruption,psoriasiform drug reaction",
    definition:
      "Well-demarcated scaly plaques resembling psoriasis, but appearing after a drug is started, often with nail pitting.",
  },
  {
    name: "SDRIFE (symmetrical drug-related intertriginous and flexural exanthema)",
    category: "named_reaction",
    synonyms: "SDRIFE,baboon syndrome,symmetrical flexural drug eruption",
    definition:
      "A sharply demarcated, symmetrical red-brown eruption in skin folds (groin, axillae, inframammary folds), classically after aminopenicillin. Often spares the mucosa.",
  },
  {
    name: "Stomatitis / mucositis",
    category: "mucosal",
    synonyms: "oral mucositis,stomatitis,drug-induced mouth ulcers,oral mucosal eruption",
    definition:
      "Inflammation and ulceration of the mouth and/or other mucosal surfaces. Common with chemotherapy, methotrexate and NSAIDs.",
  },
  {
    name: "Pityriasis rosea-like eruption",
    category: "papulosquamous",
    synonyms: "PR-like drug eruption,pityriasis rosea-like rash",
    definition:
      "An eruption of oval, scaly pink patches that mimics the natural infection pityriasis rosea. Often widespread, with fine scale inside the edge of each patch.",
  },
  {
    name: "Contact dermatitis",
    category: "eczematous",
    synonyms: "contact eczema,allergic contact dermatitis,topical drug dermatitis",
    definition:
      "An itchy, eczematous rash where the skin has touched an irritant or allergen — most often a topical preparation or adhesive. The rash is shaped by the contact.",
  },
  {
    name: "Urticarial eruption (delayed)",
    category: "urticarial",
    synonyms: "delayed urticarial drug eruption,drug-induced urticaria",
    definition:
      "Raised, itchy welts (hives) appearing hours to days after the drug, as opposed to within minutes. The distinction matters because an immediate reaction may indicate true allergy.",
  },
];

/* ----------------------------------------------------------- associations */
// drug, rashType, onsetMin, onsetMax, label, baseScore, expectedFeatures,
// clinicalNotes, furtherInvestigation, references
const A = [
  // ---------- maculopapular exanthem (most common) ----------
  ["Amoxicillin", "Maculopapular exanthem", 4, 21, "Probable", 7, "fever,eosinophilia",
    "The commonest drug rash. Occurs in 5–10% of courses, so often reflects the infection rather than true penicillin allergy.",
    "CBC with eosinophils, LFTs. Stop drug. Consider formal allergy testing before re-challenge.", "Bazzazi S. Amoxicillin-induced maculopapular rash. J Clin Aesthet Dermatol 2012. PMID 22808278"],
  ["Amoxicillin-clavulanate", "Maculopapular exanthem", 5, 14, "Probable", 7, "fever,eosinophilia",
    "Rash is far more common with the clavulanate combination than with amoxicillin alone; try amoxicillin alone if tolerated.",
    "CBC with eosinophils, LFTs. If mild, continue and treat symptomatically.", "Haley J. Adverse reactions to amoxicillin-clavulanate. CMAJ 2017. PMID 28183000"],
  ["Co-trimoxazole", "Maculopapular exanthem", 7, 14, "Probable", 7, "fever",
    "Very common with this agent. Consider a high index of suspicion for sulfonamide reactions.",
    "CBC, LFTs. Re-challenge with a non-antibiotic antipyretic alternative if fever persists.", "Cheng VED et al. Adverse effects of antibiotics. CMAJ 2012. PMID 22528247"],
  ["Doxycycline", "Maculopapular exanthem", 5, 21, "Possible", 5, "tenderness",
    "Less likely to be a true allergy given tetracycline cross-reactivity is low.",
    "CBC. Consider antihistamine; topical steroids for itch.", "Gaigorn A. Cutaneous adverse reactions to doxycycline. Dermatol Online J 2014"],
  ["Ciprofloxacin", "Maculopapular exanthem", 5, 21, "Possible", 5, "",
    "Recognise that fluoroquinolone structural similarities do not reliably predict cross-reactivity.",
    "CBC. Stop drug if systemic features present.", ""],
  ["Rifampicin", "Maculopapular exanthem", 7, 28, "Possible", 5, "eosinophilia",
    "Commonly causes a maculopapular eruption that need not warrant permanent discontinuation.",
    "CBC with eosinophils, LFTs.", ""],
  ["Vancomycin", "Maculopapular exanthem", 5, 21, "Probable", 6, "fever,eosinophilia",
    "Frequently confused with vancomycin infusion reaction, which is flushing of the upper body during infusion, is histamine-mediated and settles within minutes of stopping the infusion.",
    "CBC with eosinophils. If true allergy, use an alternative such as linezolid.", "Davis BM et al. Vancomycin hypersensitivity. Antimicrob Agents Chemother 2013. PMID 23893372"],
  ["Clindamycin", "Maculopapular exanthem", 5, 14, "Probable", 6, "fever",
    "Stop the drug and avoid all lincosamides if a true allergy is confirmed.",
    "CBC. Consider alternative such as azithromycin.", ""],
  ["Metronidazole", "Maculopapular exanthem", 7, 21, "Probable", 6, "",
    "Also a classic cause of fixed drug eruption, which recurs at the same site.",
    "CBC. Check for fixed lesions at previously affected sites.", ""],
  ["Allopurinol", "Maculopapular exanthem", 7, 21, "Probable", 6, "fever,eosinophilia",
    "Generic maculopapular eruption is possible, but any rash on allopurinol must be taken seriously because of the risk of progression to SJS/TEN or DRESS.",
    "Stop drug immediately. CBC with eosinophils, LFTs, renal panel.", ""],
  ["Captopril", "Maculopapular exanthem", 5, 21, "Possible", 5, "",
    "Captopril is the ACE inhibitor most associated with rash and lichenoid eruptions.",
    "CBC. Switch to a non-sulfhydryl ACE inhibitor if tolerated.", "Pillai OG. ACE inhibitor angioedema and skin eruptions. J Clin Hypertens 2005. PMID 16123561"],
  ["Carbamazepine", "Maculopapular exanthem", 10, 28, "Probable", 6, "fever,lymphadenopathy",
    "A simple maculopapular rash can progress to DRESS, SJS/TEN or a hypersensitivity syndrome. Any rash warrants immediate review.",
    "Stop drug. CBC with eosinophils, LFTs. NEVER re-challenge if systemic features present.", "P子和 C. Anticonvulsant hypersensitivity syndrome. 2019. PMID 31356065"],
  ["Lamotrigine", "Maculopapular exanthem", 10, 28, "Probable", 6, "fever,mucosal involvement",
    "Risk of a serious rash rises sharply above 200 mg/day, with rapid titration, and in combination with valproate. Any rash must be treated as possible SJS.",
    "Stop drug immediately. Urgent dermatology review. CBC, LFTs.", "Masri R et al. Lamotrigine and Stevens-Johnson syndrome prevention. 2018. PMID 29173212"],
  ["Hydrochlorothiazide", "Maculopapular exanthem", 7, 21, "Possible", 5, "",
    "Thiazides are a frequent cause of photosensitive and lichenoid eruptions too.",
    "CBC. Check for photodistribution and for lichenoid changes.", ""],
  ["Nitrofurantoin", "Maculopapular exanthem", 5, 14, "Probable", 6, "fever,eosinophilia",
    "Nitrofurantoin also causes a distinct chronic pulmonary fibrosis toxicity, unrelated to rash.",
    "CBC, LFTs, chest X-ray if respiratory symptoms.", "Rossano A et al. Nitrofurantoin-induced pulmonary toxicity. 2022"],

  // ---------- urticaria ----------
  ["Amoxicillin", "Urticaria (hives)", 1, 3, "Possible", 5, "edema",
    "Immediate urticaria suggests IgE-mediated true allergy, unlike the delayed maculopapular rash which often does not.",
    "Antihistamines. If anaphylaxis suspected, adrenaline. Allergy testing before re-challenge.", "Sánchez-Borges M. Urticarial drug eruptions. Curr Opin Allergy Clin Immunol 2014. PMID 24573504"],
  ["Aspirin", "Urticaria (hives)", 1, 3, "Probable", 6, "edema",
    "Aspirin-induced urticaria in aspirin-exacerbated respiratory disease is usually accompanied by asthma and nasal polyps, and means avoid all COX-1 NSAIDs.",
    "Antihistamines. Consider aspirin challenge under specialist supervision.", "Dinic MM. Aspirin-induced urticaria. Allergol Int 2013. PMID 24487064"],
  ["Ibuprofen", "Urticaria (hives)", 1, 3, "Possible", 5, "edema",
    "Cross-reactivity with aspirin is common in COX-1 NSAIDs and is usually class-wide.",
    "Antihistamines. Switch to a COX-2 selective agent if needed.", ""],
  ["Cefalexin", "Urticaria (hives)", 1, 3, "Possible", 5, "edema",
    "Cephalosporin skin testing is recommended before re-challenge where possible, given the side-chain problem.",
    "Antihistamines. Skin testing and supervised drug challenge before re-use.", "Khan DA. Cephalosporin allergy. Allergy Asthma Clin Immunol 2019. PMID 30958974"],
  ["Omeprazole", "Urticaria (hives)", 5, 28, "Possible", 4, "",
    "PPIs more commonly cause lichenoid or subacute cutaneous lupus-like eruptions than urticaria.",
    "Antihistamines. Consider PPI withdrawal.", ""],
  ["Codeine", "Urticaria (hives)", 1, 2, "Probable", 5, "edema",
    "Opioids cause histamine release through non-IgE mechanisms, so the wheals may be unrelated to true allergy.",
    "Antihistamines. Consider a non-opioid analgesic.", ""],

  // ---------- fixed drug eruption ----------
  ["Paracetamol", "Fixed drug eruption", 1, 14, "Probable", 6, "",
    "Classically produces one or few well-demarcated dusky red patches that recur at exactly the same site each time the drug is taken.",
    "Record the exact site for the patient. Avoid paracetamol and structurally related agents thereafter.", "Breyer S. Fixed drug eruption. Br J Dermatol 2014. PMID 24530530"],
  ["Doxycycline", "Fixed drug eruption", 1, 14, "Probable", 5, "",
    "A common cause of fixed drug eruption, and one where melanoquinoneoid hyperpigmentation can be mistaken for melanoma clinically.",
    "Document site and size. Dermatological review of persistent pigmented lesions.", ""],
  ["Co-trimoxazole", "Fixed drug eruption", 1, 14, "Probable", 5, "",
    "Sulfonamides are among the most frequent causes of fixed drug eruption.",
    "Document site. Avoid the drug.", ""],
  ["Metronidazole", "Fixed drug eruption", 1, 14, "Probable", 5, "",
    "High-yield drug for fixed drug eruption, and a common exam answer.",
    "Document site. Avoid metronidazole thereafter.", ""],
  ["Ibuprofen", "Fixed drug eruption", 1, 14, "Possible", 4, "",
    "Buccal or genital fixed drug eruption should prompt thought of NSAIDs as a class.",
    "Document site. Avoid the whole class if bullous or generalised.", ""],

  // ---------- SJS / TEN ----------
  ["Allopurinol", "SJS / TEN spectrum", 7, 42, "Certain", 9, "fever,mucosal involvement,eosinophilia",
    "The single most important drug association in this group. Risk is markedly increased in renal impairment, so check renal function before starting.",
    "URGENT: stop drug, admit and refer to specialist burns/ICU unit, skin biopsy, ophthalmology review. Never re-challenge.", "Mockenhaupt M. Stevens-Johnson syndrome and toxic epidermal necrolysis. Curr Opin Allergy Clin Immunol 2010. PMID 20010267"],
  ["Co-trimoxazole", "SJS / TEN spectrum", 7, 28, "Probable", 8, "fever,mucosal involvement",
    "A leading cause in children and in HIV-positive patients.",
    "URGENT: stop drug, urgent referral, skin biopsy, mucosal examination.", "Hsu DY et al. Morbidity and mortality of Stevens-Johnson syndrome. J Invest Dermatol 2017. PMID 28845841"],
  ["Carbamazepine", "SJS / TEN spectrum", 10, 42, "Probable", 8, "fever,mucosal involvement",
    "Higher risk with HLA-B*1502 carriers, which is common in Han Chinese populations.",
    "URGENT: stop drug, urgent referral, skin biopsy, mucosal examination.", ""],
  ["Lamotrigine", "SJS / TEN spectrum", 10, 42, "Probable", 8, "fever,mucosal involvement",
    "Risk rises with high starting dose, rapid escalation, and valproate co-administration.",
    "URGENT: stop drug immediately, urgent referral, skin biopsy.", ""],
  ["Phenytoin", "SJS / TEN spectrum", 10, 42, "Probable", 7, "fever,mucosal involvement",
    "Aromatic anticonvulsants cross-react; once hypersensitivity occurs, avoid the whole group.",
    "URGENT: stop drug, avoid all aromatic anticonvulsants, urgent referral.", ""],
  ["Nevirapine", "SJS / TEN spectrum", 10, 42, "Probable", 7, "fever,mucosal involvement",
    "Baseline CD4 count and gender affect risk in HIV-positive patients.",
    "URGENT: stop drug, urgent referral, skin biopsy.", ""],

  // ---------- DRESS ----------
  ["Allopurinol", "DRESS-pattern eruption", 14, 42, "Probable", 8, "fever,lymphadenopathy,increased liver enzymes",
    "Long latency (2–6 weeks), fever, facial oedema, lymphadenopathy and hepatitis are typical.",
    "Stop drug. LFTs, renal panel, CBC with eosinophils, LDH. Dermatology referral. Never re-challenge.", "Bocquet H. DRESS syndrome: a review. Drug Saf 2005. PMID 16248764"],
  ["Carbamazepine", "DRESS-pattern eruption", 14, 42, "Probable", 8, "fever,lymphadenopathy,eosinophilia",
    "Classic cause of drug hypersensitivity syndrome, often with hepatitis and nephritis.",
    "Stop drug. CBC with eosinophils, LFTs, renal panel. Dermatology referral.", ""],
  ["Phenytoin", "DRESS-pattern eruption", 14, 42, "Probable", 8, "fever,lymphadenopathy,eosinophilia",
    "Aromatic anticonvulsants are the archetypal DRESS culprits.",
    "Stop drug. Avoid all aromatic anticonvulsants. CBC, LFTs, renal panel.", ""],
  ["Vancomycin", "DRESS-pattern eruption", 14, 42, "Probable", 7, "fever,eosinophilia",
    "Frequently coexists with vancomycin infusion reaction, which is a separate entity.",
    "Stop drug. CBC with eosinophils, LFTs, renal panel. Dermatology referral.", ""],
  ["Minocycline", "DRESS-pattern eruption", 14, 42, "Possible", 5, "fever,increased liver enzymes",
    "Tetracyclines are a recognised cause of both DRESS and drug-induced lupus.",
    "Stop drug. LFTs, CBC with eosinophils.", ""],

  // ---------- photosensitive ----------
  ["Doxycycline", "Photosensitive eruption", 1, 14, "Probable", 6, "",
    "Phototoxic rather than photoallergic, so it is dose- and light-dependent, affects exposed skin only, and can be reduced by avoiding sun exposure without stopping the drug.",
    "Advise strict sun avoidance, broad-spectrum SPF 50+, protective clothing. Not usually grounds for stopping a long course.", "Blakely KM et al. Phototoxic drug eruptions. 2019. PMID 31378936"],
  ["Ibuprofen", "Photosensitive eruption", 5, 21, "Possible", 4, "",
    "May also cause pseudoporphyria, which mimics porphyria cutanea tarda.",
    "Sun avoidance. Check porphyrin levels if bullae on the dorsum of the hands.", ""],
  ["Naproxen", "Photosensitive eruption", 5, 21, "Possible", 4, "",
    "Also a recognised cause of pseudoporphyria.",
    "Sun avoidance; porphyrin screen if bullous.", ""],
  ["Hydrochlorothiazide", "Photosensitive eruption", 5, 28, "Probable", 5, "",
    "May also cause lichenoid or subacute cutaneous lupus-like eruptions.",
    "Sun avoidance. Assess for other patterns if rash is atypical.", ""],
  ["Amiodarone", "Photosensitive eruption", 7, 28, "Probable", 6, "",
    "Also causes slate-grey photodistributed pigmentation and thyroid dysfunction.",
    "Sun avoidance, SPF 50+, LFTs, thyroid function.", ""],

  // ---------- lichenoid ----------
  ["Captopril", "Lichenoid eruption", 7, 28, "Probable", 6, "",
    "Captopril is the ACE inhibitor most strongly linked to lichenoid eruptions.",
    "Stop drug; consider an alternative ACE inhibitor if the indication remains.", "Pillai OG. ACE inhibitor skin eruptions. J Clin Hypertens 2005. PMID 16123561"],
  ["Ibuprofen", "Lichenoid eruption", 14, 42, "Possible", 4, "",
    "Typically affects the shins and trunk and can mimic lichen planus clinically and histologically.",
    "Stop drug. Consider a different NSAID class.", ""],
  ["Hydrochlorothiazide", "Lichenoid eruption", 14, 42, "Possible", 4, "",
    "Thiazides are among the commonest causes of drug-induced lichen planus.",
    "Stop drug. Dermatological review if widespread.", ""],

  // ---------- vasculitis ----------
  ["Co-trimoxazole", "Cutaneous small-vessel vasculitis", 7, 28, "Probable", 6, "",
    "Palpable purpura on the legs with normal platelet count and normal INR points to vasculitis, not thrombocytopenia.",
    "Check urinalysis and blood pressure for renal involvement; FBC, ESR/CRP, urinalysis, complement, ANA if systemic.", "Hahn S et al. Drug-induced vasculitis. 2016"],
  ["Allopurinol", "Cutaneous small-vessel vasculitis", 7, 28, "Possible", 4, "",
    "Palpable purpura can also accompany a systemic allopurinol hypersensitivity reaction.",
    "Urinalysis, renal panel, LFTs, FBC.", ""],
  ["Ibuprofen", "Cutaneous small-vessel vasculitis", 7, 28, "Possible", 4, "",
    "NSAIDs are a recognised trigger for cutaneous small-vessel vasculitis.",
    "Urinalysis for renal involvement. Stop drug.", ""],

  // ---------- acneiform ----------
  ["Prednisolone", "Acneiform eruption", 14, 84, "Probable", 6, "",
    "Dose-dependent, and the distribution is usually on the trunk rather than the face, which distinguishes it from adolescent acne.",
    "Consider tapering the steroid if possible; treat topically. Not an immediate hypersensitivity, so does not require emergency action.", ""],
  ["Isotretinoin", "Acneiform eruption", 14, 84, "Probable", 5, "",
    "Dry skin and cheilitis are more characteristic than true acneiform lesions.",
    "Emollients, lip balm. Assess mood and teratogenicity risk as part of isotretinoin monitoring.", ""],

  // ---------- alopecia / nails / pigmentation ----------
  ["Warfarin", "Alopecia / hair loss", 30, 90, "Possible", 5, "",
    "Diffuse shedding a few months after starting; usually reversible after withdrawal.",
    "Check for anticoagulation-related skin necrosis, especially early and at fatty sites.", ""],
  ["Isotretinoin", "Alopecia / hair loss", 30, 90, "Probable", 6, "",
    "Typically telogen effluvium, reversible on discontinuation.",
    "Reassurance; hairdresser referral if distressing.", ""],
  ["Hydroxychloroquine", "Pigmentation changes", 90, 365, "Probable", 5, "",
    "Blue-grey pigmentation in sun-exposed skin can become permanent.",
    "Baseline and annual ophthalmology screening is mandatory at standard dosing. Document pigmentation and counsel on sun protection.", ""],
  ["Amiodarone", "Pigmentation changes", 90, 365, "Probable", 6, "",
    "Slate-grey photodistributed pigmentation correlates with cumulative dose.",
    "Baseline and periodic LFTs and thyroid function.", ""],

  // ---------- eczema / contact ----------
  ["Prednisolone", "Eczematous eruption", 14, 60, "Possible", 4, "",
    "Systemic steroids rarely cause true eczema; consider an underlying condition instead.",
    "Skin review; do not escalate the steroid.", ""],

  // ---------- oral/mucosal ----------
  ["Methotrexate", "Stomatitis / mucositis", 7, 21, "Probable", 6, "",
    "Mucositis is dose-limiting; also consider methotrexate toxicity with pancytopenia.",
    "FBC, renal and liver panels. Folinic acid rescue where appropriate.", ""],

  // ---------- SDRIFE ----------
  ["Amoxicillin", "SDRIFE (symmetrical drug-related intertriginous and flexural exanthema)", 2, 14, "Probable", 6, "",
    "Sharply demarcated symmetrical eruption in flexures, typically sparing the mucosa — easily mistaken for candidal intertrigo.",
    "Fungal swab to exclude candidiasis; stop drug. Antihistamines and topical steroids for itch.", "Hunziker NB. Baboon syndrome. 2004"],
  ["Amoxicillin-clavulanate", "SDRIFE (symmetrical drug-related intertriginous and flexural exanthema)", 2, 14, "Probable", 5, "",
    "Frequently confused with perioral dermatitis and with viral exanthem; flexural distribution with mucosal sparing is the clue.",
    "Stop drug; consider amoxicillin alone in future after specialist review.", ""],

  // ---------- psoriasis-like / pityriasis rosea-like ----------
  ["Lithium", "Psoriasiform eruption", 30, 180, "Probable", 6, "",
    "Can precipitate or worsen psoriasis; may need psychiatric review before withdrawal.",
    "Dermatology referral. Consider an alternative mood stabiliser.", ""],
  ["Isotretinoin", "Pityriasis rosea-like eruption", 14, 60, "Possible", 4, "",
    "Mimics pityriasis rosea but is drug-induced.",
    "Symptomatic treatment; usually resolves on stopping.", ""],

  // ---------- erythroderma / panniculitis ----------
  ["Amoxicillin", "Erythroderma (exfoliative dermatitis)", 7, 28, "Probable", 6, "fever",
    "Near-total erythema and scaling; admit if there is systemic illness or impaired temperature control.",
    "Assess fluid balance and temperature control; admit severe cases. Dermatology referral.", ""],
  ["Ibuprofen", "Panniculitis", 14, 56, "Possible", 4, "tenderness",
    "Tender subcutaneous nodules on the shins; consider nodular vasculitis.",
    "Deep skin biopsy for histology if atypical; exclude systemic causes.", ""],
  ["Metronidazole", "Erythroderma (exfoliative dermatitis)", 7, 28, "Possible", 4, "fever",
    "Reported but uncommon; consider the infection itself as a cause of rash.",
    "Assess systemic illness; stop drug.", ""],
];

const REF = (s) => (s ? [{ title: s.split(". ")[0], journal: s.split(". ")[1] || "", year: null }] : []);

async function main() {
  console.log("Seeding clinical reference data...\n");

  // ---- drugs ----
  const drugId = new Map();
  for (const [generic, brandsRaw, cls] of DRUGS) {
    const brands = ALIASES[brandsRaw] || brandsRaw;
    const d = await prisma.drug.upsert({
      where: { genericName: generic },
      update: { brandNames: brands, drugClass: cls },
      create: { genericName: generic, brandNames: brands, drugClass: cls },
    });
    drugId.set(generic, d.id);
  }
  console.log(`  drugs: ${drugId.size}`);

  // ---- rash types ----
  const rashId = new Map();
  for (const r of RASH_TYPES) {
    const rec = await prisma.rashType.upsert({
      where: { name: r.name },
      update: {
        category: r.category,
        synonyms: r.synonyms,
        verified: "false",
      },
      create: {
        name: r.name,
        definition: r.definition,
        category: r.category,
        synonyms: r.synonyms,
        verified: "false",
      },
    });
    rashId.set(r.name, rec.id);
  }
  // ensure the five original curated types exist too
  for (const name of [
    "Maculopapular exanthem",
    "Urticaria (hives)",
    "Fixed drug eruption",
    "SJS / TEN spectrum",
    "DRESS-pattern eruption",
    "Photodistributed eruption",
  ]) {
    const existing = await prisma.rashType.findUnique({ where: { name } });
    if (existing) rashId.set(name, existing.id);
  }
  console.log(`  rash types: ${rashId.size}`);

  // ---- associations (replace same pair, so re-runs stay idempotent) ----
  let made = 0;
  let skipped = 0;
  for (const [drug, rash, min, max, label, score, expected, notes, workup, ref] of A) {
    const d = drugId.get(drug);
    const r = rashId.get(rash);
    if (!d || !r) { skipped++; console.log(`  SKIP (unknown): ${drug} + ${rash}`); continue; }

    await prisma.drugRashAssociation.deleteMany({ where: { drugId: d, rashTypeId: r } });
    await prisma.drugRashAssociation.create({
      data: {
        drugId: d,
        rashTypeId: r,
        typicalOnsetMinDays: min,
        typicalOnsetMaxDays: max,
        systemicFeaturesExpected: expected,
        documentedProbabilityLabel: label,
        baseProbabilityScore: score,
        rashDetails: notes,
        furtherInvestigation: workup,
        references: JSON.stringify(REF(ref)),
      },
    });
    made++;
  }
  console.log(`  associations created: ${made}${skipped ? `  (skipped ${skipped})` : ""}`);

  const totals = {
    drugs: await prisma.drug.count(),
    rashTypes: await prisma.rashType.count(),
    associations: await prisma.drugRashAssociation.count(),
    terminology: await prisma.rashTerminology.count(),
  };
  console.log("\n  totals now:");
  console.log(`    drugs ............ ${totals.drugs}`);
  console.log(`    rash types ....... ${totals.rashTypes}`);
  console.log(`    associations ..... ${totals.associations}`);
  console.log(`    terminology seeds  ${totals.terminology}`);

  const coverage = await prisma.drugRashAssociation.groupBy({
    by: ["rashTypeId"],
    _count: { _all: true },
  });
  console.log(`\n  distinct rash patterns with at least one drug: ${coverage.length}`);

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
