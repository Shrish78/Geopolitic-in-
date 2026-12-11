import Link from "next/link";
import { ExternalLink, ShieldAlert, Globe2, Eye, Layers, FileText, Home } from "lucide-react";
import {
  fetchLatestArticles,
  getSupabaseClient,
  updateArticleImageUrls
} from "../lib/supabase";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../lib/newsIngestion";
import { normalizeCountryName, getCountrySlug } from "../lib/countries";
import { generateArticleSlug, estimateReadingMinutes } from "../lib/articles";
import {
  applyCachedMetadataImages,
  enrichArticlesWithMetadataImages,
  scheduleBackgroundImageEnrichment
} from "../lib/imageQuality";
import { buildStructuredBrief } from "../lib/briefIntelligence";
import EditorialImage from "../components/EditorialImage";
import {
  BriefReadingProgress,
  BriefAnimatedCard,
  BriefCollapsibleAnalysis
} from "../components/BriefMotionShell";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function raceWithBudget(promise, ms) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).catch(() => null),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), ms);
    })
  ]).finally(() => clearTimeout(timer));
}

function formatDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (!Number.isFinite(date.getTime())) return "";
  return (
    date.toLocaleString("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }) + " IST"
  );
}

export default async function BriefScroll({ searchParams }) {
  startNewsScheduler();

  const resolvedParams = searchParams ? await searchParams : {};
  const activeCountry = resolvedParams?.country
    ? normalizeCountryName(String(resolvedParams.country))
    : null;

  const requestedLimit = Number(resolvedParams?.limit);
  const pageLimit =
    Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(Math.max(Math.floor(requestedLimit), 12), 25)
      : 12;

  let allPool = [];
  let matchedPool = [];
  let articles = [];

  try {
    allPool = await fetchLatestArticles({ limit: 120 });
    const status = getIngestionStatus();

    if (allPool.length === 0) {
      if (status.isRunning) {
        await raceWithBudget(waitForInitialIngestion(), 3000);
      } else if (!status.lastRunAt) {
        await raceWithBudget(runNewsIngestion({ trigger: "brief-scroll-cold-boot" }), 3000);
      }
      allPool = await fetchLatestArticles({ limit: 120 });
    }

    matchedPool = activeCountry
      ? await fetchLatestArticles({ limit: 30, country: activeCountry })
      : allPool.slice(0, 25);

    articles = matchedPool.slice(0, pageLimit);

    // 1. Synchronously apply any cached metadata/images (0ms)
    applyCachedMetadataImages(articles);

    // 2. Fast bounded metadata enrichment ONLY for top 3 Brief dispatches missing a photo or cached metadata;
    //    remaining Brief cards enrich non-blocking in the background so /brief-scroll opens fast.
    const topTargets = articles.slice(0, 3).filter((a) => !a._pageMeta && !a.image_url);
    if (topTargets.length > 0) {
      const updatedImgs = await raceWithBudget(
        enrichArticlesWithMetadataImages(topTargets, {
          maxToEnrich: 3,
          concurrency: 3,
          timeoutMs: 900,
          enrichText: true
        }),
        1100
      );
      if (Array.isArray(updatedImgs) && updatedImgs.length > 0) {
        updateArticleImageUrls(getSupabaseClient({ serviceRole: true }), updatedImgs).catch(() => {});
      }
    }

    // 3. Continue enriching remaining Brief cards non-blocking in the background
    const backgroundTargets = articles.filter((a) => !a._pageMeta);
    if (backgroundTargets.length > 0) {
      scheduleBackgroundImageEnrichment(
        backgroundTargets.slice(0, 10),
        (updated) => updateArticleImageUrls(getSupabaseClient({ serviceRole: true }), updated),
        { maxToEnrich: 10, concurrency: 6, timeoutMs: 2400 }
      );
    }
  } catch (err) {
    console.error("[SSR /brief-scroll] Recoverable error:", err?.message || err);
  }

  const hasMoreBriefs = matchedPool.length > articles.length && pageLimit < 25;
  const nextLimit = Math.min(25, pageLimit + 12);
  const loadMoreHref = activeCountry
    ? `/brief-scroll?country=${encodeURIComponent(activeCountry)}&limit=${nextLimit}`
    : `/brief-scroll?limit=${nextLimit}`;

  const waHost = ["https://api", "whatsapp", "com/send?text="].join(".");

  return (
    <div className="min-h-screen w-full bg-[#080E15] text-[#F3F2ED]">
      {/* STICKY TOP BAR — PRESERVED EXACT BRANDING & CONTROLS */}
      <header className="sticky top-0 z-50 w-full bg-[#080E15]/95 backdrop-blur-md border-b border-[#1E2E3B]">
        <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <Link
            href="/"
            aria-label="Go to GEOPOLITIC.IN Home"
            className="inline-flex items-center gap-1.5 bg-[#101923] text-[#F3F2ED] font-mono text-[11px] font-bold px-3 py-1.5 rounded-md border border-[#1E2E3B] hover:border-[#E99A38] hover:text-[#E99A38] transition-colors shrink-0"
          >
            <Home size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Home</span>
          </Link>

          <div className="flex items-center gap-1.5 min-w-0">
            {activeCountry && (
              <>
                <Link
                  href={`/country/${getCountrySlug(activeCountry)}`}
                  className="bg-[#12313A] text-[#F3F2ED] font-mono text-[10px] font-bold px-2.5 py-1 rounded-md border border-[#247C83]/50 hover:border-[#E99A38] shrink-0"
                >
                  HUB ↗
                </Link>
                <Link
                  href="/brief-scroll"
                  className="bg-[#E99A38] text-[#080E15] font-mono text-[10px] font-bold px-2.5 py-1 rounded-md truncate"
                >
                  {activeCountry.toUpperCase()} ✕
                </Link>
              </>
            )}
            <span className="inline-flex items-center gap-1.5 bg-[#101923] text-[#E99A38] font-mono text-[10px] font-bold px-2.5 py-1 rounded-md border border-[#E99A38]/40 shrink-0 tracking-wider">
              <span>GEOPOLITIC.IN · BRIEF</span>
            </span>
          </div>
        </div>
        <BriefReadingProgress />
      </header>

      <main className="max-w-3xl mx-auto px-3 sm:px-4 py-5 sm:py-6">
        {articles.length === 0 ? (
          <section className="rounded-lg bg-[#101923] text-[#F3F2ED] border border-[#1E2E3B] px-6 py-16 text-center">
            <p className="font-mono text-xs text-[#AAB6C0] mb-4">
              {activeCountry
                ? `No live briefs currently matched ${activeCountry}.`
                : "Syncing live international news feeds..."}
            </p>
            <Link
              href="/brief-scroll"
              className="inline-block bg-[#E99A38] hover:bg-[#F2A64A] text-[#080E15] font-mono text-xs font-bold px-4 py-2 rounded-md transition-colors"
            >
              VIEW ALL COUNTRIES
            </Link>
          </section>
        ) : (
          <div className="space-y-6">
            {articles.map((item, idx) => {
              const brief = buildStructuredBrief(item, allPool, item._pageMeta || null);
              const itemSlug = generateArticleSlug(item);
              const itemHref = `/news/${itemSlug}`;
              const pubTime = formatDate(item.published_at || item.created_at);
              const readMins = estimateReadingMinutes([
                brief.headline,
                brief.executiveSummary,
                ...brief.whatHappened,
                brief.whyItMatters,
                ...brief.keyDevelopments
              ]);

              return (
                <BriefAnimatedCard
                  key={item.id}
                  index={idx}
                  className="w-full rounded-lg bg-[#101923] text-[#F3F2ED] border border-[#1E2E3B] overflow-hidden shadow-sm"
                >
                  {/* HERO PHOTOGRAPH — STRICTLY VERIFIED FOR THIS ARTICLE ONLY */}
                  <Link
                    href={itemHref}
                    prefetch={false}
                    className={`w-full relative bg-[#080E15] block overflow-hidden ${
                      brief.heroImage ? "aspect-[16/9] max-h-[380px]" : "h-36 sm:h-40"
                    }`}
                  >
                    <EditorialImage
                      src={brief.heroImage}
                      alt={brief.headline}
                      variant="brief"
                      aspectClass="h-full"
                      priority={idx < 2}
                      fallbackKicker="GEOPOLITIC.IN · INTELLIGENCE BRIEF"
                      fallbackRegion={item.primary_country || item.region || "GLOBAL"}
                    >
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#080E15]/90 to-transparent" />
                      <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-1.5">
                        <span className="bg-[#E99A38] text-[#080E15] font-mono text-[10px] font-bold px-2.5 py-0.5 rounded uppercase">
                          {item.primary_country || item.region || item.theater || "GLOBAL"}
                        </span>
                        <span className="bg-[#080E15]/90 text-[#F3F2ED] border border-[#247C83]/50 font-mono text-[10px] font-bold px-2.5 py-0.5 rounded uppercase">
                          {item.category || "GEOPOLITICS"}
                        </span>
                      </div>
                      <span className="absolute bottom-3 right-4 bg-[#080E15]/85 text-[#AAB6C0] border border-[#1E2E3B] font-mono text-[10px] font-bold px-2 py-0.5 rounded tabular-nums">
                        {idx + 1} / {articles.length}
                      </span>
                    </EditorialImage>
                  </Link>

                  {/* STRUCTURED INTELLIGENCE BODY — NATURAL HEIGHT, ZERO EMPTY GAPS */}
                  <div className="p-5 sm:p-6 space-y-5">
                    {/* DESK METADATA BAR */}
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-[#E99A38] font-bold uppercase tracking-wider">
                        ■ GEOPOLITIC.IN BRIEF · {readMins}M READ
                      </span>
                      <div className="flex items-center gap-2 text-[#247C83] tabular-nums">
                        <span className="text-[#AAB6C0] font-semibold">
                          {item.region || item.theater || "Global"} Desk
                        </span>
                        {pubTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{pubTime}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 1. ORIGINAL HEADLINE */}
                    <h2 className="font-serif text-2xl sm:text-[26px] font-bold leading-snug text-[#F3F2ED]">
                      <Link href={itemHref} prefetch={false} className="hover:text-[#F2A64A] transition-colors">
                        {brief.headline}
                      </Link>
                    </h2>

                    {/* 2. EXECUTIVE SUMMARY (2-3 MEANINGFUL SENTENCES, NEVER DUPLICATING HEADLINE) */}
                    {brief.executiveSummary && (
                      <div className="p-3.5 sm:p-4 rounded-md bg-[#080E15]/75 border-l-2 border-[#E99A38]">
                        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#E99A38] mb-1.5">
                          Executive Summary
                        </p>
                        <p className="text-[14.5px] leading-relaxed text-[#F3F2ED]/95">
                          {brief.executiveSummary}
                        </p>
                      </div>
                    )}

                    {/* 3. WHAT HAPPENED (REPORTED FACTS) */}
                    {(brief.whatHappened.length > 0 || brief.contentLimitation) && (
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#F3F2ED] flex items-center gap-1.5">
                            <FileText size={12} className="text-[#E99A38]" aria-hidden="true" />
                            <span>What Happened</span>
                          </h3>
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#247C83]">
                            Reported Facts
                          </span>
                        </div>

                        {brief.whatHappened.map((para, pIdx) => (
                          <p
                            key={pIdx}
                            className="text-[14px] leading-relaxed text-[#AAB6C0]"
                          >
                            {para}
                          </p>
                        ))}

                        {brief.contentLimitation && (
                          <p className="text-[12px] leading-relaxed text-[#AAB6C0]/85 bg-[#080E15]/60 border border-[#1E2E3B] rounded px-3 py-2 flex items-start gap-2">
                            <ShieldAlert size={13} className="text-[#247C83] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{brief.contentLimitation}</span>
                          </p>
                        )}
                      </section>
                    )}

                    {/* 4-8. EXPANDABLE STRUCTURED ANALYSIS, DEVELOPMENTS, STAKEHOLDERS & OUTLOOK */}
                    <BriefCollapsibleAnalysis
                      sectionCount={
                        (brief.whyItMatters ? 1 : 0) +
                        (brief.keyDevelopments.length > 0 ? 1 : 0) +
                        (brief.countries.length > 0 || brief.organizations.length > 0 ? 1 : 0) +
                        (brief.implications.length > 0 ? 1 : 0) +
                        (brief.whatToWatch.length > 0 ? 1 : 0)
                      }
                    >
                    {/* 4. WHY IT MATTERS (GEOPOLITICAL ANALYSIS) */}
                    {brief.whyItMatters && (
                      <section className="pt-4 border-t border-[#1E2E3B] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#E99A38] flex items-center gap-1.5">
                            <Layers size={12} aria-hidden="true" />
                            <span>Why It Matters</span>
                          </h3>
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#247C83]">
                            Geopolitical Analysis
                          </span>
                        </div>
                        <p className="text-[14px] leading-relaxed text-[#AAB6C0]">
                          {brief.whyItMatters}
                        </p>
                      </section>
                    )}

                    {/* 5. KEY DEVELOPMENTS (VERIFIED DETAILS) */}
                    {brief.keyDevelopments.length > 0 && (
                      <section className="pt-4 border-t border-[#1E2E3B] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#F3F2ED]">
                            Key Developments
                          </h3>
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#247C83]">
                            Verified Details
                          </span>
                        </div>
                        <ul className="space-y-1.5 text-[13.5px] leading-relaxed text-[#AAB6C0]">
                          {brief.keyDevelopments.map((point, kIdx) => (
                            <li key={kIdx} className="flex items-start gap-2">
                              <span className="font-mono text-[11px] font-bold text-[#E99A38] shrink-0 mt-0.5 tabular-nums">
                                0{kIdx + 1}.
                              </span>
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {/* 6. COUNTRIES & STAKEHOLDERS INVOLVED */}
                    {(brief.countries.length > 0 || brief.organizations.length > 0) && (
                      <section className="pt-4 border-t border-[#1E2E3B] space-y-2.5">
                        <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#F3F2ED] flex items-center gap-1.5">
                          <Globe2 size={12} className="text-[#247C83]" aria-hidden="true" />
                          <span>Countries &amp; Stakeholders Involved</span>
                        </h3>

                        {brief.countries.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {brief.countries.map((c) => (
                              <Link
                                key={c.name}
                                href={`/brief-scroll?country=${encodeURIComponent(c.name)}`}
                                prefetch={false}
                                className="font-mono text-[10.5px] font-semibold px-2.5 py-1 rounded bg-[#12313A] hover:border-[#E99A38] hover:text-[#F2A64A] border border-[#247C83]/45 text-[#F3F2ED] transition-colors inline-flex items-center gap-1.5"
                              >
                                <span>{c.flag}</span>
                                <span>{c.name}</span>
                              </Link>
                            ))}
                          </div>
                        )}

                        {brief.organizations.length > 0 && (
                          <p className="text-[12.5px] text-[#AAB6C0] leading-relaxed">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#247C83] mr-2">
                              Institutions:
                            </span>
                            {brief.organizations.join(" · ")}
                          </p>
                        )}
                      </section>
                    )}

                    {/* 7. ECONOMIC, DIPLOMATIC OR SECURITY IMPLICATIONS (WHERE RELEVANT) */}
                    {brief.implications.length > 0 && (
                      <section className="pt-4 border-t border-[#1E2E3B] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#F3F2ED]">
                            Strategic Implications
                          </h3>
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#247C83]">
                            Analytical Assessment
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {brief.implications.map((imp) => (
                            <div
                              key={imp.domain}
                              className="p-3 rounded-md bg-[#080E15]/65 border border-[#1E2E3B]"
                            >
                              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E99A38] mb-1">
                                {imp.domain}
                              </p>
                              <p className="text-[12.5px] leading-relaxed text-[#AAB6C0]">
                                {imp.detail}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* 8. WHAT TO WATCH NEXT (OUTLOOK & UNCERTAINTIES) */}
                    {brief.whatToWatch.length > 0 && (
                      <section className="pt-4 border-t border-[#1E2E3B] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#F3F2ED] flex items-center gap-1.5">
                            <Eye size={12} className="text-[#E99A38]" aria-hidden="true" />
                            <span>What to Watch Next</span>
                          </h3>
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#247C83]">
                            Outlook &amp; Uncertainties
                          </span>
                        </div>
                        <ul className="space-y-1.5 text-[13px] leading-relaxed text-[#AAB6C0]">
                          {brief.whatToWatch.map((itemText, wIdx) => (
                            <li key={wIdx} className="flex items-start gap-2">
                              <span className="font-mono text-xs text-[#E99A38] mt-0.5">—</span>
                              <span>{itemText}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    </BriefCollapsibleAnalysis>

                    {/* 9. ORIGINAL NEWS SOURCES & ARTICLE LINKS */}
                    {brief.sources.length > 0 && (
                      <section className="pt-4 border-t border-[#1E2E3B] space-y-2">
                        <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#247C83]">
                          Original Sources &amp; References
                        </h3>
                        <ul className="space-y-1.5 text-xs">
                          {brief.sources.map((src, sIdx) => (
                            <li
                              key={sIdx}
                              className="flex flex-wrap items-center justify-between gap-2 py-1"
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span className="font-mono text-[10px] text-[#247C83] shrink-0">
                                  [{sIdx + 1}]
                                </span>
                                <span className="font-medium text-[#F3F2ED] truncate">
                                  {src.publisher}
                                </span>
                                <span className="font-mono text-[10px] text-[#AAB6C0]/80 hidden sm:inline">
                                  · {src.role}
                                </span>
                              </div>
                              {src.url && (
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[#E99A38] hover:text-[#F2A64A] hover:underline shrink-0"
                                >
                                  <span>Original Article</span>
                                  <ExternalLink size={11} aria-hidden="true" />
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {/* COMPACT ACTION BAR */}
                    <div className="pt-4 border-t border-[#1E2E3B] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                      <Link
                        href={itemHref}
                        prefetch={false}
                        className="text-[#E99A38] hover:text-[#F2A64A] font-bold hover:underline"
                      >
                        Read Full Report →
                      </Link>

                      <a
                        href={`${waHost}${encodeURIComponent(
                          `${brief.headline} — Read on GEOPOLITIC.IN: https://geopolitic.in${itemHref}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 bg-[#12313A] hover:bg-[#E99A38] hover:text-[#080E15] text-[#F3F2ED] border border-[#247C83]/50 font-bold px-3.5 py-1.5 rounded-md transition-colors"
                      >
                        Share ↗
                      </a>
                    </div>
                  </div>
                </BriefAnimatedCard>
              );
            })}

            {hasMoreBriefs && (
              <div className="pt-2 pb-4 flex justify-center">
                <Link
                  href={loadMoreHref}
                  prefetch={false}
                  className="inline-flex items-center gap-2 bg-[#101923] hover:bg-[#12313A] text-[#E99A38] border border-[#E99A38]/50 font-mono text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-md transition-colors"
                >
                  <span>Load More Briefs ({articles.length} of {matchedPool.length})</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
