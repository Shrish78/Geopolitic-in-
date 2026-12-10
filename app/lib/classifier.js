import { GoogleGenAI, Type } from "@google/genai";
import { detectArticleCountries, normalizeCountryName, getCountryMeta } from "./countries.js";

const GEOPOLITICS_POSITIVE_RE =
  /\b(war|wars|conflict|military|defense|defence|army|navy|air force|missile|drone|strike|strikes|troops|nato|brics|quad|aukus|un security council|united nations|diplomat|diplomacy|embassy|summit|treaty|ceasefire|sanction|sanctions|tariff|tariffs|trade war|geopolitic|foreign policy|foreign minister|prime minister|president|parliament|knesset|congress|kremlin|pentagon|white house|nuclear|uranium|enrichment|border|strait|chokepoint|maritime|submarine|carrier|election|elections|governor|coalition|coup|protest|insurgent|houthi|hezbollah|hamas|taliban|cyberattack|cyber|espionage|intelligence|refugee|humanitarian|central bank|imf|world bank|opec|oil|lng|energy security|semiconductor|export control|sovereignty|annexation|airspace|blockade|peace talks|negotiations|alliance|g7|g20|eu|european union|indo-pacific|red sea|south china sea|taiwan strait|middle east|gaza|ukraine|donbas|crimea|economy|economic|inflation|gdp|budget|trade|export|import|business|market|stock|tech|technology|artificial intelligence|ai|space|satellite|climate|infrastructure|supreme court|legislation|government|cabinet|minister|police|security)\b/i;

const NON_GEOPOLITICS_NEGATIVE_RE =
  /\b(football|soccer|premier league|champions league|nba|nfl|mlb|cricket|ipl|tennis|wimbledon|formula 1|f1|olympics|box office|oscar|oscars|grammy|grammys|celebrity|kardashian|taylor swift|movie review|film review|tv show|netflix series|recipe|cooking|matcha|hojicha|green tea|flavour of the year|flavor of the year|fashion week|horoscope|crossword|sudoku|lifestyle|dating app|gardening|pet care|weather forecast)\b/i;

const VALID_CATEGORIES = new Set([
  "Diplomacy",
  "Defense",
  "Economy",
  "Conflict",
  "Elections",
  "Sanctions",
  "Technology",
  "Society",
  "Geopolitics"
]);

const VALID_PRIORITIES = new Set(["critical", "high", "medium", "standard"]);

function inferCategory(text) {
  if (/\b(war|air\s*strike|airstrike|missile|bombing|shelling|ceasefire|insurgent|attack|attacks|clash|clashes|frontline|drone\s*strike|houthi|hamas|hezbollah|troops|killed in)\b/i.test(text)) {
    return "Conflict";
  }
  if (/\b(sanction|sanctions|embargo|export control|asset freeze|tariff|tariffs)\b/i.test(text)) {
    return "Sanctions";
  }
  if (/\b(military|defense|defence|pentagon|nato|navy|army|submarine|nuclear|carrier|fighter jet|weapons|arms|cyberattack|cyber)\b/i.test(text)) {
    return "Defense";
  }
  if (/\b(election|elections|vote|ballot|referendum|polling|campaign|confidence vote|wins post as .*governor)\b/i.test(text)) {
    return "Elections";
  }
  if (/\b(gdp|inflation|central bank|imf|world bank|trade|oil|opec|lng|currency|dedollarization|economy|economic|recession|debt|supply chain|semiconductor|gas shortage|energy)\b/i.test(text)) {
    return "Economy";
  }
  if (/\b(summit|diplomat|diplomacy|treaty|embassy|foreign minister|peace talks|bilateral|un|united nations|alliance|brics|g7|g20)\b/i.test(text)) {
    return "Diplomacy";
  }
  if (/\b(artificial intelligence|\bai\b|semiconductor|chipmaker|tech|technology|satellite|spacecraft|isro|nasa|telecom|5g|software|cyber|quantum|robotics|startup)\b/i.test(text)) {
    return "Technology";
  }
  if (/\b(climate|health|education|migration|refugee|humanitarian|supreme court|civil rights|infrastructure|transport|aviation|disaster|earthquake|flood)\b/i.test(text)) {
    return "Society";
  }
  return "Geopolitics";
}

function inferPriority(text, category) {
  if (/\b(nuclear|war|airstrike|missile strike|mobilization|emergency|coup|invasion|assassination|cyberattack|state actors|shutdown)\b/i.test(text)) {
    return "critical";
  }
  if (category === "Conflict" || category === "Defense" || category === "Sanctions") {
    return "high";
  }
  if (category === "Diplomacy" || category === "Elections") {
    return "medium";
  }
  return "standard";
}

