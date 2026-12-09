import { NextResponse } from "next/server";
import { fetchLatestArticles } from "../../lib/supabase.js";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../../lib/newsIngestion.js";
import {
  findArticleBySlug,
  findCorroboratingArticles
} from "../../lib/articles.js";
import { generateArticleEditorialReport } from "../../lib/articleReport.js";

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

    let allArticles = await fetchLatestArticles({ limit: 150 });
    const status = getIngestionStatus();

    if (allArticles.length === 0) {
      if (status.isRunning) {
        await waitForInitialIngestion();
      } else if (!status.lastRunAt) {
        await runNewsIngestion({ trigger: "article-report-cold-boot" });
      }
      allArticles = await fetchLatestArticles({ limit: 150 });
    }

    const article = findArticleBySlug(allArticles, slug);
    if (!article) {
      return NextResponse.json(
        { error: "Article not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const corroborating = findCorroboratingArticles(article, allArticles, 4);
    const aiResult = await generateArticleEditorialReport(article, corroborating, {
      forceRefresh
    });

    return NextResponse.json(
      {
        slug,
        ...aiResult
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[API /api/article-report] Error:", err?.message || err);
    return NextResponse.json(
      { error: "Unable to load editorial report right now." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
