import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import Parser from "rss-parser";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  );
  const parser = new Parser({
    timeout: 10000,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; GeopoliticBot/1.0)" },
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
    new URL("/photo-1529107386315-e1a2ed48a620?w=800", `https://${imgHost}`).href
  ];

  let published = 0;

  for (const feedSource of FEEDS) {
    try {
      const feed = await parser.parseURL(feedSource.url);
      for (const [idx, item] of feed.items.slice(0, 2).entries()) {
        const { data: existing } = await supabase
          .from("articles")
          .select("id")
          .eq("source_url", item.link)
          .maybeSingle();

        if (existing) continue;

        const imageUrl =
          item.mediaThumb?.$.url ||
          item.mediaContent?.$.url ||
          FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length];

        const prompt = `Rewrite this breaking news into a crisp 60-word Inshorts-style geopolitics brief, a punchy headline, 5 short strategic takeaways, and a 1-word category (Diplomacy, Defense, Economy, or Conflict).
        Title: ${item.title}
        Details: ${item.contentSnippet || item.title}
        Return ONLY valid JSON: {"title": "", "summary": "", "takeaways": ["", "", "", "", ""], "category": ""}`;

        const res = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: prompt,
          config: { responseMimeType: "application/json" }
        });

        const data = JSON.parse(res.text);
        const { error } = await supabase.from("articles").insert({
          title: data.title,
          summary: data.summary,
          takeaways: data.takeaways,
          category: data.category,
          image_url: imageUrl,
          source_name: feedSource.name,
          source_url: item.link
        });

        if (!error) published++;
      }
    } catch (e) {
      console.error("Feed error:", feedSource.name, e.message);
    }
  }

  return NextResponse.json({ status: "ok", new_articles_published: published });
}
