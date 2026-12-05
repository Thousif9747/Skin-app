import { zip } from "fflate";
import { assessmentPdfFilename, createAssessmentPdf } from "./assessmentPdf.js";

export async function createCaseReportArchive(cases) {
  const files = {};
  for (const entry of cases) {
    if (!entry.computedResult) continue;
    const result = entry.computedResult;
    const filename = assessmentPdfFilename(result, entry);
    files[filename] = new Uint8Array(createAssessmentPdf(result, entry).output("arraybuffer"));
  }
  if (Object.keys(files).length === 0) return null;

  return new Promise((resolve, reject) => {
    zip(files, (error, data) => {
      if (error) reject(error);
      else resolve(data);
    });
  });
}

export async function downloadCaseReports(cases) {
  const archive = await createCaseReportArchive(cases);
  if (!archive) return false;

  const url = URL.createObjectURL(new Blob([archive], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "assessment-reports.zip";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
