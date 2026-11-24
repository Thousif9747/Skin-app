import React, { useState, useEffect, useContext } from "react";
import axios from "axios";
import { Check, FlaskConical, Stethoscope } from "lucide-react";
import { ApiContext } from "../context/ApiContext";

const FALLBACK = {
  groups: [
    {
      key: "symptoms",
      label: "Symptoms",
      hint: "Clinical features observed on examination.",
      items: [
        { value: "fever", label: "Fever" },
        { value: "mucosal involvement", label: "Mucosal involvement" },
        { value: "edema", label: "Edema" },
        { value: "tenderness", label: "Tenderness" },
        { value: "lymphadenopathy", label: "Lymphadenopathy" },
      ],
    },
    {
      key: "labs",
      label: "Lab investigations",
      hint: "Relevant laboratory findings.",
      items: [
        { value: "increased blood count", label: "Increased blood count" },
        { value: "eosinophilia", label: "Eosinophilia" },
        { value: "electrolyte imbalance", label: "Electrolyte imbalance" },
        { value: "increased liver enzymes", label: "Increased liver enzymes" },
        { value: "increased urea", label: "Increased urea" },
        { value: "increased creatinine", label: "Increased creatinine" },
      ],
    },
  ],
};

/**
 * Two chip groups (Symptoms / Lab investigations) that score as one flat set.
 * Vocabulary is fetched from /api/clinical-features so the UI can never drift
 * from the terms stored in systemicFeaturesExpected.
 */
export default function ClinicalFeaturePicker({ selected, onToggle }) {
  const apiBase = useContext(ApiContext);
  const [groups, setGroups] = useState(FALLBACK.groups);

  useEffect(() => {
    axios
      .get(`${apiBase}/clinical-features`)
      .then((r) => {
        if (r.data?.groups?.length) setGroups(r.data.groups);
      })
      .catch(() => setGroups(FALLBACK.groups));
  }, [apiBase]);

  return (
    <div className="space-y-5">
      {groups.map((g) => {
        const count = g.items.filter((i) => selected.includes(i.value)).length;
        return (
          <div key={g.key}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {g.key === "labs" ? (
                  <FlaskConical className="h-4 w-4 text-purple-600" aria-hidden="true" />
                ) : (
                  <Stethoscope className="h-4 w-4 text-blue-600" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-slate-800">{g.label}</span>
                {count > 0 && (
                  <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {count}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {g.items.map((item) => {
                const on = selected.includes(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onToggle(item.value)}
                    className={`rounded-full border px-4 py-2 text-sm transition ${
                      on
                        ? "border-blue-500 bg-blue-100 text-blue-800"
                        : "border-slate-300 bg-white text-slate-700 hover:border-blue-400"
                    }`}
                  >
                    {on && <Check className="mr-1 inline h-4 w-4" aria-hidden="true" />}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
