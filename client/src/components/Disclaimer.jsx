import React from "react";
import { ShieldAlert } from "lucide-react";
import { Notice } from "./ui";

export default function Disclaimer() {
  return (
    <div className="mt-6 print-card">
      <Notice tone="warn" icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />}>
        <p className="font-semibold">Decision-support tool only. Does not replace clinical judgment.</p>
        <p className="mt-1">
          Output is derived from an editable knowledge base and documented rules, not from a diagnosis of this
          patient. Confirm with your own clinical assessment before acting on it.
        </p>
      </Notice>
    </div>
  );
}
