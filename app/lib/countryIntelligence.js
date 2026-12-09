import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import {
  getCountryProfile,
  INTEL_CATEGORIES,
  mapArticleToIntelCategories,
  getRelatedCountriesForArticles
} from "./countries.js";

const BRIEFING_CACHE_TTL_MS = 5 * 60 * 1000;
const briefingCache = new Map();

let cachedAiClient = null;
let cachedApiKey = null;

function getSanitizedGeminiKey() {
  const raw = process.env.GEMINI_API_KEY;
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  if (
    !trimmed ||
    trimmed.length < 20 ||
    /^(your_|my_|placeholder|changeme|example|test|xxx|api_key)/i.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function getGeminiClient() {
  const apiKey = getSanitizedGeminiKey();
  if (!apiKey) return null;

  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
  }
  return cachedAiClient;
}

const COUNTRY_BRIEFING_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    executiveBriefing: {
      type: Type.STRING,
      description:
        "2-3 concise sentences synthesizing the current geopolitical situation for this country strictly from the supplied live news dispatches."
    },
    whyThisMatters: {
      type: Type.STRING,
      description:
        "2-3 analytical sentences explaining the broader regional or global geopolitical implications of these verified developments."
    },
    keyDevelopments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          category: { type: Type.STRING },
          impact: { type: Type.STRING }
        },
        required: ["headline", "category", "impact"]
      },
      description: "2 to 4 concise key developments strictly derived from the provided dispatches."
    },
    watchpoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2 to 3 concrete geopolitical factors to monitor next based on the dispatches."
    }
  },
  required: ["executiveBriefing", "whyThisMatters", "keyDevelopments", "watchpoints"]
};

function mapFriendlyGeminiError(err) {
  const msg = String(err?.message || err || "");
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)) {
    return "AI briefing unavailable: configure a valid GEMINI_API_KEY in Settings > Secrets to enable live Gemini intelligence synthesis.";
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(msg)) {
    return "AI briefing temporarily rate-limited by the model provider. Live country dispatches remain active below.";
  }
  return "AI briefing could not be generated right now. Live multi-source country dispatches remain active below.";
}

/**
 * Generates a grounded Gemini Country Intelligence briefing from real live articles.
 * Never fabricates articles, events, or statistics when articles or API access are absent.
 */
