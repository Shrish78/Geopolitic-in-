import { GoogleGenAI, Type } from "@google/genai";
import {
  INTEL_CATEGORIES,
  mapArticleToIntelCategories,
  getRelatedCountriesForArticles
} from "./countries.js";

const BRIEFING_CACHE_TTL_MS = 15 * 60 * 1000; // 15-minute cache to avoid redundant Gemini calls
const GEMINI_TIMEOUT_MS = 12000;
const FAST_MODEL = "gemini-3.1-flash-lite";

function getCacheStore() {
  if (!globalThis.__geopoliticBriefingCache) {
    globalThis.__geopoliticBriefingCache = {
      briefings: new Map(),
      inFlight: new Map()
    };
  }
  return globalThis.__geopoliticBriefingCache;
}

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

function withTimeout(promise, ms, label) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

const COUNTRY_BRIEFING_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    executiveBriefing: {
      type: Type.STRING,
      description:
        "2-3 concise sentences synthesizing the current geopolitical situation for this country strictly from the supplied live dispatches."
    },
    whyThisMatters: {
      type: Type.STRING,
      description:
        "2-3 analytical sentences explaining broader regional or global geopolitical implications."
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
      }
    },
    watchpoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    deepAnalysis: {
      type: Type.STRING,
      description:
        "Optional extended strategic analysis (only populated in deep mode) covering bilateral alignments, security dynamics, and economic resilience."
    }
  },
  required: ["executiveBriefing", "whyThisMatters", "keyDevelopments", "watchpoints"]
};

function mapFriendlyGeminiError(err) {
  const msg = String(err?.message || err || "");
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)) {
    return "Live AI synthesis requires a valid GEMINI_API_KEY in Settings > Secrets. Instant verified overview and live dispatches remain active.";
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(msg)) {
    return "AI synthesis is temporarily rate-limited. Instant verified overview and live country dispatches remain active.";
  }
  if (/timed out/i.test(msg)) {
    return "AI synthesis timed out on upstream model. Instant verified overview and live dispatches remain available below.";
  }
  return "Live AI synthesis temporarily unavailable. Instant verified overview and live multi-source dispatches remain active below.";
}

/**
 * Computes an instant (<5ms), strictly factual baseline intelligence overview
 * directly from live verified dispatches and country reference metadata so the UI
 * renders rich intelligence immediately while AI streaming runs in parallel.
 */
