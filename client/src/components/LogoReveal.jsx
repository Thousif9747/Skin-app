import { useEffect, useState } from "react";
import { Plus } from "lucide-react";

const APP_NAME = "ADR Genie";

/**
 * Full-screen logo reveal shown once when the app link is opened.
 *
 * Choreography: background blobs drift, medical-plus icons float, the logo
 * pops in with an overshoot then gently bobs with a shine sweep and expanding
 * pulse rings, the wordmark letters stagger up, and a progress bar fills —
 * then the whole overlay fades away. Tap/click skips it. Mounted once by App,
 * so in-app navigation never replays it. All motion is disabled under
 * prefers-reduced-motion (see index.css) and the timer is shortened.
 */
export default function LogoReveal() {
  const [leaving, setLeaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const showMs = reduced ? 250 : 1700;
    const exitMs = reduced ? 150 : 450;
    const hideTimer = window.setTimeout(() => setLeaving(true), showMs);
    const doneTimer = window.setTimeout(() => setDone(true), showMs + exitMs);
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (done) return null;

  return (
    <div
      role="status"
      aria-label="ADR Genie loading"
      onClick={() => setLeaving(true)}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 overflow-hidden bg-slate-50 transition-opacity duration-500 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Ambient background: drifting colour blobs */}
      <span aria-hidden="true" className="logo-blob absolute -left-24 top-8 size-72 rounded-full bg-blue-200/50 blur-3xl" />
      <span aria-hidden="true" className="logo-blob logo-blob-alt absolute -right-24 bottom-8 size-72 rounded-full bg-sky-200/50 blur-3xl" />

      {/* Floating medical-plus decorations */}
      <Plus aria-hidden="true" className="logo-float-plus absolute left-[16%] top-[20%] text-blue-300/80" size={30} />
      <Plus aria-hidden="true" className="logo-float-plus absolute right-[18%] top-[26%] text-blue-200" size={22} style={{ animationDelay: "-1.2s" }} />
      <Plus aria-hidden="true" className="logo-float-plus absolute bottom-[22%] left-[22%] text-blue-200" size={20} style={{ animationDelay: "-2s" }} />
      <Plus aria-hidden="true" className="logo-float-plus absolute bottom-[28%] right-[14%] text-blue-300/70" size={26} style={{ animationDelay: "-0.6s" }} />

      {/* Logo mark: entrance pop, pulse rings, idle bob, shine sweep */}
      <div className="logo-reveal-mark relative size-28">
        <span aria-hidden="true" className="logo-reveal-ring absolute inset-0 rounded-[1.75rem] border-2 border-blue-400" />
        <span aria-hidden="true" className="logo-reveal-ring absolute inset-0 rounded-[1.75rem] border-2 border-blue-300" style={{ animationDelay: "0.9s" }} />
        <div className="relative size-28 overflow-hidden rounded-[1.75rem] shadow-xl shadow-blue-600/20">
          <img
            src={`${import.meta.env.BASE_URL}mims-derma.svg`}
            alt=""
            width={112}
            height={112}
            className="logo-float relative size-28"
          />
          <span
            aria-hidden="true"
            className="logo-shine absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent"
          />
        </div>
      </div>

      {/* Wordmark: letters stagger in */}
      <div className="text-center">
        <p aria-hidden="true" className="text-4xl font-bold tracking-tight text-slate-900">
          {APP_NAME.split("").map((char, i) => (
            <span
              key={i}
              className="logo-reveal-letter inline-block"
              style={{ animationDelay: `${0.35 + i * 0.06}s` }}
            >
              {char === " " ? "\u00A0" : char}
            </span>
          ))}
        </p>
        <p className="logo-reveal-tagline mt-1 px-4 text-sm font-medium text-slate-500">AI-assisted drug reaction assessment</p>
      </div>

      {/* Progress bar */}
      <div aria-hidden="true" className="h-1 w-40 overflow-hidden rounded-full bg-blue-100">
        <div className="logo-reveal-bar-fill h-full rounded-full bg-blue-600" />
      </div>
    </div>
  );
}
