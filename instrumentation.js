export async function register() {
  // Start the server-side 3-minute news ingestion scheduler on Node.js runtime boot.
  // Runs independently of user traffic on any persistent Node.js server.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startNewsScheduler } = await import("./app/lib/newsIngestion.js");
    startNewsScheduler();
  }
}
