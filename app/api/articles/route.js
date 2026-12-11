import { NextResponse } from "next/server";
import {
  fetchLatestArticles,
  getSupabaseClient,
  isSupabaseConfigured,
  updateArticleImageUrls
} from "../../lib/supabase.js";
import {
  getIngestionStatus,
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  ensureFreshNews
} from "../../lib/newsIngestion.js";
import {
  getArticleCountries,
  normalizeCountryName,
  mapArticleToIntelCategories,
  articleMatchesCountry
} from "../../lib/countries.js";
import { ensureCountryCoverage } from "../../lib/countryNewsFetcher.js";
import { scheduleBackgroundImageEnrichment } from "../../lib/imageQuality.js";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req) {
  try {
    // Ensure server scheduler is active on Node runtime even if instrumentation wasn't triggered
    startNewsScheduler();

    const { searchParams } = new URL(req.url);
    const rawCountry = searchParams.get("country");
    const country = rawCountry ? normalizeCountryName(rawCountry) : null;
    const rawCategory = (searchParams.get("category") || "").trim();
    const rawRegion = (searchParams.get("region") || "").trim();
    const rawQuery = (searchParams.get("q") || "").trim().toLowerCase();
    const wantRefresh = searchParams.get("refresh") === "1";

    const rawLimit = Number(searchParams.get("limit") || 180);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.floor(rawLimit), 1), 300)
      : 180;

    let status = getIngestionStatus();
    let allArticles = await fetchLatestArticles({ limit: 300 });

    // On a fresh cold boot before the first ingestion finishes, await the in-flight run
    if (allArticles.length === 0) {
      if (status.isRunning) {
        await waitForInitialIngestion();
      } else if (!status.lastRunAt) {
        await runNewsIngestion({ trigger: "cold-boot-sync" });
      }
      allArticles = await fetchLatestArticles({ limit: 300 });
      status = getIngestionStatus();
    } else {
      // Self-healing 5-minute freshness guard (page refreshes never block on RSS fetching;
      // manual Refresh button triggers a bounded check respecting the 45s cooldown)
      const latestCreatedTs = allArticles[0]?.created_at || allArticles[0]?.published_at || null;
      const freshness = await ensureFreshNews({
        latestRecordTs: latestCreatedTs,
        force: wantRefresh,
        background: !wantRefresh,
        trigger: wantRefresh ? "manual-refresh" : "auto-5m-stale-refresh"
      });
      if (freshness.triggered) {
        allArticles = await fetchLatestArticles({ limit: 300, bypassCache: wantRefresh });
        status = getIngestionStatus();
      }
    }

    // If a specific country is requested, enrich with dedicated country-specific RSS sources if sparse/stale
    if (country) {
      const enriched = await ensureCountryCoverage(country, { force: wantRefresh });
      if (enriched.inserted > 0) {
        allArticles = await fetchLatestArticles({ limit: 300 });
      }
    }

    // Compute live country counts across all current articles
    const countryCounts = {};
    for (const article of allArticles) {
      for (const c of getArticleCountries(article)) {
        countryCounts[c] = (countryCounts[c] || 0) + 1;
      }
    }

    let filteredArticles = country
      ? allArticles.filter((a) => articleMatchesCountry(a, country))
      : [...allArticles];

    if (rawCategory && rawCategory.toUpperCase() !== "ALL") {
      const catUpper = rawCategory.toUpperCase();
      filteredArticles = filteredArticles.filter((a) => {
        const storedCat = String(a.category || "").toUpperCase();
        if (storedCat === catUpper) return true;
        const intelCats = mapArticleToIntelCategories(a).map((c) => c.toUpperCase());
        return intelCats.includes(catUpper);
      });
    }

    if (rawRegion && rawRegion.toUpperCase() !== "ALL") {
      const regUpper = rawRegion.toUpperCase();
      filteredArticles = filteredArticles.filter(
        (a) =>
          String(a.region || "").toUpperCase() === regUpper ||
          String(a.theater || "").toUpperCase() === regUpper
      );
    }

    if (rawQuery) {
      filteredArticles = filteredArticles.filter((a) =>
        `${a.title || ""} ${a.summary || ""} ${a.region || ""} ${getArticleCountries(a).join(" ")}`
          .toLowerCase()
          .includes(rawQuery)
      );
    }

    const finalList = filteredArticles.slice(0, limit);

    if (finalList.some((a) => !a.image_url)) {
      scheduleBackgroundImageEnrichment(
        finalList.slice(0, 40),
        (updated) => updateArticleImageUrls(getSupabaseClient({ serviceRole: true }), updated),
        { maxToEnrich: 12, concurrency: 6, timeoutMs: 2800 }
      );
    }

    const latestArticleTs =
      finalList[0]?.published_at ||
      allArticles[0]?.published_at ||
      allArticles[0]?.created_at ||
      null;

    const cacheControl = wantRefresh
      ? "no-store"
      : "public, max-age=15, s-maxage=30, stale-while-revalidate=120";

    return NextResponse.json(
      {
        articles: finalList,
        selectedCountry: country,
        totalArticles: allArticles.length,
        filteredTotal: filteredArticles.length,
        countryCounts,
        latestPublishedAt: latestArticleTs,
        lastUpdated: status.lastSuccessAt || latestArticleTs,
        nextScheduledUpdate:
          status.nextRunAt || new Date(Date.now() + status.intervalMs).toISOString(),
        schedulerActive: status.schedulerStarted || process.env.VERCEL === "1",
        intervalSeconds: Math.round(status.intervalMs / 1000),
        usingSupabase: isSupabaseConfigured()
      },
      { headers: { "Cache-Control": cacheControl } }
    );
  } catch (err) {
    console.error("[API /api/articles] Failed:", err?.message || err);
    return NextResponse.json(
      { error: "Unable to load live articles", articles: [] },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
