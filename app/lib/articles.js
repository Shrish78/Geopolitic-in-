// SEO-Friendly Article Slug Generation, Resolution, Reading Time, & Editorial Metadata
import {
  getArticleCountries,
  getCountryProfile,
  normalizeCountryName,
  mapArticleToIntelCategories
} from "./countries.js";

const ORGANIZATION_PATTERNS = [
  { name: "United Nations (UN)", re: /\b(United Nations|UN Security Council|UNGA|UNHCR|UNRWA|\bUN\b)\b/i },
  { name: "NATO", re: /\bNATO\b/ },
  { name: "European Union (EU)", re: /\b(European Union|European Commission|\bEU\b)\b/ },
  { name: "BRICS", re: /\bBRICS\b/i },
  { name: "G7", re: /\bG7\b/ },
  { name: "G20", re: /\bG20\b/ },
  { name: "Quad", re: /\bQuad\b/ },
  { name: "AUKUS", re: /\bAUKUS\b/ },
  { name: "OPEC / OPEC+", re: /\bOPEC\+?\b/ },
  { name: "IMF", re: /\b(IMF|International Monetary Fund)\b/i },
  { name: "World Bank", re: /\bWorld Bank\b/i },
  { name: "WTO", re: /\b(WTO|World Trade Organization)\b/i },
  { name: "IAEA", re: /\b(IAEA|International Atomic Energy Agency)\b/i },
  { name: "ASEAN", re: /\bASEAN\b/ },
  { name: "SCO", re: /\b(SCO|Shanghai Cooperation Organisation|Shanghai Cooperation Organization)\b/i },
  { name: "African Union", re: /\bAfrican Union\b/i },
  { name: "Arab League", re: /\bArab League\b/i },
  { name: "GCC", re: /\b(GCC|Gulf Cooperation Council)\b/i },
  { name: "ICJ / ICC", re: /\b(ICJ|ICC|International Court of Justice|International Criminal Court)\b/i },
  { name: "Pentagon / US DoD", re: /\bPentagon\b/i },
  { name: "Indian Armed Forces / DRDO", re: /\b(DRDO|ISRO|Indian Navy|Indian Army|Indian Air Force)\b/i }
];

function shortStableHash(input) {
  const str = String(input || "");
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).padStart(6, "0").slice(0, 6);
}

/**
 * Generates a clean, deterministic, SEO-friendly URL slug for any article row
 * without requiring a database schema migration.
 * Example: "us-and-china-resume-high-level-talks-k4x9p2"
 */
export function generateArticleSlug(article) {
  if (!article) return "dispatch";

  const baseTitle = String(article.title || "geopolitical-dispatch")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 66)
    .replace(/-+$/, "");

  const stableKey = article.id || article.canonical_url || article.source_url || article.title;
  const suffix = shortStableHash(stableKey);

  return `${baseTitle || "dispatch"}-${suffix}`;
}

export function getArticlePath(article) {
  return `/news/${generateArticleSlug(article)}`;
}

/**
 * Resolves an article from a list by exact slug, trailing hash suffix, or exact ID.
 */
export function findArticleBySlug(articles, rawSlug) {
  if (!Array.isArray(articles) || !rawSlug || typeof rawSlug !== "string") {
    return null;
  }

  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }

  const target = decoded.trim().toLowerCase();
  if (!target) return null;

  // 1. Exact slug or exact ID match
  for (const article of articles) {
    if (String(article.id || "").toLowerCase() === target) {
      return article;
    }
    if (generateArticleSlug(article) === target) {
      return article;
    }
  }

  // 2. Trailing 6-char hash match (survives minor headline edits)
  const parts = target.split("-");
  const trailingHash = parts[parts.length - 1];
  if (trailingHash && trailingHash.length === 6) {
    for (const article of articles) {
      const slug = generateArticleSlug(article);
      if (slug.endsWith(`-${trailingHash}`)) {
        return article;
      }
    }
  }

  // 3. Headline base-slug fallback (survives duplicate row consolidation when canonical ID changes)
  const baseTarget =
    trailingHash && trailingHash.length === 6 && parts.length > 2
      ? parts.slice(0, -1).join("-")
      : target;
  if (baseTarget.length >= 20) {
    for (const article of articles) {
      const slug = generateArticleSlug(article);
      if (slug.startsWith(`${baseTarget}-`) || slug === baseTarget) {
        return article;
      }
    }
  }

  return null;
}

/**
 * Finds other articles in the database reporting on the same story or closely
 * overlapping countries/topics so Geopolitic.in can cross-reference multiple
 * sources transparently without copying third-party text.
 */
