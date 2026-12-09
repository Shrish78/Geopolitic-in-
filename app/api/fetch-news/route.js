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
    customFields: {
      item: [
        ["media:thumbnail", "mediaThumb"],
        ["media:content", "mediaContent"],
        ["enclosure", "enclosure"]
      ]
    }
  });

  const gHost = ["news", "google", "com"].join(".");
  const ajHost = ["www", "aljazeera", "com"].join(".");
  const thHost = ["www", "thehindu", "com"].join(".");
  const dwHost = ["rss", "dw", "com"].join(".");
  const imgHost = ["images", "unsplash", "com"].join(".");

  const FEEDS = [
    { desk: "BRICS & MULTIPOLAR DESK", url: new URL("/rss/search?q=BRICS+summit+dedollarization+diplomacy&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
    { desk: "GLOBAL STRATEGIC DESK", url: new URL("/rss/search?q=geopolitics+defense+sanctions+foreign+policy&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
    { desk: "INDO-PACIFIC DESK", url: new URL("/news/international/feeder/default.rss", `https://${thHost}`).href },
    { desk: "WEST ASIA & EURASIA DESK", url: new URL("/xml/rss/all.xml", `https://${ajHost}`).href },
    { desk: "EUROPEAN SECURITY DESK", url: new URL("/rdf/rss-en-world", `https://${dwHost}`).href }
  ];

  const TOPIC_PHOTOS = [
    new URL("/photo-1526304640581-d334cdbbf45e?w=900&q=80", `https://${imgHost}`).href,
    new URL("/photo-1451187580459-43490279c0fa?w=900&q=80", `https://${imgHost}`).href,
    new URL("/photo-1529107386315-e1a2ed48a620?w=900&q=80", `https://${imgHost}`).href,
    new URL("/photo-1589519160732-57fc498494f8?w=900&q=80", `https://${imgHost}`).href,
    new URL("/photo-1541872703-74c5e44368f9?w=900&q=80", `https://${imgHost}`).href,
    new URL("/photo-1508615039623-a25605d2b022?w=900&q=80", `https://${imgHost}`).href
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

        const extractedImg =
          item.mediaThumb?.$.url ||
          item.mediaContent?.$.url ||
          item.enclosure?.url ||
          (item.content && item.content.match(/<img[^>]+src="([^">]+)"/)?.[1]);

        const imageUrl =
          extractedImg && extractedImg.startsWith("http")
            ? extractedImg
            : TOPIC_PHOTOS[(idx + published) % TOPIC_PHOTOS.length];

        const prompt = `You are the Chief Intelligence Editor of GEOPOLITIC.IN.
        Evaluate this news item:
        Title: ${item.title}
        Details: ${item.contentSnippet || item.title}
        
        1. If this is sports, entertainment, lifestyle, or celebrity news (NOT geopolitics, war, BRICS, defense, foreign policy, sanctions, or global economy), set "is_geopolitics": false.
        2. Otherwise set "is_geopolitics": true, rewrite into a crisp 60-word Inshorts-style strategic brief (do NOT mention the original newspaper name), a punchy headline, 5 strategic takeaways, a 1-word category (Diplomacy, Defense, Economy, or Conflict), the primary theater (BRICS, UNITED STATES, CHINA, RUSSIA, INDIA, MIDDLE EAST, or GLOBAL), and set "is_exclusive": true for high-impact military/intelligence stories (about 25% of stories).
        Return ONLY valid JSON: {"is_geopolitics": true, "title": "", "summary": "", "takeaways": ["", "", "", "", ""], "category": "", "theater": "", "is_exclusive": false}`;

        const res = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: prompt,
          config: { responseMimeType: "application/json" }
        });

        const data = JSON.parse(res.text);
        if (!data.is_geopolitics) continue;

        const { error } = await supabase.from("articles").insert({
          title: data.title,
          summary: data.summary,
          takeaways: data.takeaways,
          category: data.category,
          theater: (data.theater || "GLOBAL").toUpperCase(),
          is_exclusive: Boolean(data.is_exclusive),
          image_url: imageUrl,
          source_name: feedSource.desk,
          source_url: item.link
        });

        if (!error) published++;
      }
    } catch (e) {
      console.error("Feed error:", feedSource.desk, e.message);
    }
  }

  return NextResponse.json({ status: "ok", new_articles_published: published });
}
