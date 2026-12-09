import { fetchLatestArticles } from "../../../lib/supabase.js";
import {
  startNewsScheduler,
  getIngestionStatus,
  ensureFreshNews,
  INGESTION_INTERVAL_MS
} from "../../../lib/newsIngestion.js";
import { ensureCountryCoverage } from "../../../lib/countryNewsFetcher.js";
import { getCountryProfile } from "../../../lib/countries.js";
import {
  summarizeCountryArticles,
  buildInstantCountryOverview,
  getCachedCountryBriefing,
  streamCountryBriefingNarrative
} from "../../../lib/countryIntelligence.js";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function formatSse(event, data) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET(req) {
  startNewsScheduler();

  const { searchParams } = new URL(req.url);
  const rawCountry = (searchParams.get("country") || "").trim();
  const depth = searchParams.get("depth") === "deep" ? "deep" : "essential";
  const forceRefresh = searchParams.get("refresh") === "1";

  const profile = getCountryProfile(rawCountry);
  if (!profile) {
    return new Response(
      JSON.stringify({ error: `Unsupported country identifier: ${rawCountry}` }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event, payload) => {
        try {
          controller.enqueue(encoder.encode(formatSse(event, payload)));
        } catch {
          // stream already closed by client
        }
      };

      try {
        // PHASE 1 (< 80ms): Read immediately available country articles and emit instant overview
        let countryArticles = await fetchLatestArticles({
          limit: 120,
          country: profile.name
        });

        let summary = summarizeCountryArticles(profile, countryArticles);
        let instantOverview = buildInstantCountryOverview(profile, summary);
        const status = getIngestionStatus();

        send("overview", {
          profile,
          articles: summary.articles,
          totalArticles: summary.articles.length,
          categoryCounts: summary.categoryCounts,
          publishers: summary.publishers,
          importantDevelopments: summary.importantDevelopments,
          relatedCountries: summary.relatedCountries,
          instantOverview,
          latestPublishedAt:
            summary.articles[0]?.published_at || summary.articles[0]?.created_at || null,
          lastUpdated: status.lastSuccessAt || new Date().toISOString(),
          nextScheduledUpdate:
            status.nextRunAt || new Date(Date.now() + INGESTION_INTERVAL_MS).toISOString()
        });

        // PHASE 2: Enrich sparse country feed or refresh if forced (only when needed)
        if (forceRefresh || countryArticles.length < 10) {
          send("progress", { stage: "enriching", message: `Checking regional sources for ${profile.name}...` });
          await Promise.all([
            ensureFreshNews({ force: false, trigger: "country-stream-check" }),
            ensureCountryCoverage(profile.name, { force: forceRefresh })
          ]);
          const refreshed = await fetchLatestArticles({
            limit: 120,
            country: profile.name
          });
          if (refreshed.length !== countryArticles.length || forceRefresh) {
            countryArticles = refreshed;
            summary = summarizeCountryArticles(profile, countryArticles);
            instantOverview = buildInstantCountryOverview(profile, summary);
            send("overview", {
              profile,
              articles: summary.articles,
              totalArticles: summary.articles.length,
              categoryCounts: summary.categoryCounts,
              publishers: summary.publishers,
              importantDevelopments: summary.importantDevelopments,
              relatedCountries: summary.relatedCountries,
              instantOverview,
              latestPublishedAt:
                summary.articles[0]?.published_at || summary.articles[0]?.created_at || null,
              lastUpdated: getIngestionStatus().lastSuccessAt || new Date().toISOString(),
              nextScheduledUpdate:
                getIngestionStatus().nextRunAt ||
                new Date(Date.now() + INGESTION_INTERVAL_MS).toISOString()
            });
          }
        }

        if (summary.articles.length === 0) {
          send("complete", {
            ai: {
              status: "no_articles",
              briefing: null,
              error: `No live wire dispatches currently mention ${profile.name}.`
            }
          });
          controller.close();
          return;
        }

        // PHASE 3: Check 15-min cache first -> instant 0ms AI completion!
        if (!forceRefresh) {
          const cached = getCachedCountryBriefing(profile, summary.articles, depth);
          if (cached) {
            send("complete", { ai: { ...cached, fromCache: true } });
            controller.close();
            return;
          }
        }

        // PHASE 4: Stream live Gemini synthesis progressively token-by-token
        send("progress", {
          stage: "synthesizing",
          message:
            depth === "deep"
              ? "Streaming deep strategic assessment..."
              : "Streaming live intelligence synthesis..."
        });

        const streamed = await streamCountryBriefingNarrative(profile, summary.articles, {
          depth,
          onDelta: (piece, accumulated) => {
            send("delta", { piece, accumulated });
          }
        });

        if (streamed.status === "ready" || streamed.status === "cached") {
          send("complete", { ai: streamed.result });
        } else {
          send("complete", {
            ai: {
              status: "unavailable",
              briefing: instantOverview.briefing,
              fallbackMode: "instant-baseline",
              error: streamed.error
            }
          });
        }
      } catch (err) {
        send("error", {
          message: err?.message || "Unable to complete live intelligence stream."
        });
      } finally {
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      Connection: "keep-alive"
    }
  });
}
