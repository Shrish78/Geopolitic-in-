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
  getRelatedCountriesForArticles,
  mapArticleToIntelCategories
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
    if (!profile) return { count: 0, categories: [], related: [] };
    const matched = articles.filter((a) => articleMatchesCountry(a, profile.name));
    const catCounts = new Map();
    for (const a of matched) {
      for (const cat of mapArticleToIntelCategories(a)) {
        catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
      }
    }
    const categories = Array.from(catCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));

    const related = getRelatedCountriesForArticles(matched, profile.name, 6);
    return { count: matched.length, categories, related };
  }, [profile, articles]);

  if (!profile) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${profile.name} country profile`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 dark:bg-[#080E15]/80 backdrop-blur-[3px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-[#101923] text-[#111111] dark:text-[#F3F2ED] rounded-t-xl sm:rounded-lg border border-[#E5E7EB] dark:border-[#1E2E3B] shadow-editorial overflow-hidden"
      >
        {/* Top Bar */}
        <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-[#1E2E3B] flex items-start justify-between gap-3 bg-[#F8F8F7] dark:bg-[#080E15]/80 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="text-3xl leading-none select-none mt-0.5 shrink-0"
              role="img"
              aria-label={`${profile.name} flag`}
            >
              {profile.flag}
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] uppercase font-semibold">
                Country Profile · {profile.code}
              </p>
              <h3 className="font-serif text-xl font-bold leading-snug text-[#111111] dark:text-[#F3F2ED] truncate">
                {profile.name}
              </h3>
              <p className="text-xs text-[#525252] dark:text-[#AAB6C0] truncate">
                {profile.officialName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close country profile"
            className="w-8 h-8 rounded-md shrink-0 flex items-center justify-center text-[#525252] hover:text-[#111111] dark:text-[#AAB6C0] dark:hover:text-[#F3F2ED] hover:bg-[#E5E7EB]/60 dark:hover:bg-[#12313A] transition-colors"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Core Geographic & Diplomatic Reference Grid */}
          <div className="grid grid-cols-2 gap-3 pb-4 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
            <div>
              <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase flex items-center gap-1.5">
                <MapPin size={11} strokeWidth={1.75} aria-hidden="true" />
                Capital
              </p>
              <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F3F2ED] mt-1">
                {profile.capital}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase flex items-center gap-1.5">
                <Globe size={11} strokeWidth={1.75} aria-hidden="true" />
                Region
              </p>
              <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F3F2ED] mt-1">
                {profile.region}
                {profile.subregion && profile.subregion !== profile.region
                  ? ` · ${profile.subregion}`
                  : ""}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase flex items-center gap-1.5">
                <Shield size={11} strokeWidth={1.75} aria-hidden="true" />
                Strategic Theater
              </p>
              <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F3F2ED] mt-1">
                {profile.theater}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase flex items-center gap-1.5">
                <Landmark size={11} strokeWidth={1.75} aria-hidden="true" />
                Active Live Dispatches
              </p>
              <p className="font-mono text-[13px] font-bold text-[#C81E1E] dark:text-[#E99A38] mt-1 tabular-nums">
                {liveMetrics.count} {liveMetrics.count === 1 ? "article" : "articles"}
              </p>
            </div>
          </div>

          {/* Geopolitical Overview */}
          <div>
            <h4 className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-1.5">
              Strategic Overview
            </h4>
            <p className="text-[13px] leading-relaxed text-[#374151] dark:text-[#AAB6C0]">
              {profile.overview}
            </p>
          </div>

          {/* Blocs & Strategic Domains */}
          {profile.blocs.length > 0 && (
            <div>
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-1.5">
                Key Multilateral Groupings
              </h4>
              <p className="text-[13px] text-[#111111] dark:text-[#F3F2ED] leading-relaxed">
                {profile.blocs.join("  ·  ")}
              </p>
            </div>
          )}

          {profile.strategicDomains.length > 0 && (
            <div>
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-1.5">
                Primary Strategic Domains
              </h4>
              <ul className="space-y-1 text-[13px] text-[#374151] dark:text-[#AAB6C0]">
                {profile.strategicDomains.map((domain) => (
                  <li key={domain} className="flex items-start gap-2">
                    <span className="text-[#C81E1E] dark:text-[#E99A38] font-mono text-xs mt-0.5">
                      —
                    </span>
                    <span>{domain}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Desk Coverage Breakdown */}
          {liveMetrics.categories.length > 0 && (
            <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-2">
                Active Desk Coverage
              </h4>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px] text-[#111111] dark:text-[#F3F2ED] tabular-nums">
                {liveMetrics.categories.map((cat) => (
                  <span key={cat.name}>
                    {cat.name}{" "}
                    <span className="text-[#525252] dark:text-[#247C83]">({cat.count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Co-mentioned Related Countries */}
          {liveMetrics.related.length > 0 && (
            <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
              <h4 className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-2">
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
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] dark:border-[#247C83]/45 bg-[#F8F8F7] dark:bg-[#12313A] hover:border-[#111111] dark:hover:border-[#E99A38] text-xs font-medium text-[#111111] dark:text-[#F3F2ED] transition-colors"
                  >
                    <span>{rel.flag}</span>
                    <span>{rel.name}</span>
                    <span className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] tabular-nums">
                      ({rel.sharedArticles})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7] dark:bg-[#080E15]/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <Link
            href={`/country/${profile.slug}`}
            onClick={onClose}
            className="flex-1 min-h-[42px] px-4 py-2 rounded-md bg-[#111111] dark:bg-[#E99A38] hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A] text-white dark:text-[#080E15] font-mono text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Radar size={14} strokeWidth={1.85} aria-hidden="true" />
            <span>Open Country Intelligence</span>
            <ArrowUpRight size={14} strokeWidth={1.85} aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => {
              onViewLatestNews(profile);
              onClose();
            }}
            className="min-h-[42px] px-4 py-2 rounded-md border border-[#D1D5DB] dark:border-[#247C83]/50 bg-white dark:bg-[#12313A] hover:border-[#111111] dark:hover:border-[#E99A38] text-[#111111] dark:text-[#F3F2ED] font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Newspaper size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>View Latest News</span>
          </button>
        </div>
      </div>
    </div>
  );
}
