/**
 * Geopolitic.in — Cloudflare Workers 5-Minute Cron Trigger
 *
 * Executes every 5 minutes (`*\/5 * * * *`) and securely triggers the Vercel
 * production ingestion endpoint (`/api/fetch-news`) using Bearer CRON_SECRET.
 *
 * Required Cloudflare Worker configuration:
 * - Variable: TARGET_URL  (e.g. https://geopolitic.in/api/fetch-news)
 * - Secret:   CRON_SECRET (must match CRON_SECRET in Vercel Environment Variables)
 */

const REQUEST_TIMEOUT_MS = 50_000;
const MAX_ATTEMPTS = 2;

function validateTargetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new Error("Missing TARGET_URL variable in Cloudflare Worker configuration.");
  }
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "https:") {
    throw new Error("TARGET_URL must use https:// in production.");
  }
  return parsed.toString();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function triggerNewsUpdate(env, scheduledTimeIso) {
  const targetUrl = validateTargetUrl(env.TARGET_URL);
  const cronSecret = typeof env.CRON_SECRET === "string" ? env.CRON_SECRET.trim() : "";

  if (!cronSecret) {
    throw new Error("Missing CRON_SECRET secret in Cloudflare Worker configuration.");
  }

  let lastError = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(targetUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cronSecret}`,
          "x-cron-trigger": "cloudflare-cron",
          "x-cron-scheduled-time": scheduledTimeIso,
          "Content-Type": "application/json",
          "User-Agent": "GeopoliticIn-Cloudflare-Cron/1.0"
        },
        signal: controller.signal
      });

      clearTimeout(timer);

      const bodyText = await response.text();
      let payload = null;
      try {
        payload = JSON.parse(bodyText);
      } catch {
        payload = { raw: bodyText.slice(0, 300) };
      }

      // 200 OK (including clean overlap skips) — done
      if (response.ok) {
        console.log(
          JSON.stringify({
            event: "geopolitic_cron_ok",
            attempt,
            scheduledTime: scheduledTimeIso,
            status: response.status,
            skipped: Boolean(payload?.skipped),
            reason: payload?.reason || null,
            newArticlesInserted: payload?.newArticlesInserted ?? 0,
            duplicatesSkipped: payload?.duplicatesSkipped ?? 0,
            sourcesSucceeded: payload?.sourcesSucceeded ?? null,
            sourcesTotal: payload?.sourcesTotal ?? null
          })
        );
        return { ok: true, status: response.status, payload };
      }

      // Do not retry authentication or client configuration errors
      if (response.status === 401 || response.status === 403 || response.status === 400) {
        console.error(
          JSON.stringify({
            event: "geopolitic_cron_auth_or_client_error",
            attempt,
            scheduledTime: scheduledTimeIso,
            status: response.status,
            error: payload?.error || "Request rejected"
          })
        );
        return { ok: false, status: response.status, payload };
      }

      lastError = new Error(
        `Upstream returned HTTP ${response.status}: ${payload?.error || bodyText.slice(0, 200)}`
      );
    } catch (err) {
      clearTimeout(timer);
      lastError =
        err?.name === "AbortError"
          ? new Error(`Request timed out after ${REQUEST_TIMEOUT_MS}ms`)
          : err;
    }

    if (attempt < MAX_ATTEMPTS) {
      console.warn(
        `[geopolitic-news-cron] Attempt ${attempt} failed (${lastError?.message}); retrying in 3s...`
      );
      await sleep(3000);
    }
  }

  console.error(
    JSON.stringify({
      event: "geopolitic_cron_failed",
      scheduledTime: scheduledTimeIso,
      error: lastError?.message || "Unknown cron trigger error"
    })
  );
  return { ok: false, error: lastError?.message || "Unknown cron trigger error" };
}

export default {
  /**
   * Cloudflare Workers Cron Trigger entrypoint (`*\/5 * * * *`)
   */
  async scheduled(event, env, ctx) {
    const scheduledTimeIso = new Date(event.scheduledTime || Date.now()).toISOString();
    ctx.waitUntil(triggerNewsUpdate(env, scheduledTimeIso));
  },

  /**
   * Minimal read-only health check endpoint (never exposes secrets or triggers unauthenticated runs)
   */
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return new Response(
        JSON.stringify({
          service: "geopolitic-news-cron",
          schedule: "*/5 * * * *",
          configured: Boolean(env.TARGET_URL && env.CRON_SECRET)
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store"
          }
        }
      );
    }

    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" }
    });
  }
};
