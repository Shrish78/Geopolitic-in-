import Link from "next/link";
import { fetchLatestArticles } from "../lib/supabase";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../lib/newsIngestion";
import { getArticleCountries, normalizeCountryName, getCountrySlug } from "../lib/countries";

export const dynamic = "force-dynamic";

function getSafeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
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
    <div className="h-[100dvh] w-full overflow-y-scroll snap-y snap-mandatory bg-zinc-950">
      <div className="fixed top-3 left-0 right-0 z-50 max-w-md mx-auto px-4 flex items-center justify-between gap-2">
        <Link
          href={activeCountry ? `/?country=${encodeURIComponent(activeCountry)}` : "/"}
          className="bg-white/95 backdrop-blur text-zinc-950 font-mono text-[11px] font-bold px-3.5 py-1.5 rounded-full border border-zinc-300 shadow-md"
        >
          ← PORTAL
        </Link>

        <div className="flex items-center gap-1.5">
          {activeCountry && (
            <>
              <Link
                href={`/country/${getCountrySlug(activeCountry)}`}
                className="bg-zinc-950 text-white font-mono text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/20 shadow-md"
              >
                INTEL HUB ↗
              </Link>
              <Link
                href="/brief-scroll"
                className="bg-red-600 text-white font-mono text-[10px] font-bold px-2.5 py-1 rounded-full shadow-md"
              >
                {activeCountry.toUpperCase()} ✕
              </Link>
            </>
          )}
          <span className="bg-yellow-400 text-zinc-950 font-mono text-[10px] font-extrabold px-3 py-1 rounded-full border border-zinc-900 shadow-md">
            ⚡ GEOPOLITIC.IN BRIEF
          </span>
        </div>
      </div>

      {articles.length === 0 ? (
        <section className="h-[100dvh] w-full flex flex-col items-center justify-center max-w-md mx-auto bg-white text-zinc-950 px-6 text-center">
          <p className="font-mono text-xs text-zinc-600 mb-4">
            {activeCountry
              ? `No live briefs currently matched ${activeCountry}.`
              : "Syncing live international news feeds..."}
          </p>
          <Link
            href="/brief-scroll"
            className="bg-zinc-950 text-white font-mono text-xs font-bold px-4 py-2"
          >
            VIEW ALL COUNTRIES
          </Link>
        </section>
      ) : (
        articles.map((item, idx) => {
          const itemCountries = getArticleCountries(item);
          const safeUrl = getSafeExternalUrl(item.source_url || item.canonical_url);
          const pubTime = formatDate(item.published_at || item.created_at);

          return (
            <section
              key={item.id}
              className="h-[100dvh] w-full snap-start flex flex-col justify-between max-w-md mx-auto bg-white text-zinc-950 border-x border-zinc-200 overflow-hidden"
            >
              <div className={`${item.image_url ? "h-[40%]" : "h-[24%]"} w-full relative bg-zinc-900`}>
                {item.image_url ? (
                  <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-950 flex items-center justify-center px-6">
                    <span className="font-mono text-xs text-zinc-400 uppercase tracking-widest">
                      {item.source_name || "GLOBAL WIRE"}
                    </span>
                  </div>
                )}
                <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-1.5">
                  <span className="bg-red-600 text-white font-mono text-[10px] font-bold px-2.5 py-1 uppercase">
                    {item.primary_country || item.region || item.theater || "GLOBAL"}
                  </span>
                  <span className="bg-zinc-950/90 text-white font-mono text-[10px] font-bold px-2.5 py-1 uppercase">
                    {item.category || "GEOPOLITICS"}
                  </span>
                </div>
                <span className="absolute bottom-3 right-4 bg-white/90 text-zinc-900 font-mono text-[10px] font-bold px-2 py-0.5">
                  {idx + 1} / {articles.length}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] mb-2">
                    <span className="text-red-600 font-bold uppercase truncate">
                      ■ {item.source_name || "INTERNATIONAL WIRE"}
                    </span>
                    {pubTime && <span className="text-zinc-500 shrink-0">{pubTime}</span>}
                  </div>

                  <h2 className="font-serif text-xl sm:text-2xl font-bold leading-snug text-zinc-950 mb-3">
                    {item.title}
                  </h2>

                  <p className="text-zinc-700 text-sm leading-relaxed mb-3">{item.summary}</p>

                  {itemCountries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {itemCountries.map((country) => (
                        <Link
                          key={country}
                          href={`/brief-scroll?country=${encodeURIComponent(country)}`}
                          className="font-mono text-[10px] font-bold px-2 py-0.5 bg-zinc-100 hover:bg-zinc-950 hover:text-white border border-zinc-300 text-zinc-800 transition"
                        >
                          {country}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-zinc-200 flex items-center justify-between gap-2 font-mono text-[11px]">
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-red-600 font-bold hover:underline truncate"
                    >
                      Read on {item.source_name || "Publisher"} ↗
                    </a>
                  ) : (
                    <span className="text-zinc-500">Swipe up for next ↑</span>
                  )}

                  <a
                    href={`${waHost}${encodeURIComponent(
                      `${item.title} (${item.source_name || "GEOPOLITIC.IN"})${safeUrl ? ` — ${safeUrl}` : ""}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-1.5 rounded-full"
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
