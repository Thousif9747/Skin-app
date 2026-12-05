import { jsPDF } from "jspdf";

const list = (values) => Array.isArray(values) ? values.join(", ") : values;
const yesNo = (value) => value == null ? null : value ? "Yes" : "No";

function referencesFields(references) {
  return (Array.isArray(references) ? references : []).filter(Boolean).map((reference, index) => [
    `Reference ${index + 1}`,
    typeof reference === "string" ? reference : [
      reference.title, list(reference.authors), reference.journal, reference.year,
      reference.PMID && `PMID ${reference.PMID}`, reference.url,
    ].filter(Boolean).join(". "),
  ]);
}

function interactionFields(entry) {
  return [
    ["Severity", entry.severityLabel || entry.severity],
    ["Evidence", entry.severityBasis],
    ["Label match", entry.namedAs || entry.matchedAs],
    ["Matched phrases", list(entry.matchedPhrases)],
    ["Matched via", list(entry.matchedVia)],
    ["Skin relevant", yesNo(entry.skinRelevant)],
    ["Skin terms", list(entry.skinTerms)],
    ["Rash relevance", entry.rashRelevance],
    ["Verified", yesNo(entry.verified)],
    ["Source", list(entry.sources) || entry.interactionSources],
    ["Clinical note", entry.clinicalNote],
    ...(entry.noteSentences?.length ? entry.noteSentences : [entry.note]).map((note) => ["Label excerpt", note]),
  ];
}

