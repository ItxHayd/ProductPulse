"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Phrases that rotate in the hero heading: "AI finds products that ___."
 * Kept to similar rendered widths so the sentence length stays nearly
 * constant; "print money" stays first — it's the brand line the footer
 * tagline uses.
 */
const PHRASES = ["print money", "sell for you", "win a niche", "scale faster"];

const HOLD_MS = 2800; // how long each phrase stays readable
const SWAP_MS = 420; // roll duration (kept literal for the Tailwind classes below)
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/**
 * Rotating phrase for the hero H1 — a quiet "slot roll": the outgoing
 * phrase rolls up out of the box while the incoming one rolls in from
 * below. The box itself animates its width to the new phrase, so the
 * period that follows glides instead of jumping. Honors
 * prefers-reduced-motion by rendering "print money" statically.
 */
export function RotatingPhrase() {
  const [index, setIndex] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [widths, setWidths] = useState<number[]>([]);
  const phraseRefs = useRef<Array<HTMLSpanElement | null>>([]);

  // Honor prefers-reduced-motion (listen for live changes too).
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Measure every phrase's rendered width so the container (and the
  // period after it) can slide instead of jumping. Re-measure when the
  // webfonts finish loading and on resize.
  useLayoutEffect(() => {
    const measure = () =>
      setWidths(phraseRefs.current.map((el) => (el ? el.getBoundingClientRect().width : 0)));
    measure();
    document.fonts?.ready.then(() => measure()).catch(() => {});
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // The loop.
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % PHRASES.length), HOLD_MS);
    return () => window.clearInterval(id);
  }, [reduced]);

  const prev = (index + PHRASES.length - 1) % PHRASES.length;
  const activeWidth = reduced ? undefined : widths[index] || undefined;

  return (
    <span
      className="relative inline-block overflow-hidden whitespace-nowrap pb-[14px] -mb-[14px]"
      style={reduced ? undefined : { width: activeWidth !== undefined ? activeWidth + 0.6 : undefined, transition: `width ${SWAP_MS}ms ${EASE}` }}
    >
      {/* In-flow invisible sizer: gives the box its height and baseline,
          matching the H1 line exactly, so the absolutely-positioned
          phrases below align on the same baseline. */}
      <span aria-hidden="true" className="invisible select-none">
        {PHRASES[0]}
      </span>

      {PHRASES.map((phrase, i) => {
        const role = i === index ? "active" : i === prev ? "exit" : "idle";
        return (
          <span
            key={phrase}
            ref={(el) => {
              phraseRefs.current[i] = el;
            }}
            className={`font-editorial italic font-normal text-jade-emerald absolute left-0 top-[2px] ${
              reduced ? "" : "transition-[opacity,transform] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] "
            }${
              role === "active"
                ? "translate-y-0 opacity-100"
                : role === "exit"
                  ? "-translate-y-full opacity-0"
                  : "translate-y-full opacity-0"
            }`}
          >
            {phrase}
          </span>
        );
      })}
    </span>
  );
}
