import { fetchLatestArticles } from "./lib/supabase";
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

  let articles = await fetchLatestArticles({ limit: 200 });
  let status = getIngestionStatus();

  // If the server just booted and has no articles yet, wait for initial real RSS fetch;
  // otherwise run the 5-minute staleness guard so pages never render >5m stale data.
  if (articles.length === 0) {
    if (status.isRunning) {
      await waitForInitialIngestion();
    } else if (!status.lastRunAt) {
      await runNewsIngestion({ trigger: "ssr-cold-boot" });
    }
    articles = await fetchLatestArticles({ limit: 200 });
    status = getIngestionStatus();
  } else {
    const latestRecordTs = articles[0]?.created_at || articles[0]?.published_at || null;
    const freshness = await ensureFreshNews({
      latestRecordTs,
      force: false,
      trigger: "ssr-auto-5m"
    });
    if (freshness.triggered) {
      articles = await fetchLatestArticles({ limit: 200 });
    }
    status = getIngestionStatus();
  }

  // If landing directly on a specific country query param, ensure rich coverage for that nation
  if (initialCountry !== "ALL") {
    await ensureCountryCoverage(initialCountry, { force: false });
    articles = await fetchLatestArticles({ limit: 200 });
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
