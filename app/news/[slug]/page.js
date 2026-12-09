import { notFound } from "next/navigation";
import { fetchLatestArticles } from "../../lib/supabase";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../../lib/newsIngestion";
import {
  findArticleBySlug,
  generateArticleSlug,
  findCorroboratingArticles,
  findRelatedArticles,
  findTrendingArticles,
  getArticleLocationLabel,
  getArticlePrimaryDesk
} from "../../lib/articles";
import { buildBaselineArticleDossier } from "../../lib/articleReport";
import { getArticleCountries } from "../../lib/countries";
import ArticlePageClient from "../../components/ArticlePageClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const resolved = await params;
  const allArticles = await fetchLatestArticles({ limit: 150 });
  const article = findArticleBySlug(allArticles, resolved?.slug);

  if (!article) {
    return {
      title: "Article Not Found — GEOPOLITIC.IN"
    };
  }

  return {
    title: `${article.title} — GEOPOLITIC.IN`,
    description:
      article.summary ||
      "In-depth geopolitical reporting and strategic analysis on GEOPOLITIC.IN."
  };
}

export default async function NewsArticlePage({ params }) {
  startNewsScheduler();

  const resolved = await params;
  let allArticles = await fetchLatestArticles({ limit: 150 });
  let status = getIngestionStatus();

  if (allArticles.length === 0) {
    if (status.isRunning) {
      await waitForInitialIngestion();
    } else if (!status.lastRunAt) {
      await runNewsIngestion({ trigger: "news-article-cold-boot" });
    }
    allArticles = await fetchLatestArticles({ limit: 150 });
    status = getIngestionStatus();
  }

  const article = findArticleBySlug(allArticles, resolved?.slug);
  if (!article) {
    notFound();
  }

  const canonicalSlug = generateArticleSlug(article);
  const corroborating = findCorroboratingArticles(article, allArticles, 4);
  const baselineDossier = buildBaselineArticleDossier(article, corroborating);
  const relatedArticles = findRelatedArticles(article, allArticles, 4).map((a) => ({
    ...a,
    slug: generateArticleSlug(a)
  }));
  const trendingArticles = findTrendingArticles(allArticles, article.id, 5).map((a) => ({
    ...a,
    slug: generateArticleSlug(a)
  }));
  const latestUpdates = allArticles
    .filter((a) => a.id !== article.id)
    .slice(0, 6)
    .map((a) => ({
      ...a,
      slug: generateArticleSlug(a)
    }));

  const searchIndex = allArticles.slice(0, 60).map((a) => ({
    id: a.id,
    slug: generateArticleSlug(a),
    title: a.title,
    category: a.category || "Geopolitics",
    region: a.region || a.theater || "Global",
    published_at: a.published_at || a.created_at || null
  }));

  const countryCounts = {};
  for (const a of allArticles) {
    for (const c of getArticleCountries(a)) {
      countryCounts[c] = (countryCounts[c] || 0) + 1;
    }
  }

  return (
    <ArticlePageClient
      article={{
        ...article,
        slug: canonicalSlug,
        locationLabel: getArticleLocationLabel(article),
        deskLabel: getArticlePrimaryDesk(article)
      }}
      initialDossier={baselineDossier}
      relatedArticles={relatedArticles}
      trendingArticles={trendingArticles}
      latestUpdates={latestUpdates}
      searchIndex={searchIndex}
      countryCounts={countryCounts}
      siteLastUpdated={status.lastSuccessAt || article.published_at || article.created_at || null}
    />
  );
}
