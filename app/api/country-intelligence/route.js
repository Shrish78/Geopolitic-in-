import { NextResponse } from "next/server";
import { fetchLatestArticles } from "../../lib/supabase.js";
import {
  startNewsScheduler,
  getIngestionStatus,
  waitForInitialIngestion,
  runNewsIngestion,
  ensureFreshNews,
  INGESTION_INTERVAL_MS
} from "../../lib/newsIngestion.js";
import { ensureCountryCoverage } from "../../lib/countryNewsFetcher.js";
import { getCountryProfile } from "../../lib/countries.js";
import {
  summarizeCountryArticles,
  generateCountryAiBriefing
} from "../../lib/countryIntelligence.js";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    startNewsScheduler();

    const { searchParams } = new URL(req.url);
    const rawCountry = searchParams.get("country");
    const includeAi = searchParams.get("ai") !== "0";
    const forceRefresh = searchParams.get("refresh") === "1";

    if (!rawCountry || !rawCountry.trim()) {
      return NextResponse.json(
        { error: "Missing required country parameter." },
        { status: 400 }
      );
    }

    const profile = getCountryProfile(rawCountry);
    if (!profile) {
      return NextResponse.json(
        { error: `Unsupported country identifier: ${rawCountry}` },
        { status: 404 }
      );
    }

    let status = getIngestionStatus();
    let allArticles = await fetchLatestArticles({ limit: 180 });

    if (allArticles.length === 0) {
      if (status.isRunning) {
        await waitForInitialIngestion();
      } else if (!status.lastRunAt) {
        await runNewsIngestion({ trigger: "country-intel-cold-boot" });
      }
      allArticles = await fetchLatestArticles({ limit: 180 });
      status = getIngestionStatus();
    } else {
      const latestRecordTs = allArticles[0]?.created_at || allArticles[0]?.published_at || null;
      await ensureFreshNews({
        latestRecordTs,
        force: false,
        trigger: "country-intel-auto-5m"
      });
      status = getIngestionStatus();
    }

    // Ensure rich dedicated coverage for this specific country (cached 5m per country, zero Gemini cost)
    await ensureCountryCoverage(profile.name, { force: forceRefresh });

    const countryArticles = await fetchLatestArticles({
      limit: 120,
      country: profile.name
    });

    const summary = summarizeCountryArticles(profile, countryArticles);

    const ai = includeAi
      ? await generateCountryAiBriefing(profile, summary.articles, { forceRefresh })
      : { status: "skipped", briefing: null, error: null };

    const latestPublishedAt =
      summary.articles[0]?.published_at || summary.articles[0]?.created_at || null;
    const lastUpdated = status.lastSuccessAt || latestPublishedAt || new Date().toISOString();
    const nextScheduledUpdate =
      status.nextRunAt || new Date(Date.now() + INGESTION_INTERVAL_MS).toISOString();

    return NextResponse.json(
      {
        profile,
        articles: summary.articles,
        totalArticles: summary.articles.length,
        categoryCounts: summary.categoryCounts,
        publishers: summary.publishers,
        importantDevelopments: summary.importantDevelopments,
        relatedCountries: summary.relatedCountries,
        ai,
        latestPublishedAt,
        lastUpdated,
        nextScheduledUpdate
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[API /api/country-intelligence] Error:", err?.message || err);
    return NextResponse.json(
      { error: "Unable to load Country Intelligence right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
