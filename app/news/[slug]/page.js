import { cache } from "react";
import { notFound } from "next/navigation";
import {
  fetchLatestArticles,
  findArticleBySlugInDatabase,
  getSupabaseClient,
  updateArticleImageUrls
} from "../../lib/supabase";
import {
  applyCachedMetadataImages,
  fetchArticleMetadataFromPage,
  canEnrichArticleUrl,
  isLowValueImageUrl
} from "../../lib/imageQuality";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../../lib/newsIngestion";
import {
  generateArticleSlug,
  findCorroboratingArticles,
  findRelatedArticles,
  findTrendingArticles,
  getArticleLocationLabel,
  getArticlePrimaryDesk,
  isDuplicateHeadlineText
} from "../../lib/articles";
import { buildBaselineArticleDossier } from "../../lib/articleReport";
import { getArticleCountries } from "../../lib/countries";
import ArticlePageClient from "../../components/ArticlePageClient";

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

// Deduplicate SSR lookup between generateMetadata and NewsArticlePage within a single request
const resolveArticleRequest = cache(async (rawSlug) => {
  const slug = String(rawSlug || "").trim();
  try {
    let { article, pool } = await findArticleBySlugInDatabase(slug);

    if (!article && pool.length === 0) {
      const status = getIngestionStatus();
      if (status.isRunning) {
        await raceWithBudget(waitForInitialIngestion(), 3000);
      } else if (!status.lastRunAt) {
        await raceWithBudget(runNewsIngestion({ trigger: "news-article-cold-boot" }), 3000);
      }
      const retried = await findArticleBySlugInDatabase(slug);
      article = retried.article;
      pool = retried.pool;
    }

    return { article, allArticles: pool };
  } catch (err) {
    console.error("[SSR /news/[slug]] Article lookup error:", err?.message || err);
    return { article: null, allArticles: [] };
  }
});

export async function generateMetadata({ params }) {
  const resolved = await params;
  const { article } = await resolveArticleRequest(resolved?.slug);

  if (!article) {
    return {
      title: "Article Not Found — GEOPOLITIC.IN"
    };
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.APP_URL ||
    "https://geopolitic.in"
  ).replace(/\/+$/, "");
  const ogImg = `${siteUrl}/api/og?title=${encodeURIComponent(
    String(article.title || "").slice(0, 100)
  )}&badge=${encodeURIComponent(String(article.category || "GEOPOLITICS").toUpperCase())}&v=202612`;
  const desc =
    article.summary ||
    "Beyond the Headlines. Into the Intelligence. In-depth geopolitical reporting and analysis on GEOPOLITIC.IN.";

  return {
    title: article.title,
    description: desc,
    openGraph: {
      type: "article",
      title: `${article.title} — GEOPOLITIC.IN`,
      description: desc,
      siteName: "GEOPOLITIC.IN",
      images: [{ url: ogImg, width: 1200, height: 630, type: "image/png", alt: article.title }]
    },
    twitter: {
      card: "summary_large_image",
      title: `${article.title} — GEOPOLITIC.IN`,
      description: desc,
      images: [ogImg]
    }
  };
}

export default async function NewsArticlePage({ params }) {
  startNewsScheduler();

  const resolved = await params;
  const { article: foundArticle, allArticles } = await resolveArticleRequest(resolved?.slug);
  const status = getIngestionStatus();

  if (!foundArticle) {
    notFound();
  }

  // Clone so per-request enrichment never mutates shared hot cache references unexpectedly
  const article = { ...foundArticle };

  // 1. Synchronously apply cached publisher metadata/image (0ms, zero network wait)
  applyCachedMetadataImages([article]);

  // 2. Non-blocking / tightly bounded metadata enrichment so opening an article stays fast (<300ms)
  const articlePageUrl = article.source_url || article.canonical_url;
  const needsPhoto = !article.image_url || isLowValueImageUrl(article.image_url);
  const needsSummary =
    !article.summary ||
    article.summary.trim().length < 55 ||
    isDuplicateHeadlineText(article.title, article.summary);

  if (canEnrichArticleUrl(articlePageUrl) && !article._pageMeta) {
    if (needsPhoto || needsSummary) {
      // Fast bounded wait (750ms max) only when the article actually lacks a photo or real summary
      const pageMeta = await raceWithBudget(
        fetchArticleMetadataFromPage(articlePageUrl, { timeoutMs: 750 }),
        900
      );
      if (pageMeta) {
        article._pageMeta = pageMeta;
        if (needsPhoto && pageMeta.imageUrl) {
          article.image_url = pageMeta.imageUrl;
          updateArticleImageUrls(getSupabaseClient({ serviceRole: true }), [
            {
              id: article.id,
              canonical_url: article.canonical_url,
              source_url: article.source_url,
              image_url: pageMeta.imageUrl
            }
          ]).catch(() => {});
        }
      }
    } else {
      // Article already has a verified photograph & summary: warm metadata cache in background without delaying SSR
      fetchArticleMetadataFromPage(articlePageUrl, { timeoutMs: 1800 }).catch(() => {});
    }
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

  const aiAvailable = Boolean((process.env.GEMINI_API_KEY || "").trim());

  return (
    <ArticlePageClient
      article={{
        ...article,
        slug: canonicalSlug,
        locationLabel: getArticleLocationLabel(article),
        deskLabel: getArticlePrimaryDesk(article)
      }}
      initialDossier={baselineDossier}
      aiAvailable={aiAvailable}
      relatedArticles={relatedArticles}
      trendingArticles={trendingArticles}
      latestUpdates={latestUpdates}
      searchIndex={searchIndex}
      countryCounts={countryCounts}
      siteLastUpdated={status.lastSuccessAt || article.published_at || article.created_at || null}
    />
  );
}
