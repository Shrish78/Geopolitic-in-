import { GoogleGenAI, Type } from "@google/genai";
import { getArticleCountries, getCountryProfile } from "./countries.js";
import {
  generateArticleSlug,
  extractOrganizationsFromArticle,
  getSafeExternalUrl,
  isDuplicateHeadlineText
} from "./articles.js";

const REPORT_CACHE_TTL_MS = 30 * 60 * 1000;
const REPORT_TIMEOUT_MS = 12000;
const FAST_REPORT_MODEL = "gemini-3.1-flash-lite";
const reportCache = globalThis.__geopoliticArticleReportCache || new Map();
const reportInFlight = globalThis.__geopoliticArticleReportInFlight || new Map();
globalThis.__geopoliticArticleReportCache = reportCache;
globalThis.__geopoliticArticleReportInFlight = reportInFlight;

function withTimeout(promise, ms, label) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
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

const ARTICLE_REPORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    subheadline: {
      type: Type.STRING,
      description: "1 crisp editorial deck/subheadline in original wording summarizing the core development."
    },
    introduction: {
      type: Type.STRING,
      description: "2-3 clear sentences introducing the reported event strictly from verified facts."
    },
    whatHappened: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-3 concise paragraphs in original wording detailing only verified facts from the provided source reports."
    },
    backgroundContext: {
      type: Type.STRING,
      description: "2-3 analytical sentences providing verified historical and regional geopolitical background relevant to the countries and issues involved."
    },
    timeline: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stage: { type: Type.STRING },
          detail: { type: Type.STRING }
        },
        required: ["stage", "detail"]
      },
      description: "2-4 factual development milestones grounded strictly in the provided dispatches and well-established context."
    },
    geopoliticalSignificance: {
      type: Type.STRING,
      description: "2-3 analytical sentences explaining why this development matters strategically."
    },
    impactIndiaAndWorld: {
      type: Type.OBJECT,
      properties: {
        indiaImpact: { type: Type.STRING },
        globalImpact: { type: Type.STRING }
      },
      required: ["indiaImpact", "globalImpact"]
    },
    futureImplications: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-3 concise forward-looking geopolitical factors to watch."
    },
    keyTakeaways: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "3-5 crisp factual key facts and takeaways."
    },
    organizationsInvolved: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Verified international organizations, alliances, or state bodies relevant to the reported facts."
    }
  },
  required: [
    "subheadline",
    "introduction",
    "whatHappened",
    "backgroundContext",
    "timeline",
    "geopoliticalSignificance",
    "impactIndiaAndWorld",
    "futureImplications",
    "keyTakeaways",
    "organizationsInvolved"
  ]
};

/**
 * Builds the transparent list of underlying source references for an article
 * and any corroborating wire items in our database.
 */
export function buildArticleSources(article, corroboratingArticles = []) {
  const seen = new Set();
  const sources = [];

  const addSource = (item, role) => {
    const url = getSafeExternalUrl(item?.source_url || item?.canonical_url);
    const key = url || `${item?.source_name}:${item?.title}`;
    if (!key || seen.has(key)) return;
    seen.add(key);

    sources.push({
      publisher: item?.source_name || "International Wire",
      title: item?.title || "",
      url,
      publishedAt: item?.published_at || item?.created_at || null,
      role
    });
  };

  addSource(article, "Primary Source Report");
  for (const corr of corroboratingArticles || []) {
    addSource(corr, "Corroborating Coverage");
  }

  return sources;
}

/**
 * Builds an honest, zero-fabrication structural dossier strictly from the
 * verified article metadata and country reference profiles (used while AI loads
 * or when GEMINI_API_KEY is not configured).
 */
