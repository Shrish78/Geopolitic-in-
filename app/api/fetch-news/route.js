import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { runNewsIngestion, getIngestionStatus } from "../../lib/newsIngestion.js";
import { getSupabaseClient, cleanupDuplicateArticlesInDb } from "../../lib/supabase.js";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function verifyCronAuth(req) {
  const secret = typeof process.env.CRON_SECRET === "string" ? process.env.CRON_SECRET.trim() : "";

  // On Vercel production/preview deployments, always fail closed if CRON_SECRET is missing
  if (!secret) {
    if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
      return {
        ok: false,
        status: 503,
        error: "CRON_SECRET is not configured on the server."
      };
    }
    return { ok: true };
  }

  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerToken = (req.headers.get("x-cron-secret") || "").trim();
  const candidate = bearerToken || headerToken;

  if (!candidate) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const expectedBuf = Buffer.from(secret, "utf8");
  const candidateBuf = Buffer.from(candidate, "utf8");
  if (expectedBuf.length !== candidateBuf.length) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (!crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  return { ok: true };
}

async function handleIngestionRequest(req) {
  const auth = verifyCronAuth(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { searchParams } = new URL(req.url);
  const force = searchParams.get("force") === "1";
  const wantDedup = searchParams.get("dedup") === "1";
  const dryRun = searchParams.get("dryRun") === "1";

  if (wantDedup) {
    const supabase = getSupabaseClient({ serviceRole: true });
    const cleanup = await cleanupDuplicateArticlesInDb(supabase, { dryRun, limit: 1000 });
    return NextResponse.json(
      {
        status: cleanup.error ? "error" : "ok",
        action: dryRun ? "dedup-dry-run" : "dedup-cleanup",
        ...cleanup
      },
      {
        status: cleanup.error ? 500 : 200,
        headers: { "Cache-Control": "no-store" }
      }
    );
  }

  const trigger =
    (req.headers.get("x-cron-trigger") || "").trim() ||
    (req.headers.get("x-vercel-cron") ? "vercel-cron" : "api-fetch-news");

  const summary = await runNewsIngestion({
    trigger,
    skipIfRunning: !force,
    force
  });
  const status = getIngestionStatus();

  return NextResponse.json(
    {
      ...summary,
      scheduler: {
        provider: process.env.VERCEL === "1" ? "cloudflare-workers-cron" : "node-scheduler",
        active: process.env.VERCEL === "1" ? true : status.schedulerStarted,
        intervalSeconds: Math.round(status.intervalMs / 1000),
        lastUpdated: status.lastSuccessAt,
        nextScheduledUpdate: status.nextRunAt
      }
    },
    {
      status: summary.status === "ok" ? 200 : 500,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

export async function GET(req) {
  return handleIngestionRequest(req);
}

export async function POST(req) {
  return handleIngestionRequest(req);
}
