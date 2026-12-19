import axios from "axios";
import { ALL_FEATURES, FEATURE_GROUPS } from "../../../server/src/utils/clinicalFeatures.js";

const drugs = [
  { id: "amoxicillin", genericName: "Amoxicillin", brandNames: ["Amoxil"], drugClass: "Penicillin antibiotic" },
  { id: "ibuprofen", genericName: "Ibuprofen", brandNames: ["Advil", "Motrin"], drugClass: "NSAID" },
];
const rashes = [
  { id: "exanthem", name: "Maculopapular exanthem", definition: "A rash with flat and raised areas.", verified: true },
  { id: "hives", name: "Urticaria (hives)", definition: "Raised, often itchy welts.", verified: true },
];
const examples = { amoxicillin: "exanthem", ibuprofen: "hives" };
const unknown = "Unknown / Not established";
const unavailable = "Live FDA label and interaction checks are unavailable in the browser demo.";
const storageKey = "mims-derma-demo-cases";

function readCases() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || [];
  } catch {
    return [];
  }
}

function inputDetails(input) {
  return {
    isDemo: true,
    drugStartDate: input.drugStartDate,
    rashOnsetDate: input.rashOnsetDate,
    latencyDays: (Date.parse(input.rashOnsetDate) - Date.parse(input.drugStartDate)) / 86400000,
    durationDays: input.duration === "" ? null : Number(input.duration),
    systemicSymptoms: input.systemicSymptoms || [],
  };
}

function sampleResult(drug, rash, latency) {
  const documented = !!rash && examples[drug.id] === rash.id;
  return {
    isDemo: true,
    isDocumented: documented,
    probabilityLabel: documented ? "Possible" : unknown,
    latencyDays: latency,
    chronologyNote: `The entered onset is ${latency} day(s) after medication start. The probability label is illustrative.`,
    systemicNote: "Symptoms are recorded in the report for this demo.",
    details: {
      drugName: drug.genericName, drugClass: drug.drugClass,
      rashTypeName: rash?.name, rashDefinition: rash?.definition,
    },
  };
}

function saveCase(result, input, drug, rashType) {
  const id = crypto.randomUUID();
  const entry = { ...inputDetails(input), id, createdAt: new Date().toISOString(), drug, rashType, computedResult: result };
  try {
    localStorage.setItem(storageKey, JSON.stringify([entry, ...readCases()]));
  } catch {
    // Reports can still be downloaded when browser storage is unavailable.
  }
  return { ...result, caseId: id };
}

function handle(path, input, query) {
  if (path === "/drugs") return drugs;
  if (path === "/rash-types") return rashes;
  if (path === "/clinical-features") return { groups: FEATURE_GROUPS, all: ALL_FEATURES };
  if (path === "/cases" || path === "/cases/export") {
    return path === "/cases" ? readCases().slice(0, 100) : readCases();
  }
  if (path === "/rash-types/lookup") return { matches: [], external: [] };
  if (path.endsWith("/label")) return { available: false, unavailableReason: unavailable, interactions: [] };
  if (path === "/drug-patterns") return drugs.map((drug) => ({ ...drug, patternCount: 1 }));
  if (path === "/drug-patterns/search") {
    const matching = drugs.filter((drug) =>
      [drug.genericName, ...drug.brandNames].some((name) => name.toLowerCase().includes(query.toLowerCase())));
    return { query, total: matching.length, drugs: matching.map((drug) => ({
      ...drug, patternCount: 1, patterns: [{
        associationId: drug.id, rashName: rashes.find((rash) => rash.id === examples[drug.id]).name,
        label: "Possible", baseScore: "—", onsetWindow: "Sample data", expectedFeatures: [], references: [],
      }],
    })) };
  }
  if (path === "/assess") {
    const drug = drugs.find((item) => item.id === input.drugId);
    const rash = rashes.find((item) => item.id === input.rashTypeId);
    const result = sampleResult(drug, rash, inputDetails(input).latencyDays);
    if (!rash) result.details.rashTypeName = input.enteredMorphology;
    return saveCase(result, input, drug, rash);
  }
  if (path === "/assess-multi") {
    const { latencyDays } = inputDetails(input);
    const pairs = input.drugIds.flatMap((drugId) => input.rashTypeIds.map((rashTypeId) => {
      const drug = drugs.find((item) => item.id === drugId);
      const rash = rashes.find((item) => item.id === rashTypeId);
      return { ...sampleResult(drug, rash, latencyDays), drugId, rashTypeId, drugName: drug.genericName, rashTypeName: rash.name };
    }));
    const documentedPairs = pairs.filter((pair) => pair.isDocumented).length;
    return saveCase({
      isDemo: true, latencyDays, pairs, totalPairs: pairs.length, documentedPairs,
      combined: { label: documentedPairs ? "Possible" : unknown, basis: "Illustrative result based on the demo records." },
      interactions: [], interactionAvailable: false, interactionUnavailableReason: unavailable,
    }, input);
  }
  if (path === "/pair") {
    const drugA = drugs.find((drug) => drug.id === input.drugA);
    const drugB = drugs.find((drug) => drug.id === input.drugB);
    const rash = rashes.find((item) => item.id === input.rashTypeId);
    const details = inputDetails(input);
    return {
      isDemo: true, reportDetails: details,
      drugA: { name: drugA.genericName, class: drugA.drugClass },
      drugB: { name: drugB.genericName, class: drugB.drugClass },
      rashType: rash,
      probability: rash && { label: [drugA, drugB].some((drug) => examples[drug.id] === rash.id) ? "Possible" : unknown, latencyDays: details.latencyDays },
      chronology: `The entered onset is ${details.latencyDays} day(s) after medication start. The probability label is illustrative.`,
      interactionAvailable: false,
    };
  }
  throw new Error(path.startsWith("/auth/") ? "Sign-in requires the live backend." : "This feature is unavailable in demo mode.");
}

export function installDemoApi() {
  axios.defaults.adapter = async (config) => {
    try {
      const path = config.url.replace(/^\/api/, "");
      const input = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
      const data = handle(path, input, String(config.params?.q || "").trim());
      return { data, status: 200, statusText: "OK", headers: {}, config };
    } catch (error) {
      throw new axios.AxiosError(error.message, "ERR_BAD_REQUEST", config, null, {
        data: { error: error.message }, status: 400, statusText: "Demo request unavailable", headers: {}, config,
      });
    }
  };
}
