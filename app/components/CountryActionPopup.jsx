"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Radar, Newspaper, BookOpen, ChevronRight, X } from "lucide-react";

const POPUP_WIDTH = 296;
const POPUP_ESTIMATED_HEIGHT = 276;
const VIEWPORT_MARGIN = 12;

export default function CountryActionPopup({
  profile,
  anchorRect,
  articleCount = 0,
  onClose,
  onViewLatestNews,
  onExploreProfile,
  onViewIntelligence
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!profile) {
      setVisible(false);
      return;
    }

    const frame = requestAnimationFrame(() => setVisible(true));

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [profile, onClose]);

  if (!profile) return null;

  const intelHref = `/country/${profile.slug}`;

  // Compute smart clamped desktop positioning near the clicked country
  let desktopStyle = undefined;
  if (typeof window !== "undefined" && anchorRect && window.innerWidth >= 640) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = anchorRect.left + anchorRect.width / 2 - POPUP_WIDTH / 2;
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, vw - POPUP_WIDTH - VIEWPORT_MARGIN));

    const spaceBelow = vh - anchorRect.bottom;
    const placeBelow = spaceBelow >= POPUP_ESTIMATED_HEIGHT + 16 || anchorRect.top < POPUP_ESTIMATED_HEIGHT;

    let top = placeBelow
      ? anchorRect.bottom + 8
      : anchorRect.top - POPUP_ESTIMATED_HEIGHT - 8;
    top = Math.max(VIEWPORT_MARGIN, Math.min(top, vh - POPUP_ESTIMATED_HEIGHT - VIEWPORT_MARGIN));

    desktopStyle = { top: `${Math.round(top)}px`, left: `${Math.round(left)}px`, width: `${POPUP_WIDTH}px` };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${profile.name} country actions`}
      className={`fixed inset-0 z-50 transition-opacity duration-150 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Subtle backdrop — slightly stronger on mobile sheet, light on desktop popover */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/45 sm:bg-black/20 backdrop-blur-[1px]"
        aria-hidden="true"
      />

      {/* Popup container: bottom sheet on mobile, smart anchored card on desktop */}
      <div
        style={desktopStyle}
        onClick={(e) => e.stopPropagation()}
        className={`fixed inset-x-3 bottom-3 sm:inset-auto ${
          desktopStyle ? "" : "sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[296px]"
        } max-w-md mx-auto sm:mx-0 rounded-lg bg-white dark:bg-[#111318] text-zinc-950 dark:text-zinc-100 border border-zinc-200 dark:border-white/[0.12] shadow-2xl overflow-hidden transition-all duration-150 ease-out ${
          visible
            ? "opacity-100 translate-y-0 scale-100"
            : "opacity-0 translate-y-2 sm:translate-y-1 sm:scale-[0.98]"
        }`}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-zinc-50/80 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="text-xl leading-none select-none shrink-0"
              role="img"
              aria-label={`${profile.name} flag`}
            >
              {profile.flag}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-serif text-[15px] font-bold leading-tight truncate text-zinc-950 dark:text-zinc-50">
                  {profile.name}
                </h3>
                <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 shrink-0">
                  {profile.iso2}
                </span>
              </div>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 truncate tabular-nums">
                {profile.region} · {articleCount} {articleCount === 1 ? "dispatch" : "dispatches"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close country options"
            className="w-8 h-8 rounded-md shrink-0 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-white/[0.07] transition-colors"
          >
            <X size={15} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Action List */}
        <div className="p-2 space-y-1">
          {/* 1. View Country Intelligence */}
          <Link
            href={intelHref}
            onClick={() => {
              if (onViewIntelligence) onViewIntelligence(profile);
              onClose();
            }}
            className="group w-full min-h-[48px] px-3 py-2.5 rounded-md flex items-center justify-between gap-3 bg-zinc-950 dark:bg-white/[0.08] text-white hover:bg-red-600 dark:hover:bg-red-600 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-600"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-7 h-7 rounded-md bg-white/10 flex items-center justify-center shrink-0 text-white">
                <Radar size={15} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-tight truncate">
                  View Country Intelligence
                </span>
                <span className="block text-[11px] text-zinc-300 group-hover:text-white/90 truncate mt-0.5">
                  AI brief, analysis &amp; category wire
                </span>
              </span>
            </span>
            <ChevronRight
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-zinc-300 group-hover:text-white group-hover:translate-x-0.5 transition-transform"
            />
          </Link>

          {/* 2. View Latest News */}
          <button
            type="button"
            onClick={() => {
              onViewLatestNews(profile);
              onClose();
            }}
            className="group w-full min-h-[48px] px-3 py-2.5 rounded-md flex items-center justify-between gap-3 text-left text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-300 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                <Newspaper size={15} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-tight truncate">
                  View Latest News
                </span>
                <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  Filter live dispatches for {profile.name}
                </span>
              </span>
            </span>
            <ChevronRight
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-transform"
            />
          </button>

          {/* 3. Explore Country Profile */}
          <button
            type="button"
            onClick={() => {
              onExploreProfile(profile);
              onClose();
            }}
            className="group w-full min-h-[48px] px-3 py-2.5 rounded-md flex items-center justify-between gap-3 text-left text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-400"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-300 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                <BookOpen size={15} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold leading-tight truncate">
                  Explore Country Profile
                </span>
                <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  Strategic overview, blocs &amp; key domains
                </span>
              </span>
            </span>
            <ChevronRight
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 text-zinc-400 group-hover:text-zinc-700 dark:group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-transform"
            />
          </button>
        </div>
      </div>
    </div>
  );
}
