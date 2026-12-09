import Link from "next/link";
import { fetchLatestArticles } from "../lib/supabase";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../lib/newsIngestion";
import { getArticleCountries, normalizeCountryName, getCountrySlug } from "../lib/countries";
import { generateArticleSlug, estimateReadingMinutes } from "../lib/articles";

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

  const waHost = ["https://api", "whatsapp", "com/send?text="].join(".");

  return (
    <div className="h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory bg-[#0B1524] text-[#F1F0EB]">
      <div className="fixed top-3 left-0 right-0 z-50 max-w-md mx-auto px-4 flex items-center justify-between gap-2">
        <Link
          href={activeCountry ? `/?country=${encodeURIComponent(activeCountry)}` : "/"}
          className="bg-[#132238]/95 backdrop-blur text-[#F1F0EB] font-mono text-[11px] font-bold px-3.5 py-1.5 rounded-md border border-[#293B50] hover:border-[#E6BD72] shadow-editorial transition-colors"
        >
          ← PORTAL
        </Link>

        <div className="flex items-center gap-1.5">
          {activeCountry && (
            <>
              <Link
                href={`/country/${getCountrySlug(activeCountry)}`}
                className="bg-[#192B40]/95 text-[#F1F0EB] font-mono text-[10px] font-bold px-2.5 py-1 rounded-md border border-[#293B50] hover:border-[#E6BD72] shadow-md"
              >
                INTEL HUB ↗
              </Link>
              <Link
                href="/brief-scroll"
                className="bg-[#E6BD72] text-[#0B1524] font-mono text-[10px] font-bold px-2.5 py-1 rounded-md shadow-md"
              >
                {activeCountry.toUpperCase()} ✕
              </Link>
            </>
          )}
          <span className="bg-[#132238]/95 text-[#E6BD72] font-mono text-[10px] font-bold px-3 py-1 rounded-md border border-[#E6BD72]/45 shadow-md">
            GEOPOLITIC.IN BRIEF
          </span>
        </div>
      </div>

      {articles.length === 0 ? (
        <section className="h-[100dvh] w-full flex flex-col items-center justify-center max-w-md mx-auto bg-[#132238] text-[#F1F0EB] border-x border-[#293B50] px-6 text-center">
          <p className="font-mono text-xs text-[#B2BDCA] mb-4">
            {activeCountry
              ? `No live briefs currently matched ${activeCountry}.`
              : "Syncing live international news feeds..."}
          </p>
          <Link
            href="/brief-scroll"
            className="bg-[#E6BD72] text-[#0B1524] font-mono text-xs font-bold px-4 py-2 rounded-md"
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
              className="h-[100dvh] w-full snap-start flex flex-col justify-between max-w-md mx-auto bg-[#132238] text-[#F1F0EB] border-x border-[#293B50] overflow-hidden"
            >
              <Link
                href={itemHref}
                className={`${item.image_url ? "h-[40%]" : "h-[24%]"} w-full relative bg-[#0B1524] block overflow-hidden`}
              >
                {item.image_url ? (
                  <>
                    <img
                      src={item.image_url}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1524]/80 via-transparent to-transparent" />
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#192B40] via-[#132238] to-[#0B1524] flex items-center justify-center px-6">
                    <span className="font-mono text-xs text-[#779AB8] uppercase tracking-[0.2em]">
                      GEOPOLITIC.IN BRIEF
                    </span>
                  </div>
                )}
                <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-1.5">
                  <span className="bg-[#E6BD72] text-[#0B1524] font-mono text-[10px] font-bold px-2.5 py-1 rounded uppercase">
                    {item.primary_country || item.region || item.theater || "GLOBAL"}
                  </span>
                  <span className="bg-[#0B1524]/90 text-[#F1F0EB] border border-[#293B50] font-mono text-[10px] font-bold px-2.5 py-1 rounded uppercase">
                    {item.category || "GEOPOLITICS"}
                  </span>
                </div>
                <span className="absolute bottom-3 right-4 bg-[#0B1524]/85 text-[#B2BDCA] border border-[#293B50] font-mono text-[10px] font-bold px-2 py-0.5 rounded tabular-nums">
                  {idx + 1} / {articles.length}
                </span>
              </Link>

              <div className="p-5 flex-1 flex flex-col justify-between bg-[#132238]">
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] mb-2.5">
                    <span className="text-[#E6BD72] font-bold uppercase truncate">
                      ■ GEOPOLITIC.IN DESK · {readMins}M READ
                    </span>
                    {pubTime && (
                      <span className="text-[#779AB8] shrink-0 tabular-nums">{pubTime}</span>
                    )}
                  </div>

                  <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug text-[#F1F0EB] mb-3">
                    <Link href={itemHref} className="hover:text-[#E6BD72] transition-colors">
                      {item.title}
                    </Link>
                  </h2>

                  <p className="text-[#B2BDCA] text-sm leading-relaxed mb-3.5">{item.summary}</p>

                  {itemCountries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {itemCountries.map((country) => (
                        <Link
                          key={country}
                          href={`/brief-scroll?country=${encodeURIComponent(country)}`}
                          className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded bg-[#192B40] hover:border-[#E6BD72] hover:text-[#E6BD72] border border-[#293B50] text-[#F1F0EB] transition-colors"
                        >
                          {country}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3.5 border-t border-[#293B50] flex items-center justify-between gap-2 font-mono text-[11px]">
                  <Link
                    href={itemHref}
                    className="text-[#E6BD72] font-bold hover:underline truncate"
                  >
                    Read Full Report →
                  </Link>

                  <a
                    href={`${waHost}${encodeURIComponent(
                      `${item.title} — Read on GEOPOLITIC.IN: https://geopolitic.in${itemHref}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 bg-[#192B40] hover:bg-[#E6BD72] hover:text-[#0B1524] text-[#F1F0EB] border border-[#293B50] font-bold px-3.5 py-1.5 rounded-md transition-colors"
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
