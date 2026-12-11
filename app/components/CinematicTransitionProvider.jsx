"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const COUNTRY_TRANSITION_EVENT = "geo:country-transition";

/**
 * Triggers a brief, non-blocking cinematic country lock-on HUD overlay
 * (illuminated reticle + rotating orbital rings + subtle particles)
 * whenever the user transitions into a country intelligence view.
 */
export function dispatchCountryTransition(countryInfo) {
  if (typeof window === "undefined" || !countryInfo) return;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    window.dispatchEvent(
      new CustomEvent(COUNTRY_TRANSITION_EVENT, {
        detail: {
          name: countryInfo.name || "",
          iso2: countryInfo.iso2 || "",
          flag: countryInfo.flag || "",
          region: countryInfo.region || ""
        }
      })
    );
  } catch {
    // ignore
  }
}

export default function CinematicTransitionProvider({ children }) {
  const pathname = usePathname();
  const [navProgress, setNavProgress] = useState(0);
  const [navActive, setNavActive] = useState(false);
  const [countryHud, setCountryHud] = useState(null);

  const prevPathnameRef = useRef(pathname);
  const progressTimerRef = useRef(null);
  const finishTimerRef = useRef(null);
  const hudTimerRef = useRef(null);
  const isPopNavigationRef = useRef(false);

  // Track browser Back/Forward so feed scroll position restores cleanly
  useEffect(() => {
    const onPopState = () => {
      isPopNavigationRef.current = true;
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Start subtle top progress sweep on internal link clicks (never delays or intercepts navigation)
  // Also save current feed scrollY before opening an article so browser Back restores exact position
  useEffect(() => {
    const handleClick = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      const anchor = e.target?.closest?.("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      const target = anchor.getAttribute("target");
      if (!href || target === "_blank" || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      if (href.startsWith("http://") || href.startsWith("https://")) {
        try {
          const url = new URL(href);
          if (url.origin !== window.location.origin) return;
        } catch {
          return;
        }
      }

      // Skip if clicking exact same path
      const nextPath = href.split("?")[0].split("#")[0];
      if (nextPath === window.location.pathname && !href.includes("?")) return;

      // Save feed scroll position when navigating from a feed route to an article/detail page
      try {
        const currentKey = `${window.location.pathname}${window.location.search}`;
        sessionStorage.setItem(`geo_scroll:${currentKey}`, String(window.scrollY || 0));
      } catch {
        // ignore storage restrictions
      }
      isPopNavigationRef.current = false;

      clearTimeout(progressTimerRef.current);
      clearTimeout(finishTimerRef.current);
      setNavActive(true);
      setNavProgress(35);
      progressTimerRef.current = setTimeout(() => setNavProgress(78), 100);
      // Failsafe cleanup in case navigation is cancelled
      finishTimerRef.current = setTimeout(() => {
        setNavProgress(100);
        setTimeout(() => {
          setNavActive(false);
          setNavProgress(0);
        }, 160);
      }, 2600);
    };

    document.addEventListener("click", handleClick, { capture: true, passive: true });
    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
      clearTimeout(progressTimerRef.current);
      clearTimeout(finishTimerRef.current);
    };
  }, []);

  // Complete top hairline immediately on route change — zero whole-page animation delay
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;

      // Restore saved scroll position immediately when returning via browser Back/Forward
      if (isPopNavigationRef.current) {
        isPopNavigationRef.current = false;
        try {
          const key = `${window.location.pathname}${window.location.search}`;
          const savedY = Number(sessionStorage.getItem(`geo_scroll:${key}`));
          if (Number.isFinite(savedY) && savedY > 0) {
            requestAnimationFrame(() => {
              window.scrollTo({ top: savedY, left: 0, behavior: "instant" });
            });
          }
        } catch {
          // ignore
        }
      }

      clearTimeout(progressTimerRef.current);
      clearTimeout(finishTimerRef.current);
      setNavActive(true);
      setNavProgress(100);
      finishTimerRef.current = setTimeout(() => {
        setNavActive(false);
        setNavProgress(0);
      }, 140);
    }
  }, [pathname]);

  // Listen for cinematic country selection lock-on transitions
  useEffect(() => {
    const onCountryTransition = (event) => {
      const detail = event?.detail;
      if (!detail || !detail.name) return;
      clearTimeout(hudTimerRef.current);
      setCountryHud({ ...detail, id: Date.now() });
      hudTimerRef.current = setTimeout(() => {
        setCountryHud(null);
      }, 640);
    };

    window.addEventListener(COUNTRY_TRANSITION_EVENT, onCountryTransition);
    return () => {
      window.removeEventListener(COUNTRY_TRANSITION_EVENT, onCountryTransition);
      clearTimeout(hudTimerRef.current);
    };
  }, []);

  return (
    <>
      {/* Precision top-edge route transition sweep (zero layout shift, non-blocking) */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-[70] h-[2px] pointer-events-none overflow-hidden"
        style={{
          opacity: navActive ? 1 : 0,
          transition: "opacity 220ms ease"
        }}
      >
        <div
          className="h-full w-full bg-gradient-to-r from-[#C81E1E] via-[#E99A38] to-[#247C83] origin-left"
          style={{
            transform: `scaleX(${navProgress / 100})`,
            transition: "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)"
          }}
        />
      </div>

      {/* Brief non-blocking cinematic Country Lock-On HUD (Part 2C) */}
      {countryHud && (
        <div
          key={countryHud.id}
          aria-hidden="true"
          className="fixed inset-0 z-[65] pointer-events-none flex items-center justify-center p-4"
        >
          <div className="geo-hud-lock relative flex flex-col items-center justify-center px-7 py-5 rounded-lg bg-[#080E15]/88 border border-[#247C83]/70 text-[#F3F2ED] shadow-2xl">
            {/* Rotating orbital rings & illuminated target marker */}
            <div className="relative w-16 h-16 flex items-center justify-center mb-2.5">
              <svg
                viewBox="0 0 80 80"
                className="absolute inset-0 w-full h-full geo-orbit-spin"
                fill="none"
              >
                <circle
                  cx="40"
                  cy="40"
                  r="34"
                  stroke="#247C83"
                  strokeWidth="1"
                  strokeDasharray="10 6 3 6"
                  strokeOpacity="0.85"
                />
                <circle cx="74" cy="40" r="2.2" fill="#E99A38" />
              </svg>
              <svg
                viewBox="0 0 80 80"
                className="absolute inset-0 w-full h-full geo-orbit-spin-reverse"
                fill="none"
              >
                <circle
                  cx="40"
                  cy="40"
                  r="24"
                  stroke="#E99A38"
                  strokeWidth="1"
                  strokeDasharray="6 8"
                  strokeOpacity="0.7"
                />
                <circle cx="40" cy="16" r="1.8" fill="#247C83" />
              </svg>
              <span className="absolute w-7 h-7 rounded-full border border-[#E99A38]/70 geo-radar-ring" />
              <span className="relative text-xl leading-none select-none">
                {countryHud.flag || "🌐"}
              </span>
            </div>

            <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] text-[#E99A38]">
              COUNTRY INTELLIGENCE FOCUS
            </p>
            <p className="font-serif text-lg font-bold tracking-tight text-[#F3F2ED] mt-0.5">
              {countryHud.name}
              {countryHud.iso2 ? (
                <span className="ml-1.5 font-mono text-[11px] font-semibold text-[#247C83]">
                  {countryHud.iso2}
                </span>
              ) : null}
            </p>
            {countryHud.region && (
              <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#AAB6C0] mt-0.5">
                {countryHud.region}
              </p>
            )}
          </div>
        </div>
      )}

      {children}
    </>
  );
}