export function findCorroboratingArticles(targetArticle, allArticles, limit = 4) {
  if (!targetArticle || !Array.isArray(allArticles)) return [];

  const targetCountries = new Set(getArticleCountries(targetArticle));
  const stopWords = new Set([
    "about", "after", "again", "against", "among", "could", "first", "their",
    "there", "these", "those", "under", "where", "which", "while", "world",
    "would", "years", "says", "said", "over", "with", "from", "into", "amid"
  ]);

  const targetWords = new Set(
    String(targetArticle.title || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w))
  );

  const scored = [];
  for (const candidate of allArticles) {
    if (!candidate || candidate.id === targetArticle.id) continue;

    const candWords = String(candidate.title || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w));

    let sharedWords = 0;
    for (const w of new Set(candWords)) {
      if (targetWords.has(w)) sharedWords++;
    }

    const candCountries = getArticleCountries(candidate);
    let sharedCountries = 0;
    for (const c of candCountries) {
      if (targetCountries.has(c)) sharedCountries++;
    }

    const sameCategory =
      (candidate.category || "").toLowerCase() === (targetArticle.category || "").toLowerCase();

    const score = sharedWords * 4 + sharedCountries * 3 + (sameCategory ? 1 : 0);
    if (score >= 4) {
      scored.push({ article: candidate, score });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      new Date(b.article.published_at || b.article.created_at || 0).getTime() -
        new Date(a.article.published_at || a.article.created_at || 0).getTime()
  );

  return scored.slice(0, limit).map((s) => s.article);
}

export function findRelatedArticles(targetArticle, allArticles, limit = 4) {
  if (!targetArticle || !Array.isArray(allArticles)) return [];

  const targetCountries = new Set(getArticleCountries(targetArticle));
  const targetRegion = (targetArticle.region || "").toLowerCase();
  const targetCategory = (targetArticle.category || "").toLowerCase();

  const scored = [];
  for (const candidate of allArticles) {
    if (!candidate || candidate.id === targetArticle.id) continue;

    let score = 0;
    const candCountries = getArticleCountries(candidate);
    for (const c of candCountries) {
      if (targetCountries.has(c)) score += 4;
    }
    if (targetRegion && (candidate.region || "").toLowerCase() === targetRegion) {
      score += 2;
    }
    if (targetCategory && (candidate.category || "").toLowerCase() === targetCategory) {
      score += 2;
    }

    scored.push({ article: candidate, score });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      new Date(b.article.published_at || b.article.created_at || 0).getTime() -
        new Date(a.article.published_at || a.article.created_at || 0).getTime()
  );

  return scored.slice(0, limit).map((s) => s.article);
}

export function findTrendingArticles(allArticles, excludeId = null, limit = 5) {
  if (!Array.isArray(allArticles)) return [];
  const priorityWeight = { critical: 0, high: 1, medium: 2, standard: 3 };

  return [...allArticles]
    .filter((a) => a && a.id !== excludeId)
    .sort((a, b) => {
      const pa = priorityWeight[a.priority] ?? 3;
      const pb = priorityWeight[b.priority] ?? 3;
      if (pa !== pb) return pa - pb;
      return (
        new Date(b.published_at || b.created_at || 0).getTime() -
        new Date(a.published_at || a.created_at || 0).getTime()
      );
    })
    .slice(0, limit);
}

export function extractOrganizationsFromArticle(article) {
  if (!article) return [];
  const text = `${article.title || ""} ${article.summary || ""}`;
  const found = [];
  for (const org of ORGANIZATION_PATTERNS) {
    if (org.re.test(text)) {
      found.push(org.name);
    }
  }
  return found;
}

export function estimateReadingMinutes(textOrParts) {
  const combined = Array.isArray(textOrParts)
    ? textOrParts.filter(Boolean).join(" ")
    : String(textOrParts || "");
  const words = combined.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.ceil(words / 200));
}

export function getArticleLocationLabel(article) {
  if (!article) return "Global Desk";
  const primary = normalizeCountryName(article.primary_country);
  if (primary) {
    const profile = getCountryProfile(primary);
    if (profile?.capital && profile.capital !== "—") {
      return `${profile.capital}, ${profile.name}`;
    }
    return primary;
  }
  const countries = getArticleCountries(article);
  if (countries.length > 0) {
    return countries[0];
  }
  return article.region || article.theater || "International Desk";
}

export function getArticlePrimaryDesk(article) {
  const cats = mapArticleToIntelCategories(article);
  return cats[0] || article?.category || "Geopolitics";
}

export function getSafeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeHeadlineCompare(value = "") {
  return String(value || "")
    .toLowerCase()
    .replace(/['’"`“”]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isDuplicateHeadlineText(title = "", candidate = "") {
  const normTitle = normalizeHeadlineCompare(title);
  const normCand = normalizeHeadlineCompare(candidate);
  if (!normCand) return true;
  if (!normTitle) return false;
  if (normCand === normTitle) return true;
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

