import { NextResponse } from "next/server";
import { findArticleBySlugInDatabase } from "../../lib/supabase.js";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../../lib/newsIngestion.js";
import { findCorroboratingArticles } from "../../lib/articles.js";
import { generateArticleEditorialReport } from "../../lib/articleReport.js";
import { fetchArticleMetadataFromPage, canEnrichArticleUrl } from "../../lib/imageQuality.js";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req) {
  try {
    startNewsScheduler();

    const { searchParams } = new URL(req.url);
    const slug = (searchParams.get("slug") || "").trim();
    const forceRefresh = searchParams.get("refresh") === "1";

    if (!slug || slug.length > 160) {
      return NextResponse.json(
        { error: "Invalid or missing article slug." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    let { article, pool: allArticles } = await findArticleBySlugInDatabase(slug);
    const status = getIngestionStatus();

    if (!article && allArticles.length === 0) {
      if (status.isRunning) {
        await waitForInitialIngestion();
      } else if (!status.lastRunAt) {
        await runNewsIngestion({ trigger: "article-report-cold-boot" });
      }
      const retried = await findArticleBySlugInDatabase(slug);
      article = retried.article;
      allArticles = retried.pool;
    }

    if (!article) {
      return NextResponse.json(
        { error: "Article not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const pageUrl = article.source_url || article.canonical_url;
    if (canEnrichArticleUrl(pageUrl)) {
      const pageMeta = await fetchArticleMetadataFromPage(pageUrl, { timeoutMs: 2200 });
      if (pageMeta) {
        article._pageMeta = pageMeta;
      }
    }

    const corroborating = findCorroboratingArticles(article, allArticles, 4);
    const aiResult = await generateArticleEditorialReport(article, corroborating, {
      forceRefresh
    });

    const cacheControl = forceRefresh
      ? "no-store"
      : "public, max-age=60, s-maxage=300, stale-while-revalidate=600";

    return NextResponse.json(
      {
        slug,
        ...aiResult
      },
      { headers: { "Cache-Control": cacheControl } }
    );
  } catch (err) {
    console.error("[API /api/article-report] Error:", err?.message || err);
    return NextResponse.json(
      { error: "Unable to load editorial report right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