export function buildBaselineArticleDossier(article, corroboratingArticles = []) {
  const countries = getArticleCountries(article);
  const profiles = countries.map((c) => getCountryProfile(c)).filter(Boolean);
  const organizations = extractOrganizationsFromArticle(article);
  const sources = buildArticleSources(article, corroboratingArticles);
  const pageMeta = article?._pageMeta || null;

  const rawSummary = String(article?.summary || "").trim();
  const cleanSummary =
    rawSummary && !isDuplicateHeadlineText(article?.title || "", rawSummary) ? rawSummary : "";
  const cleanMetaDesc =
    pageMeta?.description && !isDuplicateHeadlineText(article?.title || "", pageMeta.description)
      ? String(pageMeta.description).trim()
      : "";
  const leadParagraphs = Array.isArray(pageMeta?.leadParagraphs)
    ? pageMeta.leadParagraphs
        .map((p) => String(p || "").trim())
        .filter((p) => p.length >= 45 && !isDuplicateHeadlineText(article?.title || "", p))
    : [];

  const primarySummary = cleanMetaDesc || cleanSummary || leadParagraphs[0] || "";
  const regionLabel = article.region || article.theater || "Global";
  const categoryLabel = (article.category || "Geopolitics").toLowerCase();
  const countryListLabel =
    profiles.length > 0
      ? profiles.map((p) => p.name).join(" and ")
      : article.region || article.theater || "the international system";

  const honestIntro =
    primarySummary ||
    `Verified ${categoryLabel} dispatch reported by ${
      article.source_name || "an international publisher"
    } concerning ${countryListLabel} in the ${regionLabel} theater. Full publisher text was restricted at source; refer to the verified reference link below for the complete original report.`;

  const whatHappenedParagraphs = [];
  const seenPara = new Set();
  const addPara = (text) => {
    const t = String(text || "").trim();
    if (!t || t.length < 35) return;
    if (isDuplicateHeadlineText(article?.title || "", t)) return;
    if (isDuplicateHeadlineText(honestIntro, t)) return;
    const key = t.toLowerCase().slice(0, 70);
    if (seenPara.has(key)) return;
    seenPara.add(key);
    whatHappenedParagraphs.push(t);
  };

  for (const p of leadParagraphs) addPara(p);
  if (cleanSummary) addPara(cleanSummary);
  for (const corr of (corroboratingArticles || []).slice(0, 2)) {
    if (corr.summary && !isDuplicateHeadlineText(corr.title || "", corr.summary)) {
      addPara(`${corr.source_name || "Corroborating wire"}: ${corr.summary}`);
    }
  }

  const takeaways =
    Array.isArray(article.takeaways) && article.takeaways.length > 0
      ? article.takeaways.filter((t) => !isDuplicateHeadlineText(article?.title || "", t))
      : [
          ...(primarySummary ? [primarySummary] : []),
          countries.length > 0
            ? `Key nations involved: ${countries.join(", ")}.`
            : `Strategic region: ${regionLabel}.`,
          `Categorized under ${article.category || "Geopolitics"} in the ${regionLabel} theater (${
            article.source_name || "International Wire"
          }).`
        ];

  const timeline = [
    {
      stage: "Latest Reported Development",
      detail: primarySummary || `${article.source_name || "International Wire"} published this ${categoryLabel} dispatch.`
    },
    ...(corroboratingArticles || []).slice(0, 2).map((corr, idx) => ({
      stage: `Related Development ${idx + 1}`,
      detail: corr.title
    }))
  ];

  const strategicContextParts = profiles
    .slice(0, 2)
    .map((p) => `${p.name}: ${p.overview}`);

  const combinedDomains = Array.from(
    new Set(profiles.flatMap((p) => p.strategicDomains || []))
  ).slice(0, 4);
  const combinedBlocs = Array.from(
    new Set(profiles.flatMap((p) => p.blocs || []))
  ).slice(0, 4);
  const involvesIndia = countries.includes("India");

  return {
    mode: "verified-wire",
    subheadline:
      primarySummary ||
      `Verified ${article.category || "Geopolitics"} dispatch from the ${regionLabel} desk (${
        article.source_name || "International Wire"
      }).`,
    introduction: honestIntro,
    whatHappened: whatHappenedParagraphs,
    backgroundContext:
      strategicContextParts.length > 0
        ? strategicContextParts.join(" ")
        : `This development falls under the ${regionLabel} strategic theater and ${
            article.category || "Geopolitics"
          } desk, where diplomatic, economic, and security realignments are monitored continuously.`,
    timeline,
    geopoliticalSignificance:
      combinedDomains.length > 0
        ? `Developments involving ${countryListLabel} intersect key strategic domains including ${combinedDomains.join(
            ", "
          )}.${
            combinedBlocs.length > 0
              ? ` Relevant multilateral frameworks include ${combinedBlocs.join(", ")}.`
              : ""
          }`
        : `This ${categoryLabel} development in the ${regionLabel} theater carries direct relevance for regional stability, diplomatic coordination, and international policy planning.`,
    impactIndiaAndWorld: {
      indiaImpact: involvesIndia
        ? `Because India is directly referenced in this ${categoryLabel} report, New Delhi's diplomatic, security, and economic positioning in the ${regionLabel} theater is directly engaged.`
        : `For India, developments across the ${regionLabel} theater are tracked for potential downstream effects on diplomatic ties, energy and maritime trade corridors, and diaspora or security interests.`,
      globalImpact: `Internationally, shifts in ${categoryLabel} dynamics involving ${countryListLabel} are monitored by governments, multilateral bodies${
        combinedBlocs.length > 0 ? ` (${combinedBlocs.slice(0, 3).join(", ")})` : ""
      }, and global markets for broader regional spillover.`
    },
    futureImplications: [
      `Monitor official statements and policy responses from ${countryListLabel} and relevant regional ministries.`,
      `Track follow-on ${categoryLabel} reporting across the ${regionLabel} desk as verified updates arrive in GEOPOLITIC.IN's 5-minute feed.`,
      ...(combinedBlocs.length > 0
        ? [`Watch for diplomatic coordination or communiqués within ${combinedBlocs.slice(0, 3).join(", ")}.`]
        : ["Assess potential diplomatic, trade, or security reverberations across neighboring states."])
    ],
    keyTakeaways: takeaways,
    organizationsInvolved: organizations,
    countriesInvolved: profiles.map((p) => ({
      name: p.name,
      slug: p.slug,
      flag: p.flag,
      iso2: p.iso2,
      region: p.region,
      blocs: p.blocs
    })),
    sources
  };
}