export function createAssessmentPdf(result, context = {}) {
  const pdf = new jsPDF();
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const margin = 17;
  const lineHeight = 5;
  const multi = Array.isArray(result.pairs);
  const patternLookup = Array.isArray(result.patterns);
  const pairCheck = Boolean(result.drugA && result.drugB);
  const patient = result.patientSummary;
  let reportTitle = "Drug rash assessment report";
  if (multi) reportTitle = "Multi-drug assessment report";
  if (patternLookup) reportTitle = "Drug-to-rash lookup report";
  if (pairCheck) reportTitle = "Drug pair check report";
  if (patient) reportTitle = "Patient visit summary";
  const isDemo = context.isDemo || result.isDemo;
  const title = isDemo ? `Demo: ${reportTitle}` : reportTitle;
  let y = margin;

  function ensureSpace(space) {
    if (y + space > height - 20) {
      pdf.addPage();
      y = margin;
    }
  }

  function text(value, { bold = false, size = 10 } = {}) {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(30, 41, 59);
    const lines = pdf.splitTextToSize(String(value).replace(/[–—]/g, "-"), width - 2 * margin);
    for (const line of lines) {
      ensureSpace(lineHeight);
      pdf.text(line, margin, y);
      y += lineHeight;
    }
  }

  function section(heading, fields) {
    const entries = fields.filter(([, value]) => value != null && value !== "");
    if (!entries.length) return;
    ensureSpace(18);
    y += 4;
    text(heading, { bold: true, size: 12 });
    y += 2;
    for (const [label, value] of entries) {
      text(label ? `${label}: ${value}` : value);
    }
  }

  const caseId = context.id || result.caseId;
  const details = result.details || {};
  const resolution = result.resolution || {};
  pdf.setProperties({ title });
  text("MIMS Derma", { bold: true, size: 11 });
  y += 5;
  text(title, { bold: true, size: 19 });
  if (isDemo) {
    y += 4;
    text("Fictional sample for testing. No patient data or live clinical assessment.", { bold: true });
  }
  y += 4;

  section(patient ? "Medication and reaction timeline" : "Assessment details", [
    ["Case ID", caseId],
    ["Assessment date", context.createdAt?.slice(0, 10)],
    ["Drug", multi ? null : patient?.medicine || context.drug?.genericName || details.drugName],
    ["Dose or strength", patient?.dose],
    ["Reason for taking the medicine", patient?.reason],
    ["Drug A", result.drugA?.name],
    ["Drug A class", result.drugA?.class],
    ["Drug A brands", list(result.drugA?.brandNames)],
    ["Drug B", result.drugB?.name],
    ["Drug B class", result.drugB?.class],
    ["Drug B brands", list(result.drugB?.brandNames)],
    ["Drug class", multi ? null : details.drugClass || context.drug?.drugClass],
    ["Brands", multi ? null : list(context.drug?.brandNames)],
    ["Selected drugs", list(result.drugs?.map((drug) => drug.class ? `${drug.name} (${drug.class})` : drug.name))],
    ["Selected morphologies", list(result.morphologies?.map((rash) => rash.name))],
    ["Rash pattern", multi ? null : context.rashType?.name || details.rashTypeName || result.rashType?.name || resolution.resolvedTerm],
    ["Entered morphology", resolution.enteredMorphology],
    ["Resolved morphology", resolution.resolvedTerm],
    ["Matched by", resolution.matchedBy],
    ["Morphology verified", yesNo(context.morphologyVerified)],
    ["Drug start", patient?.start || context.drugStartDate?.slice(0, 10)],
    [patient ? "Reaction onset" : "Rash onset", patient?.onset || context.rashOnsetDate?.slice(0, 10)],
    ["Latency (days)", context.latencyDays ?? result.latencyDays ?? result.probability?.latencyDays],
    ["Duration (days)", context.durationDays ?? result.durationDays],
    ["Reported symptoms and lab findings", list(context.systemicSymptoms) || (context.systemicSymptoms ? "None selected" : null)],
  ]);

  if (patient) {
    section("What I noticed", [["", patient.observations]]);
  } else if (patternLookup) {
    section("Lookup summary", [["Patterns found", result.patterns.length]]);
    for (const [index, pattern] of result.patterns.entries()) {
      if (typeof pattern === "string") {
        section(`Pattern ${index + 1}`, [["", pattern]]);
        continue;
      }
      section(pattern.rashName, [
        ["Definition", pattern.rashDefinition],
        ["Category", pattern.category],
        ["Verified", yesNo(pattern.rashVerified)],
        ["Documented probability", pattern.label],
        ["Base score", pattern.baseScore],
        ["Onset window", pattern.onsetWindow],
        ["Expected features", list(pattern.expectedFeatures)],
        ["Further investigation", pattern.furtherInvestigation],
        ["Last updated", pattern.updatedAt?.slice(0, 10)],
        ...referencesFields(pattern.references),
      ]);
    }
  } else if (pairCheck) {
    section("Pair result", [
      ["Probability", result.probability?.label],
      ["Score", result.probability?.score],
      ["Base score", result.probability?.baseScore],
      ["Documented association", yesNo(result.probability?.isDocumented)],
      ["Evidence basis", result.probability?.evidenceBasis],
      ["Typical onset", result.probability?.onsetWindow],
      ["Chronology match", yesNo(result.probability?.isChronologyMatch)],
      ["Systemic features match", yesNo(result.probability?.isSystemicMatch)],
      ["Chronology", result.chronology],
      ["Systemic features", result.systemic],
    ]);
    section("Drug interaction check", [
      ["FDA label coverage", result.interactionCoverage == null ? null : `${result.interactionCoverage}%`],
      ["Outcome", result.interactionAvailable === false
        ? result.interactionUnavailableReason || "Live interaction check unavailable."
        : result.interaction?.present ? "Interaction described in product labelling."
          : result.interactionAvailable ? "No skin-relevant interaction found in the labels checked." : null],
      ...(result.interaction?.present ? interactionFields(result.interaction) : []),
    ]);
  } else if (multi) {
    const combined = result.combined || {};
    section("Combined result", [
      ["Probability", combined.label],
      ["Combinations checked", result.totalPairs ?? result.pairs.length],
      ["Documented combinations", result.documentedPairs],
      ["Estimated combinations", result.inferredPairs],
      ["Basis", combined.basis],
      ["Interaction contribution", combined.upliftReason],
      ["Prime suspect", combined.driver?.drugName],
      ["Associated rash", combined.driver?.rashTypeName],
      ["Documented competing drugs", list(combined.competitors)],
      ...(result.ambiguous || []).map((entry) => [
        "Equally documented", `${entry.tiedDrugs.join(", ")} for ${entry.rashTypeName}`,
      ]),
    ]);
    for (const pair of result.pairs) {
      section(`${pair.drugName} / ${pair.rashTypeName}`, [
        ["Probability", pair.probabilityLabel],
        ["Documented association", yesNo(pair.isDocumented)],
        ["Evidence basis", pair.evidenceBasis],
        ["Score", pair.probabilityScore],
        ["Base score", pair.baseScore],
        ["Entered morphology", pair.freeText],
        ["Typical onset window", pair.onsetWindow],
        ["Chronology", pair.chronologyNote],
        ["Systemic features", pair.systemicNote],
        ["Further investigation", pair.furtherInvestigation],
        ...referencesFields(pair.references),
      ]);
    }
    section("Drug interactions", [
      ["FDA label coverage", result.interactionCoverage == null ? null : `${result.interactionCoverage}%`],
      ["Interaction check", result.interactionAvailable === false
        ? result.interactionUnavailableReason || "FDA label service unavailable."
        : result.interactions?.length === 0 ? "No interactions described in the FDA labels checked." : null],
      ...Object.entries(result.interactionSources || {}),
    ]);
    for (const entry of result.interactions || []) {
      section([entry.a?.name, entry.b?.name].filter(Boolean).join(" / ") || "Interaction", interactionFields(entry));
    }
  } else {
    section("Result", [
      ["Probability", result.probabilityLabel],
      ["Association", result.isDocumented == null ? null : result.isDocumented ? "Documented" : result.isInferred ? "Class-based estimate (not documented)" : "No documented association found"],
      ["Evidence basis", result.evidenceBasis],
      ["Score", result.probabilityScore],
      ["Base score", details.baseProbabilityScore],
      ["Chronology", result.chronologyNote],
      ["Chronology match", yesNo(result.isChronologyMatch)],
      ["Systemic features", result.systemicNote],
      ["Systemic features match", yesNo(result.isSystemicMatch)],
      ["Expected features", list(result.expectedFeatures)],
      ["Matched features", list(result.matchedFeatures)],
      ["Expected features not reported", list(result.unsatisfiedFeatures)],
      ["Rash definition", details.rashDefinition],
      ["Typical distribution", details.typicalDistribution],
      ["Typical onset window", details.typicalOnsetWindow],
      ["Clinical notes", details.rashDetails],
      ["Further investigation", result.furtherInvestigation],
    ]);
    section("References", referencesFields(result.references));
    const label = context.drugLabel;
    if (label) {
      section("FDA label information", [
        ["Drug", label.name],
        ["Status", label.available
          ? label.anySkinContent === false ? "No skin-reaction wording found in the label sections checked." : "Label retrieved."
          : label.reason || label.unavailableReason || "No FDA label details available."],
        ["Warning terms", list(label.skinWarningTerms)],
        ["Warning excerpt", label.warningExcerpt],
        ["Interaction terms", list(label.skinInteractionTerms)],
        ...(label.interactionSentences || []).map((sentence) => ["Interaction excerpt", sentence]),
      ]);
    }
  }

  section(patient ? "For your clinician" : "Clinical use", [
    ["", patient
      ? "This summary records what the patient reported for discussion at a consultation."
      : "Decision-support tool only. Does not replace clinical judgment. Confirm with your own clinical assessment before acting on the result."],
  ]);

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Page ${page} of ${pages}`, width - margin, height - 11, { align: "right" });
  }
  return pdf;
}

export function assessmentPdfFilename(result, context) {
  if (result.patientSummary) return "patient-visit-summary.pdf";
  const caseId = (context.id || result.caseId || "").replace(/[^a-z0-9-]/gi, "");
  return caseId ? `assessment-${caseId}.pdf` : "assessment-report.pdf";
}

export async function saveAssessmentPdf(result, context) {
  await createAssessmentPdf(result, context).save(assessmentPdfFilename(result, context), { returnPromise: true });
}
