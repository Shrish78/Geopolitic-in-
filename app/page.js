import {
  fetchLatestArticles,
  getSupabaseClient,
  updateArticleImageUrls
} from "./lib/supabase";
import {
  getIngestionStatus,
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  ensureFreshNews
} from "./lib/newsIngestion";
import { ensureCountryCoverage } from "./lib/countryNewsFetcher";
import { normalizeCountryName } from "./lib/countries";
import { isRazorpayConfigured } from "./lib/payments";
import { scheduleBackgroundImageEnrichment } from "./lib/imageQuality";
import PortalClient from "./components/PortalClient";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set([
  "ALL",
  "CONFLICT",
  "DEFENSE",
  "DIPLOMACY",
  "ECONOMY",
  "ELECTIONS",
  "SANCTIONS",
  "TECHNOLOGY",
  "SOCIETY",
  "GEOPOLITICS",
  "SAVED"
]);

export default async function Home({ searchParams }) {
  // Ensure the server-side 5-minute ingestion scheduler is running
  startNewsScheduler();

  const resolvedParams = searchParams ? await searchParams : {};
  const initialCountry = resolvedParams?.country
    ? normalizeCountryName(String(resolvedParams.country)) || "ALL"
    : "ALL";

  const rawCategory = resolvedParams?.category
    ? String(resolvedParams.category).trim().toUpperCase()
    : "ALL";
  const initialCategory = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "ALL";

  const initialRegion =
    resolvedParams?.region && String(resolvedParams.region).trim()
      ? String(resolvedParams.region).trim()
      : "ALL";

  const initialView =
    resolvedParams?.view && String(resolvedParams.view).trim()
      ? String(resolvedParams.view).trim().toLowerCase()
      : "";

  let articles = await fetchLatestArticles({ limit: 120 });
  let status = getIngestionStatus();

  // If the server just booted and has no articles yet, wait for initial real RSS fetch;
  // otherwise run the 5-minute staleness guard in background so SSR HTML stays instant.
  if (articles.length === 0) {
    if (status.isRunning) {
      await waitForInitialIngestion();
    } else if (!status.lastRunAt) {
      await runNewsIngestion({ trigger: "ssr-cold-boot" });
    }
    articles = await fetchLatestArticles({ limit: 120 });
    status = getIngestionStatus();
  } else {
    const latestRecordTs = articles[0]?.created_at || articles[0]?.published_at || null;
    await ensureFreshNews({
      latestRecordTs,
      force: false,
      background: true,
      trigger: "ssr-auto-5m"
    });
    status = getIngestionStatus();
  }

  // If landing directly on a specific country query param, ensure rich coverage for that nation
  if (initialCountry !== "ALL") {
    const hasCountryMatches = articles.some(
      (a) =>
        a.primary_country === initialCountry ||
        (Array.isArray(a.countries) && a.countries.includes(initialCountry))
    );
    if (!hasCountryMatches) {
      await ensureCountryCoverage(initialCountry, { force: false });
      articles = await fetchLatestArticles({ limit: 120 });
    } else {
      ensureCountryCoverage(initialCountry, { force: false }).catch(() => {});
    }
  }

  // Apply cached OG images immediately (0ms) and backfill any uncached missing images in background
  if (articles.some((a) => !a.image_url)) {
    scheduleBackgroundImageEnrichment(
      articles.slice(0, 60),
      (updated) => updateArticleImageUrls(getSupabaseClient({ serviceRole: true }), updated),
      { maxToEnrich: 16, concurrency: 6, timeoutMs: 3000 }
    );
  }

  const latestPublishedAt = articles[0]?.published_at || articles[0]?.created_at || null;
  const paymentsEnabled = isRazorpayConfigured();

  return (
    <PortalClient
      articles={articles}
      initialCountry={initialCountry}
      initialCategory={initialCategory}
      initialRegion={initialRegion}
      initialView={initialView}
      initialLatestPublishedAt={latestPublishedAt}
      initialLastUpdated={status.lastSuccessAt || latestPublishedAt}
      initialNextUpdate={status.nextRunAt}
      paymentsEnabled={paymentsEnabled}
    />
  );
}
