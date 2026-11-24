import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const d1 = await prisma.drug.upsert({
    where: { genericName: "Amoxicillin" },
    update: {},
    create: { genericName: "Amoxicillin", brandNames: "Amoxil,Trimox", drugClass: "Penicillin antibiotic" },
  });

  const d2 = await prisma.drug.upsert({
    where: { genericName: "Ibuprofen" },
    update: {},
    create: { genericName: "Ibuprofen", brandNames: "Advil,Motrin", drugClass: "NSAID" },
  });

  const d3 = await prisma.drug.upsert({
    where: { genericName: "Allopurinol" },
    update: {},
    create: { genericName: "Allopurinol", brandNames: "Zyloprim", drugClass: "Xanthine oxidase inhibitor" },
  });

  const r1 = await prisma.rashType.upsert({
    where: { name: "Maculopapular exanthem" },
    update: {},
    create: {
      name: "Maculopapular exanthem",
      definition: "Flat red spots (macules) mixed with small raised bumps (papules), widespread over the body. Most common drug-rash pattern; resembles a viral (measles-like) rash.",
      description: "Most common drug-induced rash pattern.",
      typicalDistribution: "Generalized, trunk-extending to extremities",
    },
  });

  const r2 = await prisma.rashType.upsert({
    where: { name: "Urticaria (hives)" },
    update: {},
    create: {
      name: "Urticaria (hives)",
      definition: "Raised, itchy, well-defined welts that appear and resolve within hours, often shifting location. Typically an immediate allergic reaction.",
      description: "Immediate hypersensitivity reaction.",
      typicalDistribution: "Any body surface, often migratory",
    },
  });

  const r3 = await prisma.rashType.upsert({
    where: { name: "Fixed drug eruption" },
    update: {},
    create: {
      name: "Fixed drug eruption",
      definition: "One or a few sharply-demarcated round, dark red/purple patches that recur at the exact same body site every time the drug is taken.",
      description: "Recurring lesions at identical sites.",
      typicalDistribution: "Genitalia, lips, hands",
    },
  });

  const r4 = await prisma.rashType.upsert({
    where: { name: "DRESS-pattern eruption" },
    update: {},
    create: {
      name: "DRESS-pattern eruption",
      definition: "Widespread, often edematous rash developing over 2–6 weeks, usually with fever, lymphadenopathy, and internal organ involvement.",
      description: "Drug Reaction with Eosinophilia and Systemic Symptoms.",
      typicalDistribution: "Generalized, face edema common",
    },
  });

  const r5 = await prisma.rashType.upsert({
    where: { name: "SJS / TEN spectrum" },
    update: {},
    create: {
      name: "SJS / TEN spectrum",
      definition: "Dusky, painful patches where the epidermis blisters and peels away, often with mouth/eye/genital mucosal involvement. A severe, potentially life-threatening pattern.",
      description: "Severe blistering and epidermal necrosis.",
      typicalDistribution: "Whole body, mucosal surfaces",
    },
  });

  const a1 = await prisma.drugRashAssociation.create({
    data: {
      drugId: d1.id, rashTypeId: r1.id,
      typicalOnsetMinDays: 4, typicalOnsetMaxDays: 21,
      systemicFeaturesExpected: "fever,eosinophilia",
      documentedProbabilityLabel: "Probable",
      baseProbabilityScore: 7,
      rashDetails: "Most common presentation of amoxicillin allergy. Macules and papules spreading centripetally.",
      furtherInvestigation: "CBC with eosinophils, LFTs, discontinue drug. Dermatology consult if severe.",
      references: JSON.stringify([{ title: "Amoxicillin-induced maculopapular rash", authors: ["Bazzazi S"], journal: "J Clin Aesthet Dermatol", year: 2012, PMID: "22808278" }]),
    },
  });

  const a2 = await prisma.drugRashAssociation.create({
    data: {
      drugId: d1.id, rashTypeId: r2.id,
      typicalOnsetMinDays: 1, typicalOnsetMaxDays: 3,
      systemicFeaturesExpected: "edema",
      documentedProbabilityLabel: "Possible",
      baseProbabilityScore: 5,
      rashDetails: "Urticarial reaction to penicillin-class antibiotics, can be immediate or delayed.",
      furtherInvestigation: "CBC, consider antihistamines, drug withdrawal. If anaphylaxis suspected, epinephrine.",
      references: JSON.stringify([{ title: "Urticarial drug eruptions", authors: ["Sánchez-Borges M"], journal: "Curr Opin Allergy Clin Immunol", year: 2014, PMID: "24573504" }]),
    },
  });

  const a3 = await prisma.drugRashAssociation.create({
    data: {
      drugId: d3.id, rashTypeId: r5.id,
      typicalOnsetMinDays: 7, typicalOnsetMaxDays: 42,
      systemicFeaturesExpected: "fever,mucosal involvement,eosinophilia",
      documentedProbabilityLabel: "Certain",
      baseProbabilityScore: 9,
      rashDetails: "Allopurinol is a leading cause of SJS/TEN. Requires immediate discontinuation and emergency care.",
      furtherInvestigation: "Immediate drug withdrawal, ICU admission, skin biopsy, ophthalmology consult, CBC with differential.",
      references: JSON.stringify([{ title: "Allopurinol and Stevens-Johnson syndrome", authors: ["Mockenhaupt M"], journal: "Curr Opin Allergy Clin Immunol", year: 2010, PMID: "20010267" }]),
    },
  });

  const a4 = await prisma.drugRashAssociation.create({
    data: {
      drugId: d3.id, rashTypeId: r4.id,
      typicalOnsetMinDays: 14, typicalOnsetMaxDays: 42,
      systemicFeaturesExpected: "fever,lymphadenopathy,eosinophilia,increased liver enzymes",
      documentedProbabilityLabel: "Probable",
      baseProbabilityScore: 8,
      rashDetails: "DRESS syndrome associated with allopurinol, typically develops 2-6 weeks after initiation.",
      furtherInvestigation: "LFTs, renal panel, CBC with eosinophils, LDH, drug withdrawal, dermatology referral.",
      references: JSON.stringify([{ title: "DRESS syndrome: a review", authors: ["Bocquet H"], journal: "Drug Saf", year: 2005, PMID: "16248764" }]),
    },
  });

  const a5 = await prisma.drugRashAssociation.create({
    data: {
      drugId: d2.id, rashTypeId: r4.id,
      typicalOnsetMinDays: 7, typicalOnsetMaxDays: 28,
      systemicFeaturesExpected: "fever,eosinophilia",
      documentedProbabilityLabel: "Possible",
      baseProbabilityScore: 4,
      rashDetails: "NSAID-exfoliative dermatitis or DRESS pattern less common but documented.",
      furtherInvestigation: "CBC with eosinophils, LFTs, discontinue NSAID, consider drug challenge.",
      references: "[]",
    },
  });

  const bcrypt = await import("bcryptjs");
  const hashed = await bcrypt.default.hash("admin123", 10);
  await prisma.user.upsert({
    where: { email: "admin@drugrash.app" },
    update: {},
    create: { email: "admin@drugrash.app", password: hashed, role: "ADMIN" },
  });

  console.log("Seed complete!");
  await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
