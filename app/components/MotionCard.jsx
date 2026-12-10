"use client";

import { useEffect, useRef, useState } from "react";

// Shared singleton IntersectionObserver so hundreds of cards never spawn multiple observers
let sharedObserver = null;
const observerCallbacks = new WeakMap();

function getSharedRevealObserver() {
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
    return null;
  }
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = observerCallbacks.get(entry.target);
            if (cb) {
              cb();
              observerCallbacks.delete(entry.target);
            }
            sharedObserver?.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -30px 0px", threshold: 0.04 }
    );
  }
  return sharedObserver;
}

/**
 * MotionCard — Zero-redesign wrapper that adds:
 * - Subtle pointer-following 3D perspective tilt on desktop fine pointers (<= 2.2deg)
 * - Soft specular edge highlight without altering card layout or colors
 * - Smooth staggered scroll-reveal via a single shared IntersectionObserver
 * - Immediate visibility for above-the-fold cards (no LCP penalty)
 * - Lightweight tactile press feedback on mobile touch devices
 */
export default function MotionCard({
  as: Tag = "article",
  className = "",
  staggerIndex = 0,
  immediate = false,
  tilt = true,
  children,
  ...rest
}) {
  const elRef = useRef(null);
  const rafRef = useRef(0);
  const finePointerRef = useRef(false);

  // Start visible if immediate or SSR to prevent layout shift / blank SSR content
  const [revealed, setRevealed] = useState(immediate);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    finePointerRef.current =
      !prefersReduced &&
      Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches);

    if (immediate || prefersReduced) {
      setRevealed(true);
      return;
    }

    const node = elRef.current;
    if (!node) return;

    // If already near/above viewport on mount, reveal immediately
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      setRevealed(true);
      return;
    }

    const obs = getSharedRevealObserver();
    if (!obs) {
      setRevealed(true);
      return;
    }

    observerCallbacks.set(node, () => setRevealed(true));
    obs.observe(node);

    return () => {
      observerCallbacks.delete(node);
      obs.unobserve(node);
    };
  }, [immediate]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e) => {
    if (!tilt || !finePointerRef.current || !elRef.current) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const node = elRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));

      // Subtle, executive Bloomberg/Apple tilt (max +/- 2.1 degrees)
      const ry = ((px - 0.5) * 4.2).toFixed(2);
      const rx = ((0.5 - py) * 3.6).toFixed(2);

      node.style.setProperty("--rx", `${rx}deg`);
      node.style.setProperty("--ry", `${ry}deg`);
      node.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
      node.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const node = elRef.current;
    if (!node) return;
    node.style.setProperty("--rx", "0deg");
    node.style.setProperty("--ry", "0deg");
  };

  const delayMs = immediate ? 0 : Math.min(staggerIndex, 5) * 45;

  return (
    <Tag
      ref={elRef}
      onPointerMove={tilt ? handlePointerMove : undefined}
      onPointerLeave={tilt ? handlePointerLeave : undefined}
      style={delayMs > 0 && !revealed ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`geo-motion-card ${revealed ? "geo-reveal-visible" : "geo-reveal-hidden"} ${className}`.trim()}
      {...rest}
    >
      {children}
    </Tag>
  );
}
