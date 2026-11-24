import React from "react";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { Card, Notice, Spinner } from "./ui";

/**
 * Medscape-style interaction display.
 *
 * Layout mirrors a conventional interaction checker (count banner, severity
 * heading, drug pair, label quotation). The SEVERITY LABEL IS OUR OWN HEURISTIC
 * and is always marked as such — it is not editorial and is not sourced from
 * First Databank, Multum or Medscape. That distinction is stated on screen
 * because the heading deliberately reads like theirs.
 */
export default function InteractionPanel({
  interactions,
  available,
  coverage,
  unavailableReason,
  loading,
  title = "Drug–drug interactions",
  singleDrug = null,
}) {
  if (loading) {
    return (
      <Card className="p-5">
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner className="h-4 w-4" /> Checking FDA labelling…
        </p>
      </Card>
    );
  }

  const list = interactions || [];

  return (
    <Card className="print-card overflow-hidden">
      {/* header band */}
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${
            list.length ? "bg-red-600" : "bg-slate-300"
          }`}
          aria-hidden="true"
        >
          {list.length || "0"}
        </span>
        <h3 className="text-base font-semibold text-slate-900">
          {list.length === 1 ? "1 Interaction Found" : `${list.length} Interactions Found`}
        </h3>
        {!singleDrug && list.length > 0 && (
          <span className="ml-auto text-xs text-slate-500">out of {coverage ?? "—"}% of drugs labelled</span>
        )}
      </div>

      <div className="p-5">
        {!available ? (
          <Notice tone="warn" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />} title="Interaction check unavailable">
            {unavailableReason || "The FDA label service could not be reached."} This is{" "}
            <strong>not</strong> a finding of no interactions.
          </Notice>
        ) : list.length === 0 ? (
          <div>
            <p className="text-sm text-slate-700">
              No interactions between the selected drugs are described in FDA labelling.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              This is <strong>not</strong> evidence that the combination is safe. Label coverage is incomplete,
              most over-the-counter products carry no interaction section, and FDA states this data has not been
              verified for clinical decision-making.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {list.map((p, i) => {
              const significant = p.severity === "significant";
              return (
                <div key={i} className="border-b border-slate-200 pb-5 last:border-0 last:pb-0">
                  <div
                    className={`flex items-center gap-2 rounded-t-lg px-3 py-2 text-sm font-semibold ${
                      significant
                        ? "border border-red-200 bg-red-50 text-red-800"
                        : "border border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {p.severityLabel || (significant ? "Significant - Monitor Closely" : "Moderate - Monitor")}
                  </div>

                  <div className="mt-3 rounded-b-lg border border-t-0 border-slate-200 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {p.a.name.toLowerCase()} + {p.b.name.toLowerCase()}
                    </p>

                    {p.matchedVia?.length > 0 && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        label matched via ingredient: {p.matchedVia.join(", ")}
                      </p>
                    )}

                    {p.noteSentences?.length > 1 ? (
                      <ul className="mt-2 space-y-1">
                        {p.noteSentences.map((s, k) => (
                          <li key={k} className="text-sm leading-6 text-slate-700">
                            <span className="font-medium">Comment: </span>
                            {s}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      p.note && (
                        <p className="mt-2 text-sm leading-6 text-slate-700">
                          <span className="font-medium">Comment: </span>
                          {String(p.note).replace(/^\u2026/, "").replace(/\u2026$/, "").trim()}
                        </p>
                      )
                    )}

                    <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-2">
                      <div>
                        <dt className="inline text-slate-500">Evidence: </dt>
                        <dd className="inline">{p.severityBasis}</dd>
                      </div>
                      <div>
                        <dt className="inline text-slate-500">Match: </dt>
                        <dd className="inline">
                          {p.namedAs === "named" ? "named in label" : "drug class in label"}
                          {p.skinTerms?.length ? ` · skin terms: ${p.skinTerms.slice(0, 3).join(", ")}` : ""}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-5 border-t border-slate-200 pt-3">
          <p className="flex items-start gap-1.5 text-xs text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-slate-600">Severity headings are this application's own grading,
              not an editorial clinical grade.</strong> Commercial checkers assign these by expert review; the
              grading shown here is a transparent rule applied to FDA label text. Source: FDA-approved product
              labelling via openFDA. FDA states the data has not been verified by FDA and should not be relied on
              alone for medical decisions.
            </span>
          </p>
        </div>
      </div>
    </Card>
  );
}

/** Single-drug variant: what this drug's own label flags. */
export function SingleDrugLabelPanel({ data, loading }) {
  if (loading) {
    return (
      <Card className="p-5">
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner className="h-4 w-4" /> Retrieving FDA labelling…
        </p>
      </Card>
    );
  }
  if (!data?.available) {
    return (
      <Card className="p-5">
        <Notice tone={data?.status === "unavailable" ? "warn" : "muted"} icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>
          {data?.reason || "No US labelling found."}
        </Notice>
      </Card>
    );
  }

  const sentences = data.interactionSentences || [];
  const fake = sentences.map((s, i) => ({
    id: `single-${i}`,
    severity: "significant",
    severityLabel: "Significant - Monitor Closely",
    severityBasis: "This drug's own label warns of serious skin reactions and names interacting drugs",
    namedAs: "named",
    a: { name: data.name },
    b: { name: "interacting drugs" },
    note: s,
    skinTerms: data.skinInteractionTerms || [],
  }));

  return (
    <div className="space-y-4">
      {data.hasWarnings && (
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-5 py-3">
            <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-red-800">
              Serious skin warnings for {data.name}
            </h3>
          </div>
          <div className="p-5">
            <p className="text-xs text-red-800">
              Terms in warning section: {data.skinWarningTerms?.join(", ")}
            </p>
            {data.warningExcerpt && (
              <p className="mt-2 text-sm leading-6 text-slate-700">
                <span className="font-medium">Comment: </span>
                {data.warningExcerpt.replace(/^…/, "").replace(/…$/, "").trim()}
              </p>
            )}
          </div>
        </Card>
      )}

      {fake.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Drugs this label flags as raising skin-reaction risk
          </p>
          <InteractionPanel interactions={fake} available singleDrug={{ name: data.name }} />
        </div>
      )}

      {!data.anySkinContent && (
        <Notice tone="muted" icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}>
          This label's warning, interaction and adverse-reaction sections contain no skin-reaction wording. That is
          not evidence the drug cannot cause a rash — only that the label does not highlight one.
        </Notice>
      )}
    </div>
  );
}