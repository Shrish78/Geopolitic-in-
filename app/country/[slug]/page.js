import { notFound } from "next/navigation";
import {
  fetchLatestArticles,
  getSupabaseClient,
  updateArticleImageUrls
} from "../../lib/supabase";
import { scheduleBackgroundImageEnrichment, isLowValueImageUrl } from "../../lib/imageQuality";
import {
  startNewsScheduler,
  getIngestionStatus,
  waitForInitialIngestion,
  runNewsIngestion,
  ensureFreshNews
} from "../../lib/newsIngestion";
import { ensureCountryCoverage } from "../../lib/countryNewsFetcher";
import {
  COUNTRY_CATALOG,
  getCountryProfile,
  getArticleCountries,
  articleMatchesCountry
} from "../../lib/countries";
import {
  summarizeCountryArticles,
  buildInstantCountryOverview,
  getCachedCountryBriefing
} from "../../lib/countryIntelligence";
import CountryIntelligenceClient from "../../components/CountryIntelligenceClient";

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

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://geopolitic.in").replace(/\/+$/, "");

export async function generateMetadata({ params }) {
  const resolved = await params;
  const profile = getCountryProfile(resolved?.slug);
  if (!profile) {
    return {
      title: "Country Not Found — GEOPOLITIC.IN"
    };
  }
  const title = `${profile.name} Country Intelligence — GEOPOLITIC.IN`;
  const description = `Live multi-source geopolitical intelligence, AI briefing, Politics, Defence, Economy, Diplomacy, Security, Technology, and Society dispatches for ${profile.name}. BEYOND THE HEADLINES. INTO THE INTELLIGENCE.`;
  const ogUrl = `${SITE_URL}/api/og?title=${encodeURIComponent(
    `${profile.name} Intelligence Hub`
  )}&badge=${encodeURIComponent(
    `${profile.region.toUpperCase()} · COUNTRY INTELLIGENCE`
  )}&subtitle=${encodeURIComponent(
    `${profile.officialName} · Live multi-source geopolitical intelligence, defence, economy, and diplomatic dispatches.`
  )}&v=202612`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "GEOPOLITIC.IN",
      url: `${SITE_URL}/country/${profile.slug}`,
      images: [
        {
          url: ogUrl,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: `${profile.name} Country Intelligence — GEOPOLITIC.IN`
        }
      ]
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl]
    }
  };
}

export default async function CountryIntelligencePage({ params, searchParams }) {
  startNewsScheduler();

  const resolvedParams = await params;
  const resolvedSearch = searchParams ? await searchParams : {};
  const profile = getCountryProfile(resolvedParams?.slug);

  if (!profile) {
    notFound();
  }

  let status = getIngestionStatus();
  let allArticles = [];
  let countryArticles = [];

  try {
    allArticles = await fetchLatestArticles({ limit: 300 });

    if (allArticles.length === 0) {
      if (status.isRunning) {
        await raceWithBudget(waitForInitialIngestion(), 3000);
      } else if (!status.lastRunAt) {
        await raceWithBudget(runNewsIngestion({ trigger: "country-page-cold-boot" }), 3000);
      }
      allArticles = await fetchLatestArticles({ limit: 300 });
      status = getIngestionStatus();
    } else {
      const latestRecordTs = allArticles[0]?.created_at || allArticles[0]?.published_at || null;
      await ensureFreshNews({
        latestRecordTs,
        force: false,
        background: true,
        trigger: "country-page-auto-5m"
      }).catch(() => {});
      status = getIngestionStatus();
    }

    countryArticles = allArticles
      .filter((a) => articleMatchesCountry(a, profile.name))
      .slice(0, 120);

    // Tightly bound SSR country coverage wait (2.5s max) so slow feeds never trigger Vercel 504;
    // the client SSE stream automatically enriches and updates the hub progressively.
    if (countryArticles.length === 0) {
      await raceWithBudget(ensureCountryCoverage(profile.name, { force: false }), 2500);
      allArticles = await fetchLatestArticles({ limit: 300 });
      countryArticles = allArticles
        .filter((a) => articleMatchesCountry(a, profile.name))
        .slice(0, 120);
    } else if (countryArticles.length < 10) {
      ensureCountryCoverage(profile.name, { force: false }).catch(() => {});
    }

    if (countryArticles.some((a) => !a.image_url || isLowValueImageUrl(a.image_url))) {
      scheduleBackgroundImageEnrichment(
        countryArticles.slice(0, 30),
        (updated) => updateArticleImageUrls(getSupabaseClient({ serviceRole: true }), updated),
        { maxToEnrich: 12, concurrency: 6, timeoutMs: 2800 }
      );
    }
  } catch (err) {
    console.error(`[SSR /country/${profile.slug}] Recoverable error:`, err?.message || err);
  }

  const summary = summarizeCountryArticles(profile, countryArticles);
  const initialInstantOverview = buildInstantCountryOverview(profile, summary);
  const initialCachedBriefing = getCachedCountryBriefing(profile, summary.articles, "essential");

  // Real article counts across all catalog countries for the quick switcher
  const allCountryCounts = {};
  for (const article of allArticles) {
    for (const c of getArticleCountries(article)) {
      allCountryCounts[c] = (allCountryCounts[c] || 0) + 1;
    }
  }

  const countryDirectory = COUNTRY_CATALOG.map((entry) => {
    const p = getCountryProfile(entry.name);
    return {
      name: p.name,
      slug: p.slug,
      flag: p.flag,
      iso2: p.iso2,
      region: p.region,
      count: allCountryCounts[p.name] || 0
    };
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const latestPublishedAt =
    summary.articles[0]?.published_at ||
    summary.articles[0]?.created_at ||
    null;

  const initialTab = resolvedSearch?.tab === "profile" ? "profile" : "intelligence";
  const aiAvailable = Boolean((process.env.GEMINI_API_KEY || "").trim());

  return (
    <CountryIntelligenceClient
      profile={profile}
      initialArticles={summary.articles}
      initialCategoryCounts={summary.categoryCounts}
      initialPublishers={summary.publishers}
      initialDevelopments={summary.importantDevelopments}
      initialRelatedCountries={summary.relatedCountries}
      initialInstantOverview={initialInstantOverview}
      initialCachedBriefing={initialCachedBriefing}
      aiAvailable={aiAvailable}
      countryDirectory={countryDirectory}
      allCountryCounts={allCountryCounts}
      initialLatestPublishedAt={latestPublishedAt}
      initialLastUpdated={status.lastSuccessAt || latestPublishedAt}
      initialTab={initialTab}
    />
  );
}