/**
 * Uses Gemini (`gemini-4-hydrogen`) server-side to synthesize an original,
 * copyright-safe GEOPOLITIC.IN report & clearly distinguished geopolitical analysis
 * strictly grounded in the verified source report(s).
 */
export async function generateArticleEditorialReport(
  article,
  corroboratingArticles = [],
  { forceRefresh = false } = {}
) {
  const slug = generateArticleSlug(article);
  const baseline = buildBaselineArticleDossier(article, corroboratingArticles);

  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: "unavailable",
      report: baseline,
      model: null,
      generatedAt: null,
      error:
        "Deep AI geopolitical analysis requires a valid GEMINI_API_KEY in Settings > Secrets. Verified reporting and source references are shown."
    };
  }

  const cacheKey = `${slug}::${(corroboratingArticles || []).length}`;
  if (!forceRefresh && reportCache.has(cacheKey)) {
    const cached = reportCache.get(cacheKey);
    if (Date.now() - cached.cachedAt < REPORT_CACHE_TTL_MS) {
      return cached.result;
    }
  }
  if (!forceRefresh && reportInFlight.has(cacheKey)) {
    return reportInFlight.get(cacheKey);
  }

  const sourceInputs = [
    {
      role: "primary",
      title: article.title,
      summary: article.summary || "",
      category: article.category || "Geopolitics",
      region: article.region || "Global",
      countries: getArticleCountries(article),
      published_at: article.published_at || article.created_at || ""
    },
    ...(corroboratingArticles || []).slice(0, 3).map((corr) => ({
      role: "corroborating",
      title: corr.title,
      summary: corr.summary || "",
      category: corr.category || "Geopolitics",
      published_at: corr.published_at || corr.created_at || ""
    }))
  ];

  const prompt = `Write an original, publication-grade geopolitical news report and clearly separated analytical dossier for GEOPOLITIC.IN based STRICTLY on the verified reporting below.

NON-NEGOTIABLE EDITORIAL & COPYRIGHT RULES:
1. Write completely original prose in clear international broadsheet style. NEVER copy verbatim paragraphs from external publishers.
2. NEVER invent facts, quotations, casualty numbers, dates, dollar amounts, troop counts, or citations that are not explicitly present in the provided source reports.
3. NEVER claim that GEOPOLITIC.IN conducted on-the-ground eyewitness reporting; write objectively as an international intelligence publication synthesizing verified reporting.
4. Keep factual sections ("introduction", "whatHappened", "timeline", "keyTakeaways") strictly grounded in the supplied facts.
5. Keep analytical sections ("backgroundContext", "geopoliticalSignificance", "impactIndiaAndWorld", "futureImplications") disciplined, balanced, and grounded in established international relations context directly connected to the countries and issues reported.
6. In "impactIndiaAndWorld", provide two concise paragraphs: "indiaImpact" (strategic, diplomatic, trade, or security relevance to India — state clearly if the impact is indirect via global markets/diplomacy) and "globalImpact" (wider international implications).
7. In "organizationsInvolved", list only real organizations, alliances, or ministries explicitly mentioned or directly applicable (e.g., UN, NATO, EU, BRICS, OPEC).

Verified Reporting Input:
${JSON.stringify(sourceInputs)}`;

  const workPromise = (async () => {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: FAST_REPORT_MODEL,
          contents: prompt,
          config: {
            systemInstruction:
              "You are the senior geopolitical desk editor for GEOPOLITIC.IN. Produce rigorous, neutral, strictly source-grounded original journalism and strategic analysis without ever fabricating facts, quotes, or statistics.",
            responseMimeType: "application/json",
            responseSchema: ARTICLE_REPORT_SCHEMA
          }
        }),
        REPORT_TIMEOUT_MS,
        `ArticleReport(${slug})`
      );

      const parsed = JSON.parse((response.text || "").trim());

      const mergedOrgs = Array.from(
        new Set([
          ...(baseline.organizationsInvolved || []),
          ...(Array.isArray(parsed.organizationsInvolved)
            ? parsed.organizationsInvolved.map((o) => String(o || "").trim()).filter(Boolean)
            : [])
        ])
      ).slice(0, 10);

      const report = {
        mode: "ai-synthesized",
        subheadline: String(parsed.subheadline || baseline.subheadline).trim(),
        introduction: String(parsed.introduction || baseline.introduction).trim(),
        whatHappened:
          Array.isArray(parsed.whatHappened) && parsed.whatHappened.length > 0
            ? parsed.whatHappened.map((p) => String(p || "").trim()).filter(Boolean)
            : baseline.whatHappened,
        backgroundContext: String(parsed.backgroundContext || baseline.backgroundContext).trim(),
        timeline:
          Array.isArray(parsed.timeline) && parsed.timeline.length > 0
            ? parsed.timeline.slice(0, 5).map((item) => ({
                stage: String(item?.stage || "Development").trim(),
                detail: String(item?.detail || "").trim()
              }))
            : baseline.timeline,
        geopoliticalSignificance: String(
          parsed.geopoliticalSignificance || baseline.geopoliticalSignificance || ""
        ).trim(),
        impactIndiaAndWorld: parsed.impactIndiaAndWorld
          ? {
              indiaImpact: String(parsed.impactIndiaAndWorld.indiaImpact || "").trim(),
              globalImpact: String(parsed.impactIndiaAndWorld.globalImpact || "").trim()
            }
          : null,
        futureImplications: Array.isArray(parsed.futureImplications)
          ? parsed.futureImplications.map((f) => String(f || "").trim()).filter(Boolean).slice(0, 4)
          : [],
        keyTakeaways:
          Array.isArray(parsed.keyTakeaways) && parsed.keyTakeaways.length > 0
            ? parsed.keyTakeaways.map((k) => String(k || "").trim()).filter(Boolean).slice(0, 5)
            : baseline.keyTakeaways,
        organizationsInvolved: mergedOrgs,
        countriesInvolved: baseline.countriesInvolved,
        sources: baseline.sources
      };

      const result = {
        status: "ready",
        report,
        model: FAST_REPORT_MODEL,
        generatedAt: new Date().toISOString(),
        error: null
      };

      reportCache.set(cacheKey, { cachedAt: Date.now(), result });
      return result;
    } catch (err) {
      const msg = String(err?.message || err || "");
      const friendlyError = /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)
        ? "Deep AI geopolitical analysis is currently unavailable because GEMINI_API_KEY is not valid in Settings > Secrets. Verified reporting and source references remain fully available."
        : "Deep AI geopolitical analysis is temporarily unavailable. Verified reporting and source references remain fully available.";

      console.warn(`[ArticleReport] Gemini synthesis unavailable for ${slug}:`, msg);
      return {
        status: "unavailable",
        report: baseline,
        model: null,
        generatedAt: null,
        error: friendlyError
      };
    } finally {
      reportInFlight.delete(cacheKey);
    }
  })();

  reportInFlight.set(cacheKey, workPromise);
  return workPromise;
}