export function buildInstantCountryOverview(profile, summary) {
  const articles = summary?.articles || [];
  const publishers = summary?.publishers || [];
  const categoryCounts = summary?.categoryCounts || {};
  const relatedCountries = summary?.relatedCountries || [];

  const topCategories = INTEL_CATEGORIES.map((cat) => ({
    cat,
    count: categoryCounts[cat] || 0
  }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const catSummary =
    topCategories.length > 0
      ? topCategories.map((c) => `${c.cat} (${c.count})`).join(", ")
      : "General Geopolitics";

  const leadTitles = articles.slice(0, 2).map((a) => `"${a.title}"`);
  const executiveBriefing =
    articles.length > 0
      ? `Live wire tracking shows ${articles.length} verified dispatches across ${publishers.length} publishers involving ${profile.name}, concentrated in ${catSummary}. Latest reporting includes ${leadTitles.join(" and ")}.`
      : `No live wire dispatches currently mention ${profile.name}. ${profile.overview}`;

  const relatedNames = relatedCountries.slice(0, 4).map((r) => r.name);
  const whyThisMatters = `${profile.overview}${
    relatedNames.length > 0
      ? ` Active co-reported diplomatic and strategic corridors currently link ${profile.name} with ${relatedNames.join(", ")}.`
      : ""
  }`;

  const keyDevelopments = (summary?.importantDevelopments || articles.slice(0, 4)).map(
    (item) => ({
      headline: item.title,
      category: item.intelCategories?.[0] || item.category || "Politics",
      impact: item.summary || `${item.source_name || "International Wire"} verified report.`
    })
  );

  const watchpoints = [
    topCategories[0]
      ? `Track unfolding ${topCategories[0].cat.toLowerCase()} announcements from ${profile.capital !== "—" ? profile.capital : profile.name}.`
      : `Monitor official diplomatic and policy statements from ${profile.name}.`,
    relatedNames.length > 0
      ? `Follow bilateral developments involving ${relatedNames.slice(0, 3).join(", ")}.`
      : `Monitor regional shifts across the ${profile.region} theater.`,
    profile.blocs?.length > 0
      ? `Watch multilateral coordination within ${profile.blocs.slice(0, 3).join(", ")}.`
      : `Watch follow-on dispatches in the 5-minute automated wire.`
  ];

  return {
    mode: "instant-baseline",
    articleCountUsed: articles.length,
    generatedAt: new Date().toISOString(),
    briefing: {
      executiveBriefing,
      whyThisMatters,
      keyDevelopments,
      watchpoints
    }
  };
}

function buildCompactDispatchInput(articles, maxItems = 8) {
  return articles.slice(0, maxItems).map((a, idx) => ({
    i: idx + 1,
    t: String(a.title || "").slice(0, 140),
    c: a.category || "Geopolitics",
    s: String(a.summary || "").slice(0, 160)
  }));
}

function getCacheKey(profile, articles, depth = "essential") {
  const sig = articles
    .slice(0, 3)
    .map((a) => a.id || a.canonical_url || a.title)
    .join("|");
  return `${profile.name}::${depth}::${sig}`;
}

export function getCachedCountryBriefing(profile, articles, depth = "essential") {
  if (!profile || !Array.isArray(articles) || articles.length === 0) return null;
  const { briefings } = getCacheStore();
  const key = getCacheKey(profile, articles, depth);
  const cached = briefings.get(key);
  if (cached && Date.now() - cached.cachedAt < BRIEFING_CACHE_TTL_MS) {
    return cached.result;
  }
  return null;
}

/**
 * Fast, deduplicated, cached Gemini Country Intelligence briefing (`gemini-3.1-flash-lite`).
 * Supports `depth: "essential"` (default, ultra-fast) and `depth: "deep"` (optional extended dossier).
 */
export async function generateCountryAiBriefing(
  profile,
  articles,
  { forceRefresh = false, depth = "essential" } = {}
) {
  if (!profile) {
    return { status: "unavailable", briefing: null, error: "Country not recognized." };
  }

  if (!Array.isArray(articles) || articles.length === 0) {
    return {
      status: "no_articles",
      briefing: null,
      error: `No live wire dispatches currently mention ${profile.name}. Intelligence updates automatically when verified coverage arrives.`
    };
  }

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: "unavailable",
      briefing: null,
      error:
        "Live AI synthesis requires a valid GEMINI_API_KEY in Settings > Secrets. Instant verified overview and live dispatches remain active."
    };
  }

  const cacheKey = getCacheKey(profile, articles, depth);
  const { briefings, inFlight } = getCacheStore();

  if (!forceRefresh && briefings.has(cacheKey)) {
    const cached = briefings.get(cacheKey);
    if (Date.now() - cached.cachedAt < BRIEFING_CACHE_TTL_MS) {
      return { ...cached.result, fromCache: true };
    }
  }

  if (!forceRefresh && inFlight.has(cacheKey)) {
    return inFlight.get(cacheKey);
  }

  const maxItems = depth === "deep" ? 12 : 8;
  const dispatchInput = buildCompactDispatchInput(articles, maxItems);

  const prompt =
    depth === "deep"
      ? `Write a deep, source-grounded geopolitical intelligence assessment for ${profile.name} (${profile.region}).
Rules: Use ONLY facts in the dispatches below. Never invent stats, quotes, or dates.
Include concise executiveBriefing (2-3 sentences), whyThisMatters (2-3 sentences), 3-4 keyDevelopments, 3 watchpoints, and deepAnalysis (4-5 sentences analyzing bilateral alignments, strategic risks, and regional spillover).
Dispatches: ${JSON.stringify(dispatchInput)}`
      : `Write a fast, crisp geopolitical briefing for ${profile.name} (${profile.region}).
Rules: Use ONLY facts in the dispatches below. Never invent stats, quotes, or dates.
Keep executiveBriefing to 2 sentences, whyThisMatters to 2 sentences, 2-3 keyDevelopments, and 2-3 watchpoints.
Dispatches: ${JSON.stringify(dispatchInput)}`;

  const taskPromise = (async () => {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: FAST_MODEL,
          contents: prompt,
          config: {
            systemInstruction:
              "Senior geopolitical intelligence analyst. Be concise, crisp, objective, and strictly grounded in provided dispatches. Zero fabrication.",
            responseMimeType: "application/json",
            responseSchema: COUNTRY_BRIEFING_SCHEMA
          }
        }),
        GEMINI_TIMEOUT_MS,
        `CountryBriefing(${profile.name})`
      );

      const parsed = JSON.parse((response.text || "{}").trim());

      const result = {
        status: "ready",
        depth,
        model: FAST_MODEL,
        generatedAt: new Date().toISOString(),
        articleCountUsed: dispatchInput.length,
        briefing: {
          executiveBriefing: String(parsed.executiveBriefing || "").trim(),
          whyThisMatters: String(parsed.whyThisMatters || "").trim(),
          deepAnalysis: parsed.deepAnalysis ? String(parsed.deepAnalysis).trim() : null,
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

      briefings.set(cacheKey, { cachedAt: Date.now(), result });
      return result;
    } catch (err) {
      console.warn(`[CountryIntelligence] Gemini error for ${profile.name}:`, err?.message || err);
      return {
        status: "unavailable",
        briefing: null,
        error: mapFriendlyGeminiError(err)
      };
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, taskPromise);
  return taskPromise;
}

