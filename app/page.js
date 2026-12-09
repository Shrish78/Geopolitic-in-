import { fetchLatestArticles } from "./lib/supabase";
import {
  getIngestionStatus,
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion
} from "./lib/newsIngestion";
import { normalizeCountryName } from "./lib/countries";
import { isRazorpayConfigured } from "./lib/payments";
import PortalClient from "./components/PortalClient";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }) {
  // Ensure the server-side 3-minute ingestion scheduler is running
  startNewsScheduler();

  const resolvedParams = searchParams ? await searchParams : {};
  const initialCountry = resolvedParams?.country
    ? normalizeCountryName(String(resolvedParams.country)) || "ALL"
    : "ALL";

  let articles = await fetchLatestArticles({ limit: 100 });
  let status = getIngestionStatus();

  // If the server just booted and has no articles yet, wait for the initial real RSS fetch
  if (articles.length === 0) {
    if (status.isRunning) {
      await waitForInitialIngestion();
    } else if (!status.lastRunAt) {
      await runNewsIngestion({ trigger: "ssr-cold-boot" });
    }
    articles = await fetchLatestArticles({ limit: 100 });
    status = getIngestionStatus();
  }

  const latestArticleTs = articles[0]?.published_at || articles[0]?.created_at || null;
  const paymentsEnabled = isRazorpayConfigured();

  return (
    <PortalClient
      articles={articles}
      initialCountry={initialCountry}
      initialLastUpdated={status.lastSuccessAt || latestArticleTs}
      initialNextUpdate={status.nextRunAt}
      paymentsEnabled={paymentsEnabled}
    />
  );
}
