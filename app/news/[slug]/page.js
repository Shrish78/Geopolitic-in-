import { notFound } from "next/navigation";
import {
  fetchLatestArticles,
  getSupabaseClient,
  updateArticleImageUrls
} from "../../lib/supabase";
import {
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

  // Enrich the opened article once (cached 6h) for verified hero photo + lead paragraphs
  const articlePageUrl = article.source_url || article.canonical_url;
  if (canEnrichArticleUrl(articlePageUrl)) {
    const pageMeta = await fetchArticleMetadataFromPage(articlePageUrl, { timeoutMs: 2400 });
    if (pageMeta) {
      article._pageMeta = pageMeta;
      if ((!article.image_url || isLowValueImageUrl(article.image_url)) && pageMeta.imageUrl) {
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
