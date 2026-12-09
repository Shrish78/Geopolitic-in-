import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { runNewsIngestion, getIngestionStatus } from "../../lib/newsIngestion.js";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;

  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerToken = (req.headers.get("x-cron-secret") || "").trim();
  const candidate = bearerToken || headerToken;

  if (!candidate) return false;

  const expectedBuf = Buffer.from(secret, "utf8");
  const candidateBuf = Buffer.from(candidate, "utf8");
  if (expectedBuf.length !== candidateBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

async function handleIngestionRequest(req) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const trigger = req.headers.get("x-vercel-cron")
    ? "vercel-cron"
    : req.headers.get("x-cron-trigger") || "api-fetch-news";

  const summary = await runNewsIngestion({ trigger });
  const status = getIngestionStatus();

  return NextResponse.json(
    {
      ...summary,
      scheduler: {
        active: status.schedulerStarted,
        intervalSeconds: Math.round(status.intervalMs / 1000),
        lastUpdated: status.lastSuccessAt,
        nextScheduledUpdate: status.nextRunAt
      }
    },
    { status: summary.status === "ok" ? 200 : 500 }
  );
}

export async function GET(req) {
  return handleIngestionRequest(req);
}

export async function POST(req) {
  return handleIngestionRequest(req);
}
