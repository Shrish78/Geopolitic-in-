import Link from "next/link";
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
import { getArticleCountries, normalizeCountryName, getCountrySlug } from "../lib/countries";
import { generateArticleSlug, estimateReadingMinutes } from "../lib/articles";
import { scheduleBackgroundImageEnrichment } from "../lib/imageQuality";
import EditorialImage from "../components/EditorialImage";

export const dynamic = "force-dynamic";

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

  let articles = await fetchLatestArticles({ limit: 40, country: activeCountry });
  const status = getIngestionStatus();

  if (articles.length === 0 && !activeCountry) {
    if (status.isRunning) {
      await waitForInitialIngestion();
    } else if (!status.lastRunAt) {
      await runNewsIngestion({ trigger: "brief-scroll-cold-boot" });
    }
    articles = await fetchLatestArticles({ limit: 40, country: activeCountry });
  }

  // Apply cached OG images immediately (0ms) and backfill any uncached direct-publisher images in background
  if (articles.some((a) => !a.image_url)) {
    scheduleBackgroundImageEnrichment(
      articles,
      (updated) => updateArticleImageUrls(getSupabaseClient({ serviceRole: true }), updated),
      { maxToEnrich: 16, concurrency: 6, timeoutMs: 3000 }
    );
  }

  const waHost = ["https://api", "whatsapp", "com/send?text="].join(".");

  return (
    <div className="h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory bg-[#080E15] text-[#F3F2ED]">
      <div className="sticky top-0 z-50 max-w-md mx-auto px-4 py-2.5 bg-[#080E15]/95 backdrop-blur-md border-b border-[#1E2E3B] flex items-center justify-between gap-2">
        <Link
          href={activeCountry ? `/?country=${encodeURIComponent(activeCountry)}` : "/"}
          className="bg-[#101923] text-[#F3F2ED] font-mono text-[11px] font-bold px-3 py-1.5 rounded-md border border-[#1E2E3B] hover:border-[#E99A38] transition-colors shrink-0"
        >
          ← PORTAL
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

      {articles.length === 0 ? (
        <section className="h-[calc(100dvh-52px)] w-full flex flex-col items-center justify-center max-w-md mx-auto bg-[#101923] text-[#F3F2ED] border-x border-[#1E2E3B] px-6 text-center">
          <p className="font-mono text-xs text-[#AAB6C0] mb-4">
            {activeCountry
              ? `No live briefs currently matched ${activeCountry}.`
              : "Syncing live international news feeds..."}
          </p>
          <Link
            href="/brief-scroll"
            className="bg-[#E99A38] hover:bg-[#F2A64A] text-[#080E15] font-mono text-xs font-bold px-4 py-2 rounded-md transition-colors"
          >
            VIEW ALL COUNTRIES
          </Link>
        </section>
      ) : (
        articles.map((item, idx) => {
          const itemCountries = getArticleCountries(item);
          const itemSlug = generateArticleSlug(item);
          const itemHref = `/news/${itemSlug}`;
          const pubTime = formatDate(item.published_at || item.created_at);
          const readMins = estimateReadingMinutes([item.title, item.summary]);

          return (
            <section
              key={item.id}
              className="h-[calc(100dvh-52px)] w-full snap-start flex flex-col justify-between max-w-md mx-auto bg-[#101923] text-[#F3F2ED] border-x border-[#1E2E3B] overflow-hidden"
            >
              <Link
                href={itemHref}
                className={`${item.image_url ? "h-[38%]" : "h-[24%]"} w-full relative bg-[#080E15] block overflow-hidden shrink-0`}
              >
                <EditorialImage
                  src={item.image_url}
                  alt={item.title}
                  variant="brief"
                  aspectClass="h-full"
                  priority={idx < 3}
                  fallbackKicker="GEOPOLITIC.IN · BRIEF"
                  fallbackRegion={item.primary_country || item.region || "GLOBAL"}
                >
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#080E15]/85 to-transparent" />
                  <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-1.5">
                    <span className="bg-[#E99A38] text-[#080E15] font-mono text-[10px] font-bold px-2.5 py-1 rounded uppercase">
                      {item.primary_country || item.region || item.theater || "GLOBAL"}
                    </span>
                    <span className="bg-[#080E15]/90 text-[#F3F2ED] border border-[#247C83]/50 font-mono text-[10px] font-bold px-2.5 py-1 rounded uppercase">
                      {item.category || "GEOPOLITICS"}
                    </span>
                  </div>
                  <span className="absolute bottom-3 right-4 bg-[#080E15]/85 text-[#AAB6C0] border border-[#1E2E3B] font-mono text-[10px] font-bold px-2 py-0.5 rounded tabular-nums">
                    {idx + 1} / {articles.length}
                  </span>
                </EditorialImage>
              </Link>

              <div className="p-5 flex-1 flex flex-col justify-between bg-[#101923]">
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] mb-2.5">
                    <span className="text-[#E99A38] font-bold uppercase truncate">
                      ■ GEOPOLITIC.IN DESK · {readMins}M READ
                    </span>
                    {pubTime && (
                      <span className="text-[#247C83] shrink-0 tabular-nums">{pubTime}</span>
                    )}
                  </div>

                  <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug text-[#F3F2ED] mb-3">
                    <Link href={itemHref} className="hover:text-[#F2A64A] transition-colors">
                      {item.title}
                    </Link>
                  </h2>

                  <p className="text-[#AAB6C0] text-sm leading-relaxed mb-3.5">{item.summary}</p>

                  {itemCountries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {itemCountries.map((country) => (
                        <Link
                          key={country}
                          href={`/brief-scroll?country=${encodeURIComponent(country)}`}
                          className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded bg-[#12313A] hover:border-[#E99A38] hover:text-[#F2A64A] border border-[#247C83]/45 text-[#F3F2ED] transition-colors"
                        >
                          {country}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3.5 border-t border-[#1E2E3B] flex items-center justify-between gap-2 font-mono text-[11px]">
                  <Link
                    href={itemHref}
                    className="text-[#E99A38] hover:text-[#F2A64A] font-bold hover:underline truncate"
                  >
                    Read Full Report →
                  </Link>

                  <a
                    href={`${waHost}${encodeURIComponent(
                      `${item.title} — Read on GEOPOLITIC.IN: https://geopolitic.in${itemHref}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 bg-[#12313A] hover:bg-[#E99A38] hover:text-[#080E15] text-[#F3F2ED] border border-[#247C83]/50 font-bold px-3.5 py-1.5 rounded-md transition-colors"
                  >
                    Share ↗
                  </a>
                </div>
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
