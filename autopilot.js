import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import Parser from "rss-parser";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
const parser = new Parser({
  customFields: { item: [["media:thumbnail", "mediaThumb"], ["media:content", "mediaContent"]] }
});

const FEEDS = [
  { name: "BBC World", url: "https://bbci.co.uk" },
  { name: "Al Jazeera", url: "https://aljazeera.com" }
];

async function runAutopilot() {
  for (const feedSource of FEEDS) {
    const feed = await parser.parseURL(feedSource.url);
    for (const item of feed.items.slice(0, 3)) {
      const imageUrl =
        item.mediaThumb?.$.url ||
        item.mediaContent?.$.url ||
        "https://unsplash.com";

      const prompt = `Rewrite this news into a crisp 60-word Inshorts-style geopolitics brief, a punchy headline, 5 short strategic takeaways, and a 1-word category (Diplomacy, Defense, Economy, or Conflict).
      Title: ${item.title}
      Details: ${item.contentSnippet || item.title}
      Return ONLY valid JSON: {"title": "", "summary": "", "takeaways": ["", "", "", "", ""], "category": ""}`;

      try {
        const res = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
          config: { responseMimeType: "application/json" }
        });

        const data = JSON.parse(res.text);
        const { error } = await supabase.from("articles").upsert({
          title: data.title,
          summary: data.summary,
          takeaways: data.takeaways,
          category: data.category,
          image_url: imageUrl,
          source_name: feedSource.name,
          source_url: item.link
        }, { onConflict: "source_url" });

        if (!error) console.log("Published:", data.title);
        else console.error("DB Error:", error.message);
      } catch (e) {
        console.error("Skipped:", item.title, e.message);
      }
    }
  }
}

runAutopilot();