function inferRegion(text, fallbackRegion) {
  if (/\b(middle east|iran|israel|gaza|palestine|syria|lebanon|saudi|yemen|houthi|red sea|iraq|hormuz)\b/i.test(text)) {
    return "Middle East";
  }
  if (/\b(indo-pacific|south china sea|taiwan|india|china|japan|korea|philippines|australia|pakistan|bangladesh|myanmar)\b/i.test(text)) {
    return "Indo-Pacific";
  }
  if (/\b(europe|european union|nato|ukraine|germany|france|britain|uk|poland|italy|spain|brussels)\b/i.test(text)) {
    return "Europe";
  }
  if (/\b(russia|moscow|kremlin|caucasus|central asia|kazakhstan|belarus)\b/i.test(text)) {
    return "Eurasia";
  }
  if (/\b(africa|sudan|somalia|ethiopia|nigeria|sahel|congo|south africa)\b/i.test(text)) {
    return "Africa";
  }
  if (/\b(united states|usa|washington|canada|mexico|brazil|venezuela|latin america)\b/i.test(text)) {
    return "Americas";
  }
  return fallbackRegion || "Global";
}

function inferTheater(text, primaryCountry, fallbackTheater) {
  if (/\b(brics|dedollarization)\b/i.test(text)) return "BRICS";
  if (primaryCountry) {
    const meta = getCountryMeta(primaryCountry);
    if (meta?.theater) return meta.theater;
  }
  return fallbackTheater || "GLOBAL";
}

function normalizeCompareText(value = "") {
  return String(value || "")
    .toLowerCase()
    .replace(/['’"`“”]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isDuplicateHeadlineText(title = "", candidate = "") {
  const normTitle = normalizeCompareText(title);
  const normCand = normalizeCompareText(candidate);
  if (!normCand) return true;
  if (!normTitle) return false;
  if (normCand === normTitle) return true;
  // Common aggregator pattern: "<Headline> <Publisher Name>"
  if (normCand.startsWith(normTitle) && normCand.length <= normTitle.length + 42) {
    return true;
  }
  if (normTitle.startsWith(normCand) && normTitle.length <= normCand.length + 20) {
    return true;
  }
  const titleWords = normTitle.split(" ").filter((w) => w.length >= 3);
  const candWords = normCand.split(" ").filter((w) => w.length >= 3);
  if (titleWords.length >= 4 && candWords.length >= 4) {
    const titleSet = new Set(titleWords);
    let overlap = 0;
    for (const w of candWords) {
      if (titleSet.has(w)) overlap++;
    }
    const extraWords = candWords.length - overlap;
    if (overlap / candWords.length >= 0.8 && extraWords <= 4) {
      return true;
    }
  }
  return false;
}

export function cleanSnippet(rawText, fallbackTitle = "") {
  const cleaned = String(rawText || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";
  if (fallbackTitle && isDuplicateHeadlineText(fallbackTitle, cleaned)) {
    return "";
  }
  if (cleaned.length <= 320) return cleaned;
  const trimmed = cleaned.slice(0, 317);
  const lastSpace = trimmed.lastIndexOf(" ");
  return `${(lastSpace > 200 ? trimmed.slice(0, lastSpace) : trimmed).trim()}...`;
}

export function classifyDeterministic(item) {
  const title = String(item.title || "").trim();
  const snippet = cleanSnippet(item.rawSummary || item.contentSnippet || "", title);
  const combined = `${title} ${snippet}`.trim();

  const isNegative = NON_GEOPOLITICS_NEGATIVE_RE.test(title);
  const hasGeoSignal = GEOPOLITICS_POSITIVE_RE.test(combined);
  const countryInfo = detectArticleCountries(title, snippet);

  const isGeopolitics =
    !isNegative &&
    (hasGeoSignal ||
      (countryInfo.countries.length > 0 &&
        /\b(government|minister|state|policy|border|security|court|law|crisis|aid|talks|deal|official|officials|protest|rights|strike|attack|police|economy|energy|gas|oil|bank|parliament|budget|trade|tech|health|climate|infrastructure|rail|port|airport|election|party|leader)\b/i.test(
          combined
        )));

  const category = inferCategory(combined);
  const priority = inferPriority(combined, category);
  const region = inferRegion(combined, countryInfo.region);
  const theater = inferTheater(combined, countryInfo.primaryCountry, countryInfo.theater);

  return {
    is_geopolitics: isGeopolitics,
    primary_country: countryInfo.primaryCountry,
    countries: countryInfo.countries,
    category,
    region,
    theater,
    priority,
    summary: snippet,
    takeaways: [],
    classified_by: "deterministic"
  };
}

let cachedAiClient = null;
let cachedApiKey = null;
let rejectedApiKey = null;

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
  if (!apiKey || apiKey === rejectedApiKey) return null;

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

const BATCH_RESPONSE_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      index: { type: Type.INTEGER },
      is_geopolitics: { type: Type.BOOLEAN },
      primary_country: { type: Type.STRING, nullable: true },
      countries: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      },
      category: { type: Type.STRING },
      region: { type: Type.STRING },
      priority: { type: Type.STRING },
      summary: { type: Type.STRING }
    },
    required: [
      "index",
      "is_geopolitics",
      "countries",
      "category",
      "region",
      "priority",
      "summary"
    ]
  }
};

