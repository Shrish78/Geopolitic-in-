import { runNewsIngestion } from "./app/lib/newsIngestion.js";

async function main() {
  const summary = await runNewsIngestion({ trigger: "cli-autopilot" });
  console.log(JSON.stringify(summary, null, 2));
  if (summary.status !== "ok") {
    process.exitCode = 1;
  }
}

main();
