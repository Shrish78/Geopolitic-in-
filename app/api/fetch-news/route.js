import { GoogleGenAI } from "@google/genai";
import { getSupabaseClient } from "../../lib/supabase";
import Parser from "rss-parser";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { status: "skipped", reason: "GEMINI_API_KEY is not configured", new_articles_published: 0 },
      { status: 200 }
    );
  }
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const supabase = getSupabaseClient({ serviceRole: true });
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
  const imgHost = ["images", "unsplash", "com"].join(".");

  const FEEDS = [
    { theater: "BRICS", url: new URL("/rss/search?q=BRICS+summit+dedollarization+diplomacy&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
    { theater: "INDIA", url: new URL("/rss/search?q=India+foreign+policy+defense+diplomacy&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
    { theater: "UNITED STATES", url: new URL("/rss/search?q=US+foreign+policy+Pentagon+sanctions+diplomacy&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
    { theater: "CHINA", url: new URL("/rss/search?q=China+Beijing+Taiwan+PLA+foreign+policy&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
    { theater: "RUSSIA", url: new URL("/rss/search?q=Russia+Moscow+Kremlin+Ukraine+geopolitics&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href },
    { theater: "MIDDLE EAST", url: new URL("/rss/search?q=Middle+East+Iran+Israel+Saudi+Red+Sea+geopolitics&hl=en-IN&gl=IN&ceid=IN:en", `https://${gHost}`).href }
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
            : TOPIC_PHOTOS[(idx + published + feedSource.theater.length) % TOPIC_PHOTOS.length];

        const prompt = `You are the Chief Intelligence Editor of GEOPOLITIC.IN.
        Evaluate this news item:
        Title: ${item.title}
        Details: ${item.contentSnippet || item.title}
        
        1. If this is sports, entertainment, or celebrity news (NOT geopolitics, war, BRICS, defense, foreign policy, or economy), set "is_geopolitics": false.
        2. Otherwise set "is_geopolitics": true, rewrite into a crisp 60-word Inshorts-style strategic brief (never mention original newspaper names), a punchy headline, 5 strategic takeaways, a 1-word category (Diplomacy, Defense, Economy, or Conflict), and set "is_exclusive": true for ~25% of high-impact stories.
        Return ONLY valid JSON: {"is_geopolitics": true, "title": "", "summary": "", "takeaways": ["", "", "", "", ""], "category": "", "is_exclusive": false}`;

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
          theater: feedSource.theater,
          is_exclusive: Boolean(data.is_exclusive),
          image_url: imageUrl,
          source_name: "GEOPOLITIC.IN DESK",
          source_url: item.link
        });

        if (!error) published++;
      }
    } catch (e) {
      console.error("Feed error:", feedSource.theater, e.message);
    }
  }

  return NextResponse.json({ status: "ok", new_articles_published: published });
}