/**
 * Progressive streaming generator for fast perceived latency (~400ms first token).
 * Emits raw plain-text sections cleanly and caches the parsed structured result.
 */
export async function streamCountryBriefingNarrative(
  profile,
  articles,
  { depth = "essential", onDelta } = {}
) {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: "unavailable",
      error:
        "Live AI synthesis requires a valid GEMINI_API_KEY in Settings > Secrets. Instant verified overview and live dispatches remain active."
    };
  }

  const cached = getCachedCountryBriefing(profile, articles, depth);
  if (cached) {
    return { status: "cached", result: cached };
  }

  const dispatchInput = buildCompactDispatchInput(articles, depth === "deep" ? 12 : 8);
  const prompt = `Produce a sharp, factual geopolitical intelligence briefing for ${profile.name} (${profile.region}) using ONLY these verified dispatches. Never invent statistics, quotes, or dates.

Format using exact uppercase section markers on their own lines:
EXECUTIVE_BRIEF:
(2-3 concise sentences)
WHY_IT_MATTERS:
(2-3 analytical sentences on regional/global impact)${
    depth === "deep"
      ? `\nDEEP_ASSESSMENT:\n(4-5 sentences on bilateral alignments, security dynamics, and economic risks)`
      : ""
  }
WATCHPOINTS:
- (watchpoint 1)
- (watchpoint 2)
- (watchpoint 3)

Dispatches: ${JSON.stringify(dispatchInput)}`;

  try {
    const stream = await withTimeout(
      ai.models.generateContentStream({
        model: FAST_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            "Senior geopolitical intelligence analyst. Strictly source-grounded, crisp, zero fabrication."
        }
      }),
      GEMINI_TIMEOUT_MS,
      `CountryStream(${profile.name})`
    );

    let fullText = "";
    for await (const chunk of stream) {
      const piece = chunk?.text || "";
      if (piece) {
        fullText += piece;
        if (typeof onDelta === "function") {
          onDelta(piece, fullText);
        }
      }
    }

    const extractSection = (label, nextLabels) => {
      const escapedNext = nextLabels.join("|");
      const re = new RegExp(
        `${label}:\\s*([\\s\\S]*?)(?=(?:${escapedNext}):|$)`,
        "i"
      );
      const m = fullText.match(re);
      return m ? m[1].trim() : "";
    };

    const exec = extractSection("EXECUTIVE_BRIEF", ["WHY_IT_MATTERS", "DEEP_ASSESSMENT", "WATCHPOINTS"]);
    const why = extractSection("WHY_IT_MATTERS", ["DEEP_ASSESSMENT", "WATCHPOINTS"]);
    const deep = extractSection("DEEP_ASSESSMENT", ["WATCHPOINTS"]);
    const watchRaw = extractSection("WATCHPOINTS", ["END_SECTION"]);
    const watchpoints = watchRaw
      .split(/\n+/)
      .map((line) => line.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter((line) => line.length > 8)
      .slice(0, 3);

    const result = {
      status: "ready",
      depth,
      model: FAST_MODEL,
      generatedAt: new Date().toISOString(),
      articleCountUsed: dispatchInput.length,
      briefing: {
        executiveBriefing: exec || fullText.trim().slice(0, 420),
        whyThisMatters: why || profile.overview,
        deepAnalysis: deep || null,
        keyDevelopments: articles.slice(0, 4).map((a) => ({
          headline: a.title,
          category: mapArticleToIntelCategories(a)[0] || "Politics",
          impact: a.summary || ""
        })),
        watchpoints
      },
      error: null
    };

    const { briefings } = getCacheStore();
    briefings.set(getCacheKey(profile, articles, depth), {
      cachedAt: Date.now(),
      result
    });

    return { status: "ready", result };
  } catch (err) {
    console.warn(`[CountryIntelligence] Stream error for ${profile.name}:`, err?.message || err);
    return {
      status: "unavailable",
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
