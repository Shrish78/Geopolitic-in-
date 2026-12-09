import { notFound } from "next/navigation";
import { fetchLatestArticles } from "../../lib/supabase";
import {
  startNewsScheduler,
  getIngestionStatus,
  waitForInitialIngestion,
  runNewsIngestion
} from "../../lib/newsIngestion";
import {
  COUNTRY_CATALOG,
  getCountryProfile,
  getArticleCountries
} from "../../lib/countries";
import { summarizeCountryArticles } from "../../lib/countryIntelligence";
import CountryIntelligenceClient from "../../components/CountryIntelligenceClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const resolved = await params;
  const profile = getCountryProfile(resolved?.slug);
  if (!profile) {
    return {
      title: "Country Not Found — GEOPOLITIC.IN"
    };
  }
  return {
    title: `${profile.name} Country Intelligence — GEOPOLITIC.IN`,
    description: `Live multi-source geopolitical intelligence, AI briefing, Politics, Defence, Economy, Diplomacy, and Security dispatches for ${profile.name}.`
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
  let allArticles = await fetchLatestArticles({ limit: 120 });

  if (allArticles.length === 0) {
    if (status.isRunning) {
      await waitForInitialIngestion();
    } else if (!status.lastRunAt) {
      await runNewsIngestion({ trigger: "country-page-cold-boot" });
    }
    allArticles = await fetchLatestArticles({ limit: 120 });
    status = getIngestionStatus();
  }

  const countryArticles = await fetchLatestArticles({
    limit: 60,
    country: profile.name
  });

  const summary = summarizeCountryArticles(profile, countryArticles);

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

  const latestArticleTs =
    summary.articles[0]?.published_at ||
    summary.articles[0]?.created_at ||
    allArticles[0]?.published_at ||
    null;

  const initialTab = resolvedSearch?.tab === "profile" ? "profile" : "intelligence";

  return (
    <CountryIntelligenceClient
      profile={profile}
      initialArticles={summary.articles}
      initialCategoryCounts={summary.categoryCounts}
      initialPublishers={summary.publishers}
      initialDevelopments={summary.importantDevelopments}
      initialRelatedCountries={summary.relatedCountries}
      countryDirectory={countryDirectory}
      allCountryCounts={allCountryCounts}
      initialLastUpdated={status.lastSuccessAt || latestArticleTs}
      initialTab={initialTab}
    />
  );
}
