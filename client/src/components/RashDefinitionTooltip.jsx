import React, { useState } from "react";

export default function RashDefinitionTooltip({ definition, name }) {
  const [show, setShow] = useState(false);
  if (!definition) return <span>{name}</span>;

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      onFocus={() => setShow(true)}
      onBlur={() => setShow(false)}
      tabIndex={0}
      aria-describedby={`rash-def-${name}`}
    >
      <span className="cursor-help border-b border-dotted border-slate-400">{name}</span>
      {show && (
        <span
          id={`rash-def-${name}`}
          role="tooltip"
          className="absolute left-0 top-full z-20 mt-2 block w-72 rounded-lg bg-slate-900 p-3 text-xs leading-5 text-white shadow-lg"
        >
          <span className="mb-1 block font-semibold">{name}</span>
          {definition}
        </span>
      )}
    </span>
  );
}
