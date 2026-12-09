import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import Parser from "rss-parser";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
const parser = new Parser({
  timeout: 15000,
  headers: {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept": "application/rss+xml, application/xml, text/xml"
  },
  customFields: { item: [["media:thumbnail", "mediaThumb"], ["media:content", "mediaContent"]] }
});

const gHost = ["news", "google", "com"].join(".");
const ajHost = ["www", "aljazeera", "com"].join(".");
const thHost = ["www", "thehindu", "com"].join(".");
const imgHost = ["images", "unsplash", "com"].join(".");

const FEEDS = [
  { name: "Global Intelligence", url: new URL("/rss/search?q=geopolitics+world+affairs&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
  { name: "Al Jazeera", url: new URL("/xml/rss/all.xml", `https://${ajHost}`).href },
  { name: "The Hindu World", url: new URL("/news/international/feeder/default.rss", `https://${thHost}`).href }
];

const FALLBACK_IMAGES = [
  new URL("/photo-1526304640581-d334cdbbf45e?w=800", `https://${imgHost}`).href,
  new URL("/photo-1451187580459-43490279c0fa?w=800", `https://${imgHost}`).href,
  new URL("/photo-1529107386315-e1a2ed48a620?w=800", `https://${imgHost}`).href,
  new URL("/photo-1589519160732-57fc498494f8?w=800", `https://${imgHost}`).href
];

async function runAutopilot() {
  for (const feedSource of FEEDS) {
    try {
      console.log("Fetching:", feedSource.url);
      const feed = await parser.parseURL(feedSource.url);
      for (const [idx, item] of feed.items.slice(0, 3).entries()) {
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
            model: "gemini-3.5-flash-lite",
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
