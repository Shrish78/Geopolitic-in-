"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Clock, ArrowUpRight, TrendingUp, TrendingDown } from "lucide-react";
import EditorialImage from "./EditorialImage";
import HighlightedHeadline from "./HighlightedHeadline";
import MotionCard from "./MotionCard";
import {
  generateArticleSlug,
  estimateReadingMinutes,
  isDuplicateHeadlineText
} from "../lib/articles";
import { getArticleCountries, normalizeCountryName } from "../lib/countries";

function formatShortTime(ts, nowMs = null) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  if (typeof nowMs === "number") {
    const diffMin = Math.max(0, Math.floor((nowMs - d.getTime()) / 60000));
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
  }
  return d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short"
  });
}

function formatDateStamp(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

export const VerifiedMarketsBar = memo(function VerifiedMarketsBar({ quotes }) {
  if (!Array.isArray(quotes) || quotes.length === 0) return null;

  return (
    <div
      aria-label="Verified global markets"
      className="px-4 sm:px-6 lg:px-8 py-2 border-b border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7] dark:bg-[#101923]"
    >
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
        <span className="shrink-0 inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] pr-2.5 border-r border-[#D1D5DB] dark:border-[#12313A]">
          <span className="w-1.5 h-1.5 bg-[#C81E1E] dark:bg-[#E99A38]" />
          MARKETS
        </span>
        <div className="flex items-center gap-5 shrink-0 font-mono text-[11px] tabular-nums">
          {quotes.map((q) => {
            const pct = Number(q.changePercent ?? q.changePct ?? 0);
            const isUp = pct >= 0;
            const changeLabel =
              q.formattedChange || `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
            return (
              <div key={q.symbol} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-semibold text-[#111111] dark:text-[#F3F2ED]">{q.label}</span>
                <span className="text-[#4B5563] dark:text-[#AAB6C0]">{q.formattedPrice}</span>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold ${
                    isUp
                      ? "text-[#15803D] dark:text-[#4ADE80]"
                      : "text-[#C81E1E] dark:text-[#F87171]"
                  }`}
                >
                  {isUp ? (
                    <TrendingUp size={11} strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <TrendingDown size={11} strokeWidth={2} aria-hidden="true" />
                  )}
                  {changeLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export const LeadAndLatestSection = memo(function LeadAndLatestSection({
  lead,
  latestHeadlines = [],
  savedIds = [],
  failedImages = {},
  onMarkImageFailed,
  onToggleSave,
  onOpenCountryPopup,
  selectedCountry = "ALL"
}) {
  const [nowMs, setNowMs] = useState(null);
  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  if (!lead) return null;

  const leadSlug = generateArticleSlug(lead);
  const leadHref = `/news/${leadSlug}`;
  const leadSaved = savedIds.includes(lead.id);
  const leadTakeaways = Array.isArray(lead.takeaways) && lead.takeaways.length > 0
    ? lead.takeaways.slice(0, 3)
    : Array.isArray(lead.key_points) && lead.key_points.length > 0
      ? lead.key_points.slice(0, 3)
      : Array.isArray(lead.executive_takeaways) && lead.executive_takeaways.length > 0
        ? lead.executive_takeaways.slice(0, 3)
        : [];
  const leadReadMin = estimateReadingMinutes([lead.title, lead.summary, ...leadTakeaways]);
  const leadCountries = getArticleCountries(lead).slice(0, 4);

  return (
    <section className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 border-b-2 border-[#111111] dark:border-[#247C83]/50 bg-white dark:bg-[#080E15]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8">
        {/* LEFT 7 COLS: LEAD INTERNATIONAL STORY */}
        <article className="lg:col-span-7 lg:pr-7 lg:border-r border-[#E5E7EB] dark:border-[#12313A]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <span className="w-2 h-2 bg-[#C81E1E] inline-block" aria-hidden="true" />
              <span className="text-[#C81E1E] dark:text-[#E99A38]">
                LEAD INTERNATIONAL DISPATCH
              </span>
              {lead.category && (
                <>
                  <span className="text-[#D1D5DB] dark:text-[#247C83]">·</span>
                  <span className="text-[#525252] dark:text-[#AAB6C0]">{lead.category}</span>
                </>
              )}
              {lead.region && (
                <>
                  <span className="text-[#D1D5DB] dark:text-[#247C83]">·</span>
                  <span className="text-[#525252] dark:text-[#AAB6C0]">{lead.region}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0]">
              <Clock size={11} strokeWidth={1.8} aria-hidden="true" />
              <span>{formatShortTime(lead.published_at || lead.created_at, nowMs)}</span>
              <span>· {leadReadMin} min read</span>
            </div>
          </div>

          <Link href={leadHref} prefetch={false} className="block group">
            <div className="mb-4 border border-[#E5E7EB] dark:border-[#12313A] overflow-hidden bg-[#F8F8F7] dark:bg-[#101923]">
              <EditorialImage
                src={failedImages[lead.id] ? null : lead.image_url}
                alt={lead.title}
                variant="hero"
                priority
                aspectClass="aspect-[16/9]"
                fallbackKicker={lead.category || "GEOPOLITIC.IN · LEAD DISPATCH"}
                fallbackRegion={lead.region || "GLOBAL"}
                fallbackTitle={lead.title}
                onUnavailable={() => onMarkImageFailed?.(lead.id)}
              />
            </div>

            <h2 className="font-serif text-[26px] sm:text-[34px] lg:text-[38px] font-extrabold leading-[1.12] tracking-[-0.015em] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors mb-3">
              <HighlightedHeadline text={lead.title} />
            </h2>
          </Link>

          {lead.summary && !isDuplicateHeadlineText(lead.title, lead.summary) && (
            <p className="text-[15px] sm:text-[16px] leading-[1.65] text-[#374151] dark:text-[#AAB6C0] mb-4">
              {lead.summary}
            </p>
          )}

          {leadTakeaways.length > 0 && (
            <div className="mb-4 p-4 border-l-2 border-[#C81E1E] dark:border-[#E99A38] bg-[#F8F8F7] dark:bg-[#101923]">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#111111] dark:text-[#E99A38] mb-2">
                KEY DEVELOPMENTS
              </p>
              <ul className="space-y-1.5 text-[13px] text-[#374151] dark:text-[#F3F2ED]/90">
                {leadTakeaways.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-snug">
                    <span className="mt-1.5 w-1.5 h-1.5 bg-[#C81E1E] dark:bg-[#E99A38] shrink-0" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {leadCountries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mb-4">
              {leadCountries.map((country) => {
                const isActive = selectedCountry === country;
                const isPrimary = normalizeCountryName(lead.primary_country) === country;
                return (
                  <button
                    key={country}
                    type="button"
                    onClick={(e) => onOpenCountryPopup?.(country, e)}
                    className={`font-mono text-[10px] px-2 py-0.5 border transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-bold"
                        : isPrimary
                          ? "bg-[#111111] dark:bg-[#12313A] text-white dark:text-[#F3F2ED] border-[#111111] dark:border-[#247C83] hover:bg-[#C81E1E] dark:hover:border-[#E99A38]"
                          : "bg-white dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-[#D1D5DB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83]"
                    }`}
                  >
                    {country}
                  </button>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#12313A] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#525252] dark:text-[#AAB6C0]">
              <span className="font-semibold text-[#111111] dark:text-[#F3F2ED]">
                GEOPOLITIC.IN · {lead.region || "Global"} Desk
              </span>
              {lead.published_at && (
                <>
                  <span>·</span>
                  <span>{formatDateStamp(lead.published_at)}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToggleSave?.(lead.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 border font-mono text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                  leadSaved
                    ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38]"
                    : "bg-white dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-[#D1D5DB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83]"
                }`}
              >
                <Bookmark size={11} className={leadSaved ? "fill-current" : ""} aria-hidden="true" />
                {leadSaved ? "Saved" : "Save"}
              </button>

              <Link
                href={leadHref}
                prefetch={false}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#111111] dark:bg-[#E99A38] hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A] text-white dark:text-[#080E15] font-mono text-[10px] font-bold uppercase tracking-[0.12em] transition-colors"
              >
                Read Full Briefing
                <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </article>

        {/* RIGHT 5 COLS: LATEST HEADLINES COMPACT STACK */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b-2 border-[#111111] dark:border-[#247C83]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-[#C81E1E]" aria-hidden="true" />
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#111111] dark:text-[#F3F2ED]">
                LATEST HEADLINES
              </h2>
            </div>
            <span className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0]">
              VERIFIED WIRE
            </span>
          </div>

          <div className="divide-y divide-[#E5E7EB] dark:divide-[#12313A] flex-1">
            {latestHeadlines.map((item) => {
              const href = `/news/${generateArticleSlug(item)}`;
              const isSaved = savedIds.includes(item.id);
              return (
                <article
                  key={item.id}
                  className="py-3.5 first:pt-1 last:pb-0 flex items-start gap-3.5 group"
                >
                  <Link
                    href={href}
                    prefetch={false}
                    className="w-24 sm:w-28 shrink-0 border border-[#E5E7EB] dark:border-[#12313A] overflow-hidden bg-[#F8F8F7] dark:bg-[#101923]"
                  >
                    <EditorialImage
                      src={failedImages[item.id] ? null : item.image_url}
                      alt={item.title}
                      variant="thumbnail"
                      aspectClass="aspect-[4/3]"
                      fallbackKicker={item.category || "WORLD"}
                      fallbackRegion={item.region || "GLOBAL"}
                      onUnavailable={() => onMarkImageFailed?.(item.id)}
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] truncate">
                        {item.category || "WORLD"}
                        {item.region ? ` · ${item.region}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleSave?.(item.id)}
                        aria-label={isSaved ? "Remove bookmark" : "Bookmark article"}
                        className={`shrink-0 p-1 transition-colors ${
                          isSaved
                            ? "text-[#C81E1E] dark:text-[#E99A38]"
                            : "text-[#9CA3AF] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                        }`}
                      >
                        <Bookmark size={13} className={isSaved ? "fill-current" : ""} aria-hidden="true" />
                      </button>
                    </div>

                    <Link href={href} prefetch={false} className="block">
                      <h3 className="font-serif text-[15px] sm:text-[16px] font-bold leading-[1.28] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                    </Link>

                    <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0]">
                      <span className="truncate font-medium">
                        GEOPOLITIC.IN · {item.region || "Global"} Desk
                      </span>
                      <span>·</span>
                      <span className="shrink-0">
                        {formatShortTime(item.published_at || item.created_at, nowMs)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
});

export const BroadsheetPillarsAndMonitored = memo(function BroadsheetPillarsAndMonitored({
  worldNews = [],
  geopoliticsStories = [],
  defenceStories = [],
  diplomacyStories = [],
  mostMonitored = [],
  strategicMarkets = [],
  failedImages = {},
  onMarkImageFailed,
  onSelectCategory,
  onSelectRegion
}) {
  const [nowMs, setNowMs] = useState(null);
  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const worldLead = worldNews[0] || null;
  const worldRest = worldNews.slice(1, 5);
  const marketLead = strategicMarkets[0] || null;
  const marketRest = strategicMarkets.slice(1, 5);

  const pillars = [
    {
      id: "GEOPOLITICS",
      title: "Geopolitics & Politics",
      kicker: "POWER & STRATEGY",
      items: geopoliticsStories.slice(0, 4)
    },
    {
      id: "DEFENSE",
      title: "Defence & Security",
      kicker: "MILITARY & DETERRENCE",
      items: defenceStories.slice(0, 4)
    },
    {
      id: "DIPLOMACY",
      title: "Diplomacy & Relations",
      kicker: "TREATIES & SUMMITS",
      items: diplomacyStories.slice(0, 4)
    }
  ];

  return (
    <>
      {/* WORLD NEWS SECTION */}
      {worldLead && (
        <section className="px-4 sm:px-6 lg:px-8 py-8 border-b-2 border-[#111111] dark:border-[#247C83]/50 bg-white dark:bg-[#080E15]">
          <div className="flex items-center justify-between pb-2.5 mb-5 border-b border-[#111111] dark:border-[#247C83]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-[#C81E1E]" aria-hidden="true" />
              <h2 className="font-serif text-xl sm:text-2xl font-extrabold tracking-tight text-[#111111] dark:text-[#F3F2ED]">
                World News
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectRegion?.("ALL")}
              className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] hover:underline"
            >
              MORE →
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <MotionCard as="article" staggerIndex={0} className="lg:col-span-7 group">
              <Link href={`/news/${generateArticleSlug(worldLead)}`} prefetch={false} className="block">
                <div className="border border-[#E5E7EB] dark:border-[#12313A] overflow-hidden mb-3.5 bg-[#F8F8F7] dark:bg-[#101923]">
                  <EditorialImage
                    src={failedImages[worldLead.id] ? null : worldLead.image_url}
                    alt={worldLead.title}
                    variant="feature"
                    aspectClass="aspect-[16/9]"
                    fallbackKicker={worldLead.category || "WORLD NEWS"}
                    fallbackRegion={worldLead.region || "GLOBAL"}
                    fallbackTitle={worldLead.title}
                    onUnavailable={() => onMarkImageFailed?.(worldLead.id)}
                  />
                </div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] mb-1.5">
                  {worldLead.region || "INTERNATIONAL"} · {worldLead.category || "WORLD"}
                </p>
                <h3 className="font-serif text-2xl sm:text-[26px] font-extrabold leading-[1.18] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors mb-2">
                  <HighlightedHeadline text={worldLead.title} />
                </h3>
                {worldLead.summary && !isDuplicateHeadlineText(worldLead.title, worldLead.summary) && (
                  <p className="text-[14px] text-[#374151] dark:text-[#AAB6C0] leading-relaxed line-clamp-2 mb-2">
                    {worldLead.summary}
                  </p>
                )}
                <p className="font-mono text-[10.5px] text-[#525252] dark:text-[#AAB6C0]">
                  GEOPOLITIC.IN Desk ·{" "}
                  {formatShortTime(worldLead.published_at || worldLead.created_at, nowMs)}
                </p>
              </Link>
            </MotionCard>

            <div className="lg:col-span-5 divide-y divide-[#E5E7EB] dark:divide-[#12313A] lg:border-l lg:border-[#E5E7EB] dark:lg:border-[#12313A] lg:pl-6">
              {worldRest.map((item) => (
                <article key={item.id} className="py-3.5 first:pt-0 last:pb-0 group">
                  <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] mb-1">
                    {item.region || "GLOBAL"} · {formatShortTime(item.published_at || item.created_at, nowMs)}
                  </p>
                  <Link href={`/news/${generateArticleSlug(item)}`} prefetch={false} className="block">
                    <h4 className="font-serif text-[17px] font-bold leading-[1.28] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors">
                      {item.title}
                    </h4>
                  </Link>
                  <p className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] mt-1">
                    GEOPOLITIC.IN · {item.category || "World"} Desk
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3-COLUMN EDITORIAL PILLARS: GEOPOLITICS, DEFENCE, DIPLOMACY */}
      <section className="px-4 sm:px-6 lg:px-8 py-8 border-b-2 border-[#111111] dark:border-[#247C83]/50 bg-[#F8F8F7]/60 dark:bg-[#101923]/40">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {pillars.map((pillar, pillarIdx) => {
            const topItem = pillar.items[0];
            const subItems = pillar.items.slice(1);
            if (!topItem) return null;

            return (
              <MotionCard
                as="div"
                key={pillar.id}
                staggerIndex={pillarIdx}
                className="flex flex-col bg-white dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#12313A] p-4"
              >
                <div className="flex items-center justify-between pb-2 mb-3.5 border-b-2 border-[#111111] dark:border-[#247C83]">
                  <div>
                    <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#C81E1E] dark:text-[#E99A38]">
                      {pillar.kicker}
                    </p>
                    <h3 className="font-serif text-[19px] font-extrabold text-[#111111] dark:text-[#F3F2ED]">
                      {pillar.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectCategory?.(pillar.id, { resetCountry: true, scrollToFeed: true })}
                    className="font-mono text-[10px] font-bold text-[#111111] dark:text-[#E99A38] hover:text-[#C81E1E] dark:hover:text-[#F2A64A]"
                  >
                    MORE →
                  </button>
                </div>

                <Link href={`/news/${generateArticleSlug(topItem)}`} prefetch={false} className="block group mb-3.5">
                  <div className="border border-[#E5E7EB] dark:border-[#12313A] overflow-hidden mb-2.5 bg-[#F8F8F7] dark:bg-[#080E15]">
                    <EditorialImage
                      src={failedImages[topItem.id] ? null : topItem.image_url}
                      alt={topItem.title}
                      variant="card"
                      aspectClass="aspect-[16/10]"
                      fallbackKicker={topItem.category || pillar.title}
                      fallbackRegion={topItem.region || "GLOBAL"}
                      fallbackTitle={topItem.title}
                      onUnavailable={() => onMarkImageFailed?.(topItem.id)}
                    />
                  </div>
                  <h4 className="font-serif text-[17px] font-bold leading-[1.25] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors">
                    {topItem.title}
                  </h4>
                  <p className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] mt-1">
                    GEOPOLITIC.IN ·{" "}
                    {formatShortTime(topItem.published_at || topItem.created_at, nowMs)}
                  </p>
                </Link>

                <div className="divide-y divide-[#E5E7EB] dark:divide-[#12313A] border-t border-[#E5E7EB] dark:border-[#12313A] mt-auto">
                  {subItems.map((item) => (
                    <Link
                      key={item.id}
                      href={`/news/${generateArticleSlug(item)}`}
                      prefetch={false}
                      className="block py-2.5 last:pb-0 group"
                    >
                      <p className="font-serif text-[14px] font-semibold leading-[1.3] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors line-clamp-2">
                        {item.title}
                      </p>
                    </Link>
                  ))}
                </div>
              </MotionCard>
            );
          })}
        </div>
      </section>

      {/* MOST MONITORED DISPATCHES + STRATEGIC MARKETS & ECONOMY */}
      <section className="px-4 sm:px-6 lg:px-8 py-8 border-b-2 border-[#111111] dark:border-[#247C83]/50 bg-white dark:bg-[#080E15]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* LEFT 5 COLS: MOST MONITORED DISPATCHES (RANKED 01-05, ZERO FABRICATED VIEW COUNTS) */}
          {mostMonitored.length > 0 && (
            <div className="lg:col-span-5 border-2 border-[#111111] dark:border-[#247C83] bg-white dark:bg-[#101923] p-5">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#111111] dark:border-[#247C83]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-[#C81E1E]" aria-hidden="true" />
                  <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#111111] dark:text-[#F3F2ED]">
                    MOST MONITORED DISPATCHES
                  </h2>
                </div>
                <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#C81E1E] dark:text-[#E99A38] font-bold">
                  PRIORITY DESK
                </span>
              </div>

              <ol className="divide-y divide-[#E5E7EB] dark:divide-[#12313A]">
                {mostMonitored.map((item, index) => {
                  const rank = String(index + 1).padStart(2, "0");
                  const primaryCountry =
                    normalizeCountryName(item.primary_country) ||
                    getArticleCountries(item)[0] ||
                    item.region ||
                    "GLOBAL";

                  return (
                    <li key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                      <Link
                        href={`/news/${generateArticleSlug(item)}`}
                        prefetch={false}
                        className="flex items-start gap-3.5 group"
                      >
                        <span className="font-serif text-2xl font-black leading-none text-[#C81E1E] dark:text-[#E99A38] tabular-nums shrink-0 w-7">
                          {rank}
                        </span>
                        <div className="min-w-0">
                          <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#525252] dark:text-[#AAB6C0] mb-1">
                            {primaryCountry} · {item.category || "GEOPOLITICS"}
                          </p>
                          <h3 className="font-serif text-[16px] font-bold leading-[1.28] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors">
                            <HighlightedHeadline text={item.title} />
                          </h3>
                          <p className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] mt-1">
                            GEOPOLITIC.IN Desk ·{" "}
                            {formatDateStamp(item.published_at || item.created_at)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* RIGHT 7 COLS: STRATEGIC MARKETS & ECONOMY */}
          {marketLead && (
            <div className="lg:col-span-7 flex flex-col">
              <div className="flex items-center justify-between pb-2.5 mb-4 border-b-2 border-[#111111] dark:border-[#247C83]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-[#C81E1E]" aria-hidden="true" />
                  <h2 className="font-serif text-xl sm:text-2xl font-extrabold text-[#111111] dark:text-[#F3F2ED]">
                    Strategic Markets &amp; Economy
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCategory?.("ECONOMY", { resetCountry: true, scrollToFeed: true })}
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] hover:underline"
                >
                  ALL ECONOMY →
                </button>
              </div>

              <Link
                href={`/news/${generateArticleSlug(marketLead)}`}
                prefetch={false}
                className="grid grid-cols-1 sm:grid-cols-12 gap-4 pb-5 mb-4 border-b border-[#E5E7EB] dark:border-[#12313A] group"
              >
                <div className="sm:col-span-6 border border-[#E5E7EB] dark:border-[#12313A] overflow-hidden bg-[#F8F8F7] dark:bg-[#101923]">
                  <EditorialImage
                    src={failedImages[marketLead.id] ? null : marketLead.image_url}
                    alt={marketLead.title}
                    variant="feature"
                    aspectClass="aspect-[16/10]"
                    fallbackKicker={marketLead.category || "ECONOMY"}
                    fallbackRegion={marketLead.region || "MARKETS"}
                    fallbackTitle={marketLead.title}
                    onUnavailable={() => onMarkImageFailed?.(marketLead.id)}
                  />
                </div>
                <div className="sm:col-span-6 flex flex-col justify-between">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#C81E1E] dark:text-[#E99A38] mb-1.5">
                      STRATEGIC MARKETS
                    </p>
                    <h3 className="font-serif text-xl font-extrabold leading-[1.2] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors mb-2">
                      {marketLead.title}
                    </h3>
                    {marketLead.summary && !isDuplicateHeadlineText(marketLead.title, marketLead.summary) && (
                      <p className="text-[13px] text-[#374151] dark:text-[#AAB6C0] leading-relaxed line-clamp-3">
                        {marketLead.summary}
                      </p>
                    )}
                  </div>
                  <p className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] mt-2">
                    GEOPOLITIC.IN · {marketLead.region || "Markets"} Desk ·{" "}
                    {formatShortTime(marketLead.published_at || marketLead.created_at, nowMs)}
                  </p>
                </div>
              </Link>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {marketRest.map((item, mIdx) => (
                  <MotionCard
                    as="div"
                    key={item.id}
                    staggerIndex={mIdx}
                    className="border border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7]/60 dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#247C83] transition-colors group"
                  >
                    <Link
                      href={`/news/${generateArticleSlug(item)}`}
                      prefetch={false}
                      className="block p-3.5 h-full"
                    >
                      <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] mb-1">
                        {item.category || "ECONOMY"} · {formatShortTime(item.published_at || item.created_at, nowMs)}
                      </p>
                      <h4 className="font-serif text-[15px] font-bold leading-[1.3] text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#F2A64A] transition-colors line-clamp-2">
                        {item.title}
                      </h4>
                      <p className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] mt-1.5">
                        GEOPOLITIC.IN · {item.region || "Markets"} Desk
                      </p>
                    </Link>
                  </MotionCard>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
});
