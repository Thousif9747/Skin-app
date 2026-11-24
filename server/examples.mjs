const API = "http://localhost:3001/api";

const drugs = (await (await fetch(`${API}/drugs`)).json());
const rashTypes = (await (await fetch(`${API}/rash-types`)).json());
const byName = (n) => drugs.find((d) => d.genericName === n);
const rash = (n) => rashTypes.find((t) => t.name.startsWith(n));

const allop = byName("Allopurinol");
const cotri = byName("Co-trimoxazole");
const carba = byName("Carbamazepine");
const amox = byName("Amoxicillin-clavulanate") || byName("Amoxicillin");
const sjs = rash("SJS");
const dress = rash("DRESS");
const exanthem = rash("Maculopapular");

console.log("== EXAMPLE 1: single-drug assess -> Allopurinol + SJS/TEN, latency 14d, all symptoms ==");
const e1 = await (await fetch(`${API}/assess`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
  drugId: allop.id, rashTypeId: sjs.id, systemicSymptoms: ["fever", "mucosal involvement", "eosinophilia"],
  drugStartDate: "2026-09-20", rashOnsetDate: "2026-10-04", duration: 7,
})})).json();
console.log(JSON.stringify({ label: e1.probabilityLabel, score: e1.probabilityScore, latency: e1.latencyDays, chronology: e1.chronologyNote, systemic: e1.systemicNote }, null, 1));

console.log("\n== EXAMPLE 2: same but latency 5d (outside 7-42d window) + no symptoms ==");
const e2 = await (await fetch(`${API}/assess`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
  drugId: allop.id, rashTypeId: sjs.id, systemicSymptoms: [],
  drugStartDate: "2026-10-20", rashOnsetDate: "2026-10-25", duration: 2,
})})).json();
console.log(JSON.stringify({ label: e2.probabilityLabel, score: e2.probabilityScore, latency: e2.latencyDays, chronology: e2.chronologyNote, systemic: e2.systemicNote }, null, 1));

console.log("\n== EXAMPLE 3: multi-drug -> Allopurinol + Co-trimoxazole + Carbamazepine vs [SJS, DRESS, Maculopapular] ==");
const e3 = await (await fetch(`${API}/assess-multi`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
  drugIds: [allop.id, cotri.id, carba.id], rashTypeIds: [sjs.id, dress.id, exanthem.id],
  systemicSymptoms: ["fever", "eosinophilia", "lymphadenopathy"],
  drugStartDate: "2026-09-15", rashOnsetDate: "2026-10-02", duration: 10,
})})).json();
console.log("combined:", JSON.stringify(e3.combined, null, 1));
console.log("top pairs:");
for (const p of e3.pairs.filter((x) => x.isDocumented).slice(0, 6)) console.log(`  ${p.drugName} + ${p.rashTypeName}: ${p.probabilityLabel} (score ${p.probabilityScore}, base ${p.baseScore}, onset ${p.onsetWindow})`);
console.log("ambiguous:", JSON.stringify(e3.ambiguous));
console.log("interactions:");
for (const i of e3.interactions) console.log(`  ${i.a.name} + ${i.b.name}: ${i.severity} | skinRelevant=${i.skinRelevant} | ${String(i.note || "").slice(0, 140)}`);
console.log("interactionAvailable:", e3.interactionAvailable, "coverage:", e3.interactionCoverage);

console.log("\n== EXAMPLE 4: pair check -> Amoxicillin-clavulanate + Allopurinol, rash = Maculopapular exanthem ==");
const e4 = await (await fetch(`${API}/pair`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
  drugA: amox.id, drugB: allop.id, rashTypeId: exanthem.id,
  systemicSymptoms: ["fever", "eosinophilia"], drugStartDate: "2026-10-05", rashOnsetDate: "2026-10-12",
})})).json();
console.log(JSON.stringify({ probability: e4.probability, chronology: e4.chronology, interaction: e4.interaction }, null, 1));
