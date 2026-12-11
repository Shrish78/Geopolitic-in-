import { fetchLatestArticles } from "../lib/supabase";
import {
  startNewsScheduler,
  ensureFreshNews,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../lib/newsIngestion";
import { getCountryOptionsList } from "../lib/intelligenceTools";
import IntelligenceSuiteClient from "../components/IntelligenceSuiteClient";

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

export const metadata = {
  title: "Intelligence Command Suite — GEOPOLITIC.IN",
  description:
    "Daily Intelligence Briefing, Geopolitical Risk Monitor, Global Conflict Tracker, Country Comparison, Geopolitical Timeline, Personalized Wire, and Daily Quiz. BEYOND THE HEADLINES. INTO THE INTELLIGENCE.",
  openGraph: {
    title: "GEOPOLITIC.IN — Intelligence Command Suite",
    description:
      "BEYOND THE HEADLINES. INTO THE INTELLIGENCE. Live risk radar, conflict tracker, daily briefing, and country comparison.",
    type: "website",
    url: `${SITE_URL}/intelligence`,
    images: [
      {
        url: `${SITE_URL}/og-geopolitic-v2.png?v=202612`,
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "GEOPOLITIC.IN Intelligence Command Suite"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "GEOPOLITIC.IN — Intelligence Command Suite",
    description:
      "BEYOND THE HEADLINES. INTO THE INTELLIGENCE. Live risk radar, conflict tracker, daily briefing, and country comparison.",
    images: [`${SITE_URL}/og-geopolitic-v2.png?v=202612`]
  }
};

export default async function IntelligencePage({ searchParams }) {
  startNewsScheduler();
  const resolvedSearch = searchParams ? await searchParams : {};

  let status = getIngestionStatus();
  let articles = [];

  try {
    articles = await fetchLatestArticles({ limit: 140 });

    if (articles.length === 0) {
      if (status.isRunning) {
        await raceWithBudget(waitForInitialIngestion(), 3000);
      } else if (!status.lastRunAt) {
        await raceWithBudget(runNewsIngestion({ trigger: "intelligence-page-cold-boot" }), 3000);
      }
      articles = await fetchLatestArticles({ limit: 140 });
    } else {
      const latestRecordTs = articles[0]?.created_at || articles[0]?.published_at || null;
      await ensureFreshNews({
        latestRecordTs,
        force: false,
        background: true,
        trigger: "intelligence-page-auto-5m"
      }).catch(() => {});
    }
  } catch (err) {
    console.error("[SSR /intelligence] Recoverable error:", err?.message || err);
  }

  const countryOptions = getCountryOptionsList();

  return (
    <IntelligenceSuiteClient
      articles={articles}
      countryOptions={countryOptions}
      initialTab={typeof resolvedSearch?.tab === "string" ? resolvedSearch.tab : "briefing"}
      initialCompareA={typeof resolvedSearch?.a === "string" ? resolvedSearch.a : "india"}
      initialCompareB={typeof resolvedSearch?.b === "string" ? resolvedSearch.b : "china"}
    />
  );
}
