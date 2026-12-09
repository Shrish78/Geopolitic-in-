import { NextResponse } from "next/server";
import { fetchLatestArticles } from "../../lib/supabase.js";
import {
  startNewsScheduler,
  getIngestionStatus,
  waitForInitialIngestion,
  runNewsIngestion
} from "../../lib/newsIngestion.js";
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
    let allArticles = await fetchLatestArticles({ limit: 120 });

    if (allArticles.length === 0) {
      if (status.isRunning) {
        await waitForInitialIngestion();
      } else if (!status.lastRunAt) {
        await runNewsIngestion({ trigger: "country-intel-cold-boot" });
      }
      status = getIngestionStatus();
    }

    const countryArticles = await fetchLatestArticles({
      limit: 60,
      country: profile.name
    });

    const summary = summarizeCountryArticles(profile, countryArticles);

    const ai = includeAi
      ? await generateCountryAiBriefing(profile, summary.articles, { forceRefresh })
      : { status: "skipped", briefing: null, error: null };

    const latestArticleTs =
      summary.articles[0]?.published_at || summary.articles[0]?.created_at || null;

    return NextResponse.json(
      {
        profile,
        articles: summary.articles,
        categoryCounts: summary.categoryCounts,
        publishers: summary.publishers,
        importantDevelopments: summary.importantDevelopments,
        relatedCountries: summary.relatedCountries,
        ai,
        lastUpdated: status.lastSuccessAt || latestArticleTs,
        nextScheduledUpdate: status.nextRunAt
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
