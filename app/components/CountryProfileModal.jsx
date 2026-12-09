"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import {
  X,
  Radar,
  Newspaper,
  Globe,
  MapPin,
  Landmark,
  Shield,
  ArrowUpRight
} from "lucide-react";
import {
  articleMatchesCountry,
  getRelatedCountriesForArticles
} from "../lib/countries";

export default function CountryProfileModal({
  profile,
  articles = [],
  onClose,
  onViewLatestNews,
  onSelectRelatedCountry
}) {
  useEffect(() => {
    if (!profile) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [profile, onClose]);

  const liveMetrics = useMemo(() => {
    if (!profile) return { count: 0, publishers: [], related: [] };
    const matched = articles.filter((a) => articleMatchesCountry(a, profile.name));
    const pubCounts = new Map();
    for (const a of matched) {
      const name = (a.source_name || "International Wire").trim();
      pubCounts.set(name, (pubCounts.get(name) || 0) + 1);
    }
    const publishers = Array.from(pubCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }));

    const related = getRelatedCountriesForArticles(matched, profile.name, 6);
    return { count: matched.length, publishers, related };
  }, [profile, articles]);

  if (!profile) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${profile.name} country profile`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-[#111318] text-zinc-950 dark:text-zinc-100 rounded-t-xl sm:rounded-lg border border-zinc-200 dark:border-white/[0.12] shadow-2xl overflow-hidden"
      >
        {/* Top Bar */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-white/[0.08] flex items-start justify-between gap-3 bg-zinc-50 dark:bg-white/[0.02] shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="text-3xl leading-none select-none mt-0.5 shrink-0"
              role="img"
              aria-label={`${profile.name} flag`}
            >
              {profile.flag}
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.14em] text-red-600 dark:text-sky-300/90 uppercase">
                Country Profile · {profile.code}
              </p>
              <h3 className="font-serif text-xl font-bold leading-snug text-zinc-950 dark:text-white truncate">
                {profile.name}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {profile.officialName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close country profile"
            className="w-8 h-8 rounded-md shrink-0 flex items-center justify-center text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] transition-colors"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Core Geographic & Diplomatic Reference Grid */}
          <div className="grid grid-cols-2 gap-3 pb-4 border-b border-zinc-200/80 dark:border-white/[0.08]">
            <div>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 uppercase flex items-center gap-1.5">
                <MapPin size={11} strokeWidth={1.75} aria-hidden="true" />
                Capital
              </p>
              <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                {profile.capital}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 uppercase flex items-center gap-1.5">
                <Globe size={11} strokeWidth={1.75} aria-hidden="true" />
                Region
              </p>
              <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                {profile.region}
                {profile.subregion && profile.subregion !== profile.region
                  ? ` · ${profile.subregion}`
                  : ""}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 uppercase flex items-center gap-1.5">
                <Shield size={11} strokeWidth={1.75} aria-hidden="true" />
                Strategic Theater
              </p>
              <p className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                {profile.theater}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 uppercase flex items-center gap-1.5">
                <Landmark size={11} strokeWidth={1.75} aria-hidden="true" />
                Active Live Dispatches
              </p>
              <p className="font-mono text-[13px] font-bold text-red-600 dark:text-sky-300 mt-1 tabular-nums">
                {liveMetrics.count} {liveMetrics.count === 1 ? "article" : "articles"}
              </p>
            </div>
          </div>

          {/* Geopolitical Overview */}
          <div>
            <h4 className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 dark:text-zinc-400 uppercase mb-1.5">
              Strategic Overview
            </h4>
            <p className="text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
              {profile.overview}
            </p>
          </div>

          {/* Blocs & Strategic Domains */}
          {profile.blocs.length > 0 && (
            <div>
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 dark:text-zinc-400 uppercase mb-1.5">
                Key Multilateral Groupings
              </h4>
              <p className="text-[13px] text-zinc-800 dark:text-zinc-200 leading-relaxed">
                {profile.blocs.join("  ·  ")}
              </p>
            </div>
          )}

          {profile.strategicDomains.length > 0 && (
            <div>
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 dark:text-zinc-400 uppercase mb-1.5">
                Primary Strategic Domains
              </h4>
              <ul className="space-y-1 text-[13px] text-zinc-700 dark:text-zinc-300">
                {profile.strategicDomains.map((domain) => (
                  <li key={domain} className="flex items-start gap-2">
                    <span className="text-red-600 dark:text-sky-400 font-mono text-xs mt-0.5">
                      —
                    </span>
                    <span>{domain}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Live Sources Covering This Country */}
          {liveMetrics.publishers.length > 0 && (
            <div className="pt-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 dark:text-zinc-400 uppercase mb-2">
                Active Source Coverage
              </h4>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-zinc-700 dark:text-zinc-300 tabular-nums">
                {liveMetrics.publishers.map((pub) => (
                  <span key={pub.name}>
                    {pub.name}{" "}
                    <span className="text-zinc-400 dark:text-zinc-500">({pub.count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Co-mentioned Related Countries */}
          {liveMetrics.related.length > 0 && (
            <div className="pt-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-zinc-500 dark:text-zinc-400 uppercase mb-2">
                Related Countries in Current Coverage
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {liveMetrics.related.map((rel) => (
                  <button
                    key={rel.name}
                    type="button"
                    onClick={() => {
                      if (onSelectRelatedCountry) {
                        onSelectRelatedCountry(rel.name);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] hover:border-red-600 dark:hover:border-sky-400/50 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
                  >
                    <span>{rel.flag}</span>
                    <span>{rel.name}</span>
                    <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                      ({rel.sharedArticles})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-white/[0.08] bg-zinc-50 dark:bg-white/[0.02] flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <Link
            href={`/country/${profile.slug}`}
            onClick={onClose}
            className="flex-1 min-h-[42px] px-4 py-2 rounded-md bg-zinc-950 dark:bg-red-600 hover:bg-red-600 dark:hover:bg-red-500 text-white font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Radar size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Open Country Intelligence</span>
            <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => {
              onViewLatestNews(profile);
              onClose();
            }}
            className="min-h-[42px] px-4 py-2 rounded-md border border-zinc-300 dark:border-white/[0.14] bg-white dark:bg-white/[0.04] hover:border-zinc-900 dark:hover:border-white/30 text-zinc-900 dark:text-zinc-100 font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Newspaper size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>View Latest News</span>
          </button>
        </div>
      </div>
    </div>
  );
}