export async function generateCountryAiBriefing(profile, articles, { forceRefresh = false } = {}) {
  if (!profile) {
    return { status: "unavailable", briefing: null, error: "Country not recognized." };
  }

  if (!Array.isArray(articles) || articles.length === 0) {
    return {
      status: "no_articles",
      briefing: null,
      error: `No live wire dispatches currently mention ${profile.name}. An AI briefing will generate automatically as soon as verified coverage arrives.`
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: "unavailable",
      briefing: null,
      error:
        "Live AI briefing requires a configured GEMINI_API_KEY in Settings > Secrets. Verified multi-source news and regional intelligence remain fully active."
    };
  }

  const topDispatches = articles.slice(0, 12);
  const signature = topDispatches
    .slice(0, 4)
    .map((a) => a.id || a.canonical_url || a.title)
    .join("|");
  const cacheKey = `${profile.name}::${signature}`;

  if (!forceRefresh && briefingCache.has(cacheKey)) {
    const cached = briefingCache.get(cacheKey);
    if (Date.now() - cached.cachedAt < BRIEFING_CACHE_TTL_MS) {
      return cached.result;
    }
  }

  const dispatchInput = topDispatches.map((a, idx) => ({
    index: idx + 1,
    title: a.title,
    publisher: a.source_name || "International Wire",
    published_at: a.published_at || a.created_at || "",
    category: a.category || "Geopolitics",
    summary: a.summary || ""
  }));

  const prompt = `Produce a factual geopolitical Country Intelligence briefing for ${profile.name} (${profile.officialName}, Region: ${profile.region}).

STRICT GROUNDING RULES:
1. Base EVERY statement strictly on the verified live dispatches listed below.
2. NEVER invent events, numbers, percentages, troop counts, economic statistics, quotes, or dates that are not explicitly present in the provided dispatches.
3. Maintain an objective, analyst-grade intelligence tone suited for researchers and policy professionals.
4. Keep "executiveBriefing" to 2-3 clear sentences.
5. Keep "whyThisMatters" to 2-3 sentences explaining the strategic, diplomatic, security, or economic significance for ${profile.name} and its region.
6. In "keyDevelopments", include 2-4 concise items referencing actual headlines/topics from the dispatches, assigning each category from: Politics, Defence, Economy, Diplomacy, Security.
7. In "watchpoints", list 2-3 short, concrete developments to monitor next directly suggested by the dispatches.

Verified Live Dispatches for ${profile.name}:
${JSON.stringify(dispatchInput)}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction:
          "You are a senior geopolitical intelligence analyst writing concise, strictly source-grounded country briefings. Never fabricate news, events, or numerical statistics.",
        responseMimeType: "application/json",
        responseSchema: COUNTRY_BRIEFING_SCHEMA,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW
        }
      }
    });

    const rawText = (response.text || "").trim();
    const parsed = JSON.parse(rawText);

    const result = {
      status: "ready",
      model: "gemini-4-hydrogen",
      generatedAt: new Date().toISOString(),
      articleCountUsed: topDispatches.length,
      briefing: {
        executiveBriefing: String(parsed.executiveBriefing || "").trim(),
        whyThisMatters: String(parsed.whyThisMatters || "").trim(),
        keyDevelopments: Array.isArray(parsed.keyDevelopments)
          ? parsed.keyDevelopments.slice(0, 4).map((item) => ({
              headline: String(item?.headline || "").trim(),
              category: INTEL_CATEGORIES.includes(item?.category) ? item.category : "Politics",
              impact: String(item?.impact || "").trim()
            }))
          : [],
        watchpoints: Array.isArray(parsed.watchpoints)
          ? parsed.watchpoints.slice(0, 3).map((w) => String(w || "").trim()).filter(Boolean)
          : []
      },
      error: null
    };

    briefingCache.set(cacheKey, { cachedAt: Date.now(), result });
    return result;
  } catch (err) {
    console.warn(`[CountryIntelligence] Gemini briefing error for ${profile.name}:`, err?.message || err);
    return {
      status: "unavailable",
      briefing: null,
      error: mapFriendlyGeminiError(err)
    };
  }
}

/**
 * Assembles the complete Country Intelligence dataset strictly from real
 * country-filtered articles and verified reference metadata.
 */
export function summarizeCountryArticles(profile, rawArticles) {
  const sorted = [...(rawArticles || [])].sort(
    (a, b) =>
      new Date(b.published_at || b.created_at || 0).getTime() -
      new Date(a.published_at || a.created_at || 0).getTime()
  );

  const annotatedArticles = sorted.map((article) => ({
    ...article,
    intelCategories: mapArticleToIntelCategories(article)
  }));

  const categoryCounts = { All: annotatedArticles.length };
  for (const cat of INTEL_CATEGORIES) {
    categoryCounts[cat] = 0;
  }

  const publisherMap = new Map();
  for (const article of annotatedArticles) {
    for (const cat of article.intelCategories) {
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }
    const pub = (article.source_name || "International Wire").trim();
    publisherMap.set(pub, (publisherMap.get(pub) || 0) + 1);
  }

  const publishers = Array.from(publisherMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));

  const priorityRank = { critical: 0, high: 1, medium: 2, standard: 3 };
  const importantDevelopments = [...annotatedArticles]
    .sort((a, b) => {
      const pa = priorityRank[a.priority] ?? 3;
      const pb = priorityRank[b.priority] ?? 3;
      if (pa !== pb) return pa - pb;
      return (
        new Date(b.published_at || b.created_at || 0).getTime() -
        new Date(a.published_at || a.created_at || 0).getTime()
      );
    })
    .slice(0, 5);

  const relatedCountries = getRelatedCountriesForArticles(
    annotatedArticles,
    profile.name,
    8
  );

  return {
    articles: annotatedArticles,
    categoryCounts,
    publishers,
    importantDevelopments,
    relatedCountries
  };
}