/**
 * Classifies a batch of candidate RSS articles using Gemini when GEMINI_API_KEY
 * is configured, merging with high-precision country normalization and falling
 * back cleanly to deterministic classification if the key is absent or rate-limited.
 */
export async function classifyArticlesBatch(items) {
  if (!Array.isArray(items) || items.length === 0) return [];

  // Always compute deterministic baseline first so we have strict grounding
  const baselines = items.map((item) => classifyDeterministic(item));
  const ai = getGeminiClient();

  if (!ai) {
    return baselines;
  }

  // Cap Gemini classification per run to avoid excessive API usage; remaining items keep high-precision deterministic classification
  const MAX_GEMINI_ITEMS_PER_RUN = 20;
  const candidates = items
    .map((item, index) => ({
      index,
      title: item.title,
      publisher: item.source_name,
      snippet: cleanSnippet(item.rawSummary || item.contentSnippet || "", item.title)
    }))
    .filter((c) => !NON_GEOPOLITICS_NEGATIVE_RE.test(c.title))
    .slice(0, MAX_GEMINI_ITEMS_PER_RUN);

  if (candidates.length === 0) {
    return baselines;
  }

  const results = [...baselines];
  const CHUNK_SIZE = 10;

  for (let start = 0; start < candidates.length; start += CHUNK_SIZE) {
    const chunk = candidates.slice(start, start + CHUNK_SIZE);
    const prompt = `Classify these real news RSS items for a geopolitical intelligence portal.
STRICT RULES:
1. NEVER invent facts, numbers, quotes, or dates not present in the provided title and snippet.
2. Set "is_geopolitics": true ONLY for international relations, wars/conflicts, defense/military, diplomacy, elections, global economy, sanctions, geopolitical tensions, or major political developments. Set false for sports, entertainment, celebrity, recipes, lifestyle, or minor local stories.
3. For "primary_country" and "countries", list ONLY countries that are the main subject or a major active participant — NOT incidental or passing mentions. Use standard country names (e.g., "USA", "India", "China", "Russia", "Iran", "Israel", "Ukraine", "Pakistan", "Taiwan", "United Kingdom", "France", "Germany", "Japan", "Saudi Arabia", "Turkey", "Syria", "Palestine").
4. "category" must be one of: Diplomacy, Defense, Economy, Conflict, Elections, Sanctions, Geopolitics.
5. "region" must be one of: Indo-Pacific, Europe, Middle East, Americas, Africa, Eurasia, Global.
6. "priority" must be one of: critical, high, medium, standard.
7. "summary": 1-2 short factual sentences strictly summarizing the provided title and snippet without reproducing full copyrighted text or adding unverified claims.

Items:
${JSON.stringify(chunk)}`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: BATCH_RESPONSE_SCHEMA
        }
      });

      const parsed = JSON.parse((response.text || "[]").trim());
      if (!Array.isArray(parsed)) continue;

      for (const entry of parsed) {
        const idx = entry?.index;
        if (typeof idx !== "number" || idx < 0 || idx >= results.length) continue;

        const base = baselines[idx];
        const normPrimary = normalizeCountryName(entry.primary_country) || base.primary_country;
        const normCountries = Array.from(
          new Set(
            [
              normPrimary,
              ...(Array.isArray(entry.countries) ? entry.countries.map(normalizeCountryName) : []),
              ...base.countries
            ].filter(Boolean)
          )
        ).slice(0, 6);

        const category = VALID_CATEGORIES.has(entry.category) ? entry.category : base.category;
        const priority = VALID_PRIORITIES.has(entry.priority) ? entry.priority : base.priority;
        const region = entry.region && typeof entry.region === "string" ? entry.region : base.region;
        const theater = inferTheater(
          `${items[idx].title} ${entry.summary || base.summary}`,
          normPrimary,
          base.theater
        );

        results[idx] = {
          is_geopolitics: Boolean(entry.is_geopolitics),
          primary_country: normPrimary,
          countries: normCountries,
          category,
          region,
          theater,
          priority,
          summary:
            entry.summary && typeof entry.summary === "string" && entry.summary.trim().length > 15
              ? entry.summary.trim()
              : base.summary,
          takeaways: [],
          classified_by: "gemini"
        };
      }
    } catch (err) {
      const msg = String(err?.message || err || "");
      const isAuthError =
        /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|INVALID_ARGUMENT/i.test(msg);

      if (isAuthError) {
        rejectedApiKey = cachedApiKey;
        console.warn(
          "[Classifier] Gemini API key was rejected — using deterministic classification until a valid GEMINI_API_KEY is configured in Settings > Secrets."
        );
        break;
      }

      console.warn("[Classifier] Gemini batch classification skipped for chunk:", msg);
    }
  }

  return results;
}
