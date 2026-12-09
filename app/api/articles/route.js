import { NextResponse } from "next/server";
import { fetchLatestArticles, isSupabaseConfigured } from "../../lib/supabase.js";
import {
  getIngestionStatus,
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion
} from "../../lib/newsIngestion.js";
import { getArticleCountries, normalizeCountryName } from "../../lib/countries.js";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    // Ensure server scheduler is active on Node runtime even if instrumentation wasn't triggered
    startNewsScheduler();

    const { searchParams } = new URL(req.url);
    const rawCountry = searchParams.get("country");
    const country = rawCountry ? normalizeCountryName(rawCountry) : null;
    const rawLimit = Number(searchParams.get("limit") || 80);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.floor(rawLimit), 1), 120) : 80;

    let status = getIngestionStatus();
    let allArticles = await fetchLatestArticles({ limit: 120 });

    // On a fresh cold boot before the first ingestion finishes, await the in-flight run
    if (allArticles.length === 0) {
      if (status.isRunning) {
        await waitForInitialIngestion();
      } else if (!status.lastRunAt) {
        await runNewsIngestion({ trigger: "cold-boot-sync" });
      }
      allArticles = await fetchLatestArticles({ limit: 120 });
      status = getIngestionStatus();
    }

    // Compute live country counts across all current articles
    const countryCounts = {};
    for (const article of allArticles) {
      for (const c of getArticleCountries(article)) {
        countryCounts[c] = (countryCounts[c] || 0) + 1;
      }
    }

    const filteredArticles = country
      ? (await fetchLatestArticles({ limit, country }))
      : allArticles.slice(0, limit);

    const latestArticleTs = allArticles[0]?.published_at || allArticles[0]?.created_at || null;

    return NextResponse.json(
      {
        articles: filteredArticles,
        selectedCountry: country,
        totalArticles: allArticles.length,
        countryCounts,
        lastUpdated: status.lastSuccessAt || latestArticleTs,
        nextScheduledUpdate: status.nextRunAt,
        schedulerActive: status.schedulerStarted,
        intervalSeconds: Math.round(status.intervalMs / 1000),
        usingSupabase: isSupabaseConfigured()
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[API /api/articles] Failed:", err?.message || err);
    return NextResponse.json(
      { error: "Unable to load live articles", articles: [] },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
