export async function register() {
  // Start the server-side 5-minute news ingestion scheduler on persistent Node.js runtimes.
  // On Vercel serverless deployments, Cloudflare Workers Cron Triggers invoke /api/fetch-news every 5 minutes.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.VERCEL !== "1") {
    const { startNewsScheduler } = await import("./app/lib/newsIngestion.js");
    startNewsScheduler();
  }
}
