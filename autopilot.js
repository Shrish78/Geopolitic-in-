import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import Parser from "rss-parser";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "Mozilla/5.0 (compatible; GeopoliticBot/1.0)" },
  customFields: { item: [["media:thumbnail", "mediaThumb"], ["media:content", "mediaContent"]] }
});

const FEEDS = [
  { name: "Global Intelligence", url: "https://google.com" },
  { name: "Al Jazeera", url: "https://aljazeera.com" }
];

const FALLBACK_IMAGES = [
  "https://unsplash.com",
  "https://unsplash.com",
  "https://unsplash.com",
  "https://unsplash.com"
];

async function runAutopilot() {
  for (const feedSource of FEEDS) {
    try {
      const feed = await parser.parseURL(feedSource.url);
      console.log("Fetched items:", feedSource.name, feed.items.length);
      for (const [idx, item] of feed.items.slice(0, 4).entries()) {
        const imageUrl =
          item.mediaThumb?.$.url ||
          item.mediaContent?.$.url ||
          FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length];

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
          console.error("Skipped article:", item.title, e.message);
        }
      }
    } catch (feedErr) {
      console.error("Feed skipped:", feedSource.name, feedErr.message);
    }
  }
}

runAutopilot();
