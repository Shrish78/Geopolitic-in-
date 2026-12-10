"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Smooth RAF-driven reading progress bar pinned cleanly under the sticky Brief header.
 * Zero React re-renders during scroll; purely compositor transform: scaleX().
 */
export function BriefReadingProgress() {
  const barRef = useRef(null);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = barRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const pct = max <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / max));
      el.style.transform = `scaleX(${pct})`;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="h-[2px] w-full bg-[#1E2E3B]/70 overflow-hidden"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-gradient-to-r from-[#E99A38] via-[#F2A64A] to-[#247C83]"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}

/**
 * Progressive scroll-reveal wrapper for each Brief article card.
 * Keeps card #0 immediately visible for zero LCP penalty while revealing
 * subsequent Brief cards smoothly as the reader scrolls.
 */
export function BriefAnimatedCard({ index = 0, className = "", children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(index === 0);

  useEffect(() => {
    if (index === 0) {
      setVisible(true);
      return;
    }
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node) return;
    if (node.getBoundingClientRect().top < window.innerHeight * 0.95) {
      setVisible(true);
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: "0px 0px -40px 0px", threshold: 0.03 }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [index]);

  return (
    <article
      ref={ref}
      className={`${className} transition-[opacity,transform,border-color] duration-500 ease-out hover:border-[#247C83]/80 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
      }`}
    >
      {children}
    </article>
  );
}

/**
 * Smooth CSS grid-row expandable/collapsible wrapper for secondary Brief intelligence
 * sections. Starts expanded so all 9 verified sections remain immediately readable
 * and SSR-visible while giving readers buttery expand/collapse control.
 */
export function BriefCollapsibleAnalysis({ sectionCount = 0, children }) {
  const [expanded, setExpanded] = useState(true);

  if (!sectionCount) return null;

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between gap-2 pb-1">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#247C83]">
          Structured Intelligence Breakdown
        </span>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#AAB6C0] hover:text-[#E99A38] px-2 py-1 rounded border border-[#1E2E3B] hover:border-[#E99A38]/50 bg-[#080E15]/60 transition-colors"
        >
          <span>{expanded ? "Collapse Analysis" : "Expand Analysis"}</span>
          <ChevronDown
            size={12}
            aria-hidden="true"
            className={`transition-transform duration-200 ${expanded ? "rotate-180" : "rotate-0"}`}
          />
        </button>
      </div>

      <div className="geo-accordion" data-collapsed={expanded ? "false" : "true"}>
        <div className="geo-accordion-inner space-y-5 pt-2">{children}</div>
      </div>
    </div>
  );
}
