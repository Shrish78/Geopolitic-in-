/**
 * Unified multi-layer news deduplication engine for GEOPOLITIC.IN.
 * Used across RSS ingestion, country fetchers, Supabase reads/writes, API routes, and UI feeds.
 *
 * Design guarantees:
 * - Normalizes canonical URLs (strips tracking params, mobile/AMP hosts, trailing slashes).
 * - Normalizes headlines (Unicode NFKD, strips smart quotes, lead-in quote kickers, publisher suffixes, punctuation).
 * - Detects syndicated / slightly reworded duplicates within a bounded time window without merging
 *   genuinely separate reports on the same country or ongoing topic.
 * - Always retains the highest-quality record (verified image, informative summary, stable ID).
 */

const TRACKING_PARAM_PREFIXES = ["utm_", "mc_", "ns_", "at_", "fb_", "ga_", "guce_"];
const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "yclid",
  "ref",
  "ref_src",
  "ref_url",
  "source",
  "ocid",
  "cmp",
  "cmpid",
  "smid",
  "s",
  "outputtype",
  "amp",
  "guccounter",
  "taid",
  "mod",
  "rss",
  "from",
  "partner",
  "ito"
]);

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "else", "for", "of", "to", "in", "on", "at",
  "by", "with", "from", "into", "onto", "over", "under", "about", "after", "before", "during",
  "amid", "against", "between", "among", "through", "across", "around", "near", "as", "is", "are",
  "was", "were", "be", "been", "being", "has", "have", "had", "do", "does", "did", "will", "would",
  "shall", "should", "can", "could", "may", "might", "must", "that", "this", "these", "those",
  "it", "its", "his", "her", "their", "our", "your", "my", "we", "they", "he", "she", "who", "whom",
  "which", "what", "where", "when", "why", "how", "not", "no", "nor", "so", "than", "too", "very",
  "just", "also", "more", "most", "some", "any", "all", "new", "now", "up", "out", "off", "down",
  "says", "said", "say", "saying", "tells", "told", "reports", "reported", "report", "according",
  "claims", "claimed", "calls", "called", "urges", "urged", "warns", "warned", "amid", "gets",
  "makes", "takes", "gives", "sets", "sees", "shows", "finds", "here", "there", "live", "watch",
  "update", "updates", "breaking", "latest", "news", "video", "photos", "read", "today", "first"
]);

const COMMON_TITLE_WORDS = new Set([
  "The", "A", "An", "In", "On", "At", "To", "For", "Of", "With", "From", "Over", "After", "Amid",
  "Under", "Into", "Why", "How", "What", "Who", "When", "Where", "New", "Live", "Watch", "Breaking",
  "Update", "Exclusive", "Opinion", "Analysis", "Explained", "Report", "World", "Global", "Here",
  "Some", "More", "Most", "After", "Before", "Against", "Between", "Calls", "Says", "Warns", "Plans"
]);

const PUBLISHER_SUFFIX_REGEX =
  /\s*(?:-|–|—|\|)\s*(?:BBC(?:\s+News)?|Reuters|Associated Press|AP(?:\s+News)?|AFP|Al Jazeera|NDTV(?:\s+World)?|Hindustan Times|The Hindu|The Indian Express|Indian Express|The Guardian|Guardian|DW(?:\s+News)?|France\s*24|Euronews|CNBC|CNN|ABC News|CBS News|NBC News|Fox News|Politico|Foreign Policy|The Diplomat|South China Morning Post|SCMP|Nikkei Asia|Japan Times|Times of Israel|Jerusalem Post|Haaretz|Middle East Eye|Kyiv Independent|Moscow Times|Defense News|The War Zone|Breaking Defense|Bloomberg|Financial Times|Wall Street Journal|WSJ|New York Times|NYT|Washington Post|The Economist|Sky News|CBC(?:\s+News)?|Global News|SBS(?:\s+News)?|RNZ|Straits Times|Channel NewsAsia|CNA|WION|Firstpost|Mint|Livemint|Economic Times|Times of India|TOI|ANI|PTI)\s*$/i;

const LEADING_KICKER_REGEX =
  /^(?:(?:BREAKING|LIVE|WATCH|REPLAY|VIDEO|UPDATE|UPDATED|EXCLUSIVE|EXPLAINED|EXPLAINER|ANALYSIS|OPINION|INSIGHT|FACTBOX|FOCUS|SPECIAL REPORT|BRIEFING|NEWS ALERT|JUST IN)\s*[:|\-–—]\s*)+/i;

const EXPLAINER_OR_PROFILE_REGEX =
  /^(?:who\s+is\b|what\s+is\b|why\s+(?:is|are|did|does)\b|how\s+(?:did|does|will)\b|here\s+are\b)|\b(?:what\s+does\s+that\s+mean|what(?:'s|\s+is)\s+on\s+the\s+agend|challenges\b.*\bwill\s+face|night-long\s+dharna)\b/i;

const LEADING_QUOTE_PREFIX_REGEX =
  /^(?:['"‘’“”][^'"‘’“”]{3,42}['"‘’“”]\s*[:\-–—]\s*)/;

const DUPLICATE_WINDOW_MS = 72 * 60 * 60 * 1000; // 72 hours for exact/high-overlap syndicated copies
const SYNDICATED_WINDOW_MS = 48 * 60 * 60 * 1000; // 48 hours for reworded same-event wire copies

/**
 * Canonicalizes an article URL to eliminate protocol, subdomain, AMP, and tracking-param duplicates.
 */
export function normalizeCanonicalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (!/^https?:$/i.test(parsed.protocol)) return null;

    parsed.protocol = "https:";
    parsed.hash = "";

    // Normalize host (strip www., m., mobile., amp.)
    let host = parsed.hostname.toLowerCase();
    host = host.replace(/^(?:www|m|mobile|amp)\./, "");
    parsed.hostname = host;

    // Strip tracking query params and sort remaining params deterministically
    const kept = [];
    for (const [k, v] of parsed.searchParams.entries()) {
      const lowerKey = k.toLowerCase();
      if (
        TRACKING_PARAMS.has(lowerKey) ||
        TRACKING_PARAM_PREFIXES.some((p) => lowerKey.startsWith(p))
      ) {
        continue;
      }
      kept.push([k, v]);
    }
    kept.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    parsed.search = "";
    for (const [k, v] of kept) {
      parsed.searchParams.append(k, v);
    }

    // Normalize pathname: collapse slashes, strip /amp or /amp/ suffix, remove trailing slash
    let path = parsed.pathname.replace(/\/{2,}/g, "/");
    path = path.replace(/\/amp\/?$/i, "");
    if (path.length > 1) {
      path = path.replace(/\/+$/, "");
    }
    parsed.pathname = path || "/";

    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Strips trailing external publisher branding suffixes embedded in RSS headlines
 * (e.g. " | Hindustan Times", " - BBC News", " — Reuters") without altering the story text.
 */
export function stripPublisherSuffix(rawTitle) {
  if (!rawTitle || typeof rawTitle !== "string") return "";
  let s = rawTitle.replace(/\s+/g, " ").trim();
  const stripped = s.replace(PUBLISHER_SUFFIX_REGEX, "").replace(PUBLISHER_SUFFIX_REGEX, "").trim();
  return stripped.length >= 12 ? stripped : s;
}

/**
 * Normalizes a headline for exact and near-duplicate matching.
 */
export function normalizeHeadlineForDedup(rawTitle) {
  if (!rawTitle || typeof rawTitle !== "string") return "";

  let s = rawTitle
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&amp;/gi, " and ")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—―]/g, " - ")
    .replace(/\s+/g, " ")
    .trim();

  // Strip publisher suffixes (may appear once or twice)
  s = s.replace(PUBLISHER_SUFFIX_REGEX, "").trim();
  s = s.replace(PUBLISHER_SUFFIX_REGEX, "").trim();

  // Strip leading wire kickers & short quote lead-ins (e.g. "‘Gap is being filled’: Canada's Carney...")
  s = s.replace(LEADING_KICKER_REGEX, "").trim();
  s = s.replace(LEADING_QUOTE_PREFIX_REGEX, "").trim();

  // Normalize possessives & common abbreviations
  s = s
    .replace(/\bU\.S\.A?\./gi, "usa")
    .replace(/\bU\.K\./gi, "uk")
    .replace(/\bU\.N\./gi, "un")
    .replace(/\bP\.M\./gi, "prime minister")
    .replace(/\bPM\b/g, "prime minister")
    .replace(/'s\b/gi, "")
    .replace(/s'\b/gi, "s");

  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stemToken(token) {
  if (!token || token.length <= 3) return token;
  if (token === "intelligence") return "intel";
  if (token === "united" || token === "states") return token;
  if (token.endsWith("ies") && token.length > 5) return token.slice(0, -3) + "y";
  if (token.endsWith("ing") && token.length > 6) return token.slice(0, -3);
  if (token.endsWith("ed") && token.length > 5 && !token.endsWith("eed")) return token.slice(0, -2);
  if (token.endsWith("es") && token.length > 5 && /(?:sh|ch|x|z|ss)es$/.test(token)) {
    return token.slice(0, -2);
  }
  if (token.endsWith("s") && token.length > 4 && !token.endsWith("ss") && !token.endsWith("us") && !token.endsWith("is")) {
    return token.slice(0, -1);
  }
  return token;
}

/**
 * Extracts stemmed significant tokens from a headline.
 */
export function extractDedupTokens(rawTitle) {
  const norm = normalizeHeadlineForDedup(rawTitle);
  if (!norm) return new Set();

  const tokens = new Set();
  for (const part of norm.split(" ")) {
    if (!part || part.length < 3) continue;
    if (STOPWORDS.has(part)) continue;
    const stemmed = stemToken(part);
    if (stemmed.length >= 3 && !STOPWORDS.has(stemmed)) {
      tokens.add(stemmed);
    }
  }
  return tokens;
}

/**
 * Extracts proper-noun / entity / numeric tokens (countries, leaders, agencies, specific figures)
 * from the original cased headline to prevent merging unrelated articles.
 */
export function extractEntityTokens(rawTitle) {
  if (!rawTitle || typeof rawTitle !== "string") return new Set();

  const cleaned = rawTitle
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(PUBLISHER_SUFFIX_REGEX, "")
    .replace(LEADING_KICKER_REGEX, "")
    .replace(LEADING_QUOTE_PREFIX_REGEX, "")
    .replace(/[‘’`´]/g, "'")
    .replace(/'s\b/gi, "");

  const entities = new Set();
  const words = cleaned.match(/[A-Za-z0-9][A-Za-z0-9.-]*/g) || [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i].replace(/\.+$/, "");
    if (!w) continue;
    const isNumber = /^\d+(?:\.\d+)?$/.test(w);
    const isAllCaps = /^[A-Z]{2,6}$/.test(w) && !STOPWORDS.has(w.toLowerCase());
    const isCapitalized = /^[A-Z][a-z]{2,}$/.test(w) && !COMMON_TITLE_WORDS.has(w);

    if (isNumber || isAllCaps || isCapitalized) {
      const lower = w.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (lower.length >= 2 && !STOPWORDS.has(lower)) {
        entities.add(stemToken(lower));
      }
    }
  }
  return entities;
}

function getArticleTimestampMs(article) {
  const raw = article?.published_at || article?.created_at || null;
  if (!raw) return null;
  const ts = new Date(raw).getTime();
  return Number.isFinite(ts) ? ts : null;
}

/**
 * Builds a precomputed signature for fast repeated duplicate checks.
 */
export function buildArticleDedupSignature(article) {
  const rawTitle = String(article?.title || "");
  const canonicalUrl =
    normalizeCanonicalUrl(article?.canonical_url) ||
    normalizeCanonicalUrl(article?.source_url) ||
    null;
  const sourceUrl = normalizeCanonicalUrl(article?.source_url) || null;
  const normalizedTitle = normalizeHeadlineForDedup(rawTitle);
  const tokens = extractDedupTokens(rawTitle);
  const entities = extractEntityTokens(rawTitle);
  const timestampMs = getArticleTimestampMs(article);
  const isExplainer = EXPLAINER_OR_PROFILE_REGEX.test(rawTitle.trim());

  return {
    id: article?.id ?? null,
    canonicalUrl,
    sourceUrl,
    normalizedTitle,
    tokens,
    entities,
    timestampMs,
    isExplainer
  };
}

/**
 * Compares two precomputed signatures to determine if they represent the same news report
 * or a syndicated copy of the exact same event.
 */
export function areSignaturesDuplicates(sigA, sigB) {
  if (!sigA || !sigB) return false;

  if (sigA.id != null && sigB.id != null && String(sigA.id) === String(sigB.id)) {
    return true;
  }

  if (sigA.canonicalUrl && sigB.canonicalUrl && sigA.canonicalUrl === sigB.canonicalUrl) {
    return true;
  }
  if (sigA.sourceUrl && sigB.sourceUrl && sigA.sourceUrl === sigB.sourceUrl) {
    return true;
  }
  if (sigA.canonicalUrl && sigB.sourceUrl && sigA.canonicalUrl === sigB.sourceUrl) {
    return true;
  }
  if (sigA.sourceUrl && sigB.canonicalUrl && sigA.sourceUrl === sigB.canonicalUrl) {
    return true;
  }

  // Exact normalized headline match
  if (
    sigA.normalizedTitle &&
    sigB.normalizedTitle &&
    sigA.normalizedTitle.length >= 16 &&
    sigA.normalizedTitle === sigB.normalizedTitle
  ) {
    return true;
  }

  // Time window guard for fuzzy matching (never collapse unrelated stories weeks apart)
  const timeDiffMs =
    sigA.timestampMs != null && sigB.timestampMs != null
      ? Math.abs(sigA.timestampMs - sigB.timestampMs)
      : 0;

  if (timeDiffMs > DUPLICATE_WINDOW_MS) {
    return false;
  }

  // Containment match (e.g. one publisher appended a short clause to the identical headline)
  if (sigA.normalizedTitle && sigB.normalizedTitle) {
    const shorter =
      sigA.normalizedTitle.length <= sigB.normalizedTitle.length
        ? sigA.normalizedTitle
        : sigB.normalizedTitle;
    const longer =
      sigA.normalizedTitle.length > sigB.normalizedTitle.length
        ? sigA.normalizedTitle
        : sigB.normalizedTitle;
    if (shorter.length >= 28 && longer.includes(shorter)) {
      return true;
    }
  }

  // Token & Entity overlap similarity
  const tokA = sigA.tokens;
  const tokB = sigB.tokens;
  if (!tokA || !tokB || tokA.size < 3 || tokB.size < 3) return false;

  let sharedTokens = 0;
  for (const t of tokA) {
    if (tokB.has(t)) sharedTokens++;
  }
  if (sharedTokens < 4) return false;

  const minSize = Math.min(tokA.size, tokB.size);
  const unionSize = tokA.size + tokB.size - sharedTokens;
  const jaccard = unionSize > 0 ? sharedTokens / unionSize : 0;
  const overlap = minSize > 0 ? sharedTokens / minSize : 0;

  // Preserve distinct profile / explainer / follow-up articles unless headline is nearly identical
  if (sigA.isExplainer !== sigB.isExplainer && jaccard < 0.72) {
    return false;
  }

  // High lexical similarity (near-identical rewording)
  if (jaccard >= 0.56 || (overlap >= 0.78 && sharedTokens >= 4)) {
    return true;
  }

  // Syndicated copy check within 48 hours: same entities + same core action/subject tokens
  if (timeDiffMs <= SYNDICATED_WINDOW_MS) {
    let sharedEntities = 0;
    for (const e of sigA.entities) {
      if (sigB.entities.has(e)) sharedEntities++;
    }

    if (
      sharedEntities >= 2 &&
      sharedTokens >= 4 &&
      overlap >= 0.56 &&
      (jaccard >= 0.4 || (sharedEntities >= 3 && sharedTokens >= 5))
    ) {
      return true;
    }
  }

  return false;
}

export function areArticlesDuplicates(a, b) {
  return areSignaturesDuplicates(buildArticleDedupSignature(a), buildArticleDedupSignature(b));
}

/**
 * Scores an article record so deduplication always keeps the richest, most complete copy.
 */
export function scoreArticleQuality(article) {
  if (!article) return 0;
  let score = 0;

  const title = String(article.title || "").trim();
  // Prefer full print dispatches over short REPLAY/WATCH clip stubs
  if (/^(?:REPLAY|WATCH|VIDEO)\s*:/i.test(title)) {
    score -= 22;
  }
  if (PUBLISHER_SUFFIX_REGEX.test(title)) {
    score -= 6;
  }

  if (article.image_url && /^https?:\/\//i.test(article.image_url)) {
    score += 40;
  }
  const summary = String(article.summary || "").trim();
  const titleNorm = normalizeHeadlineForDedup(title);
  const summaryNorm = normalizeHeadlineForDedup(summary);
  if (summary.length >= 60 && summaryNorm !== titleNorm && !summaryNorm.startsWith(titleNorm)) {
    score += Math.min(35, Math.floor(summary.length / 8));
  }
  if (Array.isArray(article.takeaways) && article.takeaways.length > 0) {
    score += 12;
  }
  if (article.primary_country) score += 6;
  if (Array.isArray(article.countries) && article.countries.length > 0) score += 6;
  if (article.canonical_url) score += 4;
  if (article.published_at) score += 4;

  return score;
}

function mergeBestFields(keeper, donor) {
  if (!keeper || !donor) return keeper;
  const merged = { ...keeper };
  if (!merged.image_url && donor.image_url) merged.image_url = donor.image_url;
  if ((!merged.summary || merged.summary.length < 40) && donor.summary && donor.summary.length > (merged.summary || "").length) {
    merged.summary = donor.summary;
  }
  if ((!Array.isArray(merged.takeaways) || merged.takeaways.length === 0) && Array.isArray(donor.takeaways) && donor.takeaways.length > 0) {
    merged.takeaways = donor.takeaways;
  }
  if (!merged.primary_country && donor.primary_country) {
    merged.primary_country = donor.primary_country;
  }
  if (Array.isArray(donor.countries) && donor.countries.length > 0) {
    const combined = Array.from(
      new Set([...(Array.isArray(merged.countries) ? merged.countries : []), ...donor.countries])
    );
    merged.countries = combined.slice(0, 6);
  }
  return merged;
}

/**
 * Deduplicates an array of articles while preserving newest-first order and
 * retaining the highest-quality record from each duplicate cluster.
 */
function deduplicateSinglePass(articles) {
  const kept = [];
  const keptSigs = [];
  const keptScores = [];
  const urlIndex = new Map();
  const titleIndex = new Map();
  let replacedRepresentative = false;

  for (const item of articles) {
    if (!item) continue;
    const sig = buildArticleDedupSignature(item);
    const score = scoreArticleQuality(item);

    // Fast O(1) exact URL or exact normalized headline lookup first
    let matchIdx = -1;
    if (sig.canonicalUrl && urlIndex.has(sig.canonicalUrl)) {
      matchIdx = urlIndex.get(sig.canonicalUrl);
    } else if (sig.sourceUrl && urlIndex.has(sig.sourceUrl)) {
      matchIdx = urlIndex.get(sig.sourceUrl);
    } else if (sig.normalizedTitle && sig.normalizedTitle.length >= 16 && titleIndex.has(sig.normalizedTitle)) {
      matchIdx = titleIndex.get(sig.normalizedTitle);
    }

    // Near-duplicate check across recent kept entries
    if (matchIdx === -1) {
      for (let i = 0; i < keptSigs.length; i++) {
        if (areSignaturesDuplicates(sig, keptSigs[i])) {
          matchIdx = i;
          break;
        }
      }
    }

    if (matchIdx === -1) {
      const nextIdx = kept.length;
      kept.push(item);
      keptSigs.push(sig);
      keptScores.push(score);
      if (sig.canonicalUrl) urlIndex.set(sig.canonicalUrl, nextIdx);
      if (sig.sourceUrl) urlIndex.set(sig.sourceUrl, nextIdx);
      if (sig.normalizedTitle && sig.normalizedTitle.length >= 16) {
        titleIndex.set(sig.normalizedTitle, nextIdx);
      }
    } else {
      // Keep the higher-quality record and enrich any missing fields from the duplicate
      if (score > keptScores[matchIdx]) {
        kept[matchIdx] = mergeBestFields(item, kept[matchIdx]);
        keptSigs[matchIdx] = sig;
        keptScores[matchIdx] = score;
        replacedRepresentative = true;
        if (sig.canonicalUrl) urlIndex.set(sig.canonicalUrl, matchIdx);
        if (sig.sourceUrl) urlIndex.set(sig.sourceUrl, matchIdx);
        if (sig.normalizedTitle && sig.normalizedTitle.length >= 16) {
          titleIndex.set(sig.normalizedTitle, matchIdx);
        }
      } else {
        kept[matchIdx] = mergeBestFields(kept[matchIdx], item);
      }
    }
  }

  return { kept, replacedRepresentative };
}

export function deduplicateArticlesList(articles) {
  if (!Array.isArray(articles) || articles.length <= 1) {
    return Array.isArray(articles) ? articles.filter(Boolean) : [];
  }

  let current = articles;
  // Up to 2 passes resolves transitive cluster merges when a higher-quality
  // representative replaces an earlier headline inside the same cluster.
  for (let pass = 0; pass < 2; pass++) {
    const { kept, replacedRepresentative } = deduplicateSinglePass(current);
    current = kept;
    if (!replacedRepresentative) break;
  }

  return current;
}

/**
 * Filters a batch of candidate articles against already-stored DB articles AND within the batch itself.
 * Used before every database write to guarantee duplicate-free inserts.
 */
export function filterNewUniqueArticles(candidates, existingArticles = []) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return { unique: [], duplicatesSkipped: 0 };
  }

  const existingSigs = (existingArticles || []).map((a) => buildArticleDedupSignature(a));
  const seenUrls = new Set();
  const seenTitles = new Set();
  for (const s of existingSigs) {
    if (s.canonicalUrl) seenUrls.add(s.canonicalUrl);
    if (s.sourceUrl) seenUrls.add(s.sourceUrl);
    if (s.normalizedTitle && s.normalizedTitle.length >= 16) seenTitles.add(s.normalizedTitle);
  }

  const acceptedSigs = [...existingSigs];
  const unique = [];
  let duplicatesSkipped = 0;

  for (const candidate of candidates) {
    if (!candidate) continue;
    const sig = buildArticleDedupSignature(candidate);

    if (
      (sig.canonicalUrl && seenUrls.has(sig.canonicalUrl)) ||
      (sig.sourceUrl && seenUrls.has(sig.sourceUrl)) ||
      (sig.normalizedTitle && sig.normalizedTitle.length >= 16 && seenTitles.has(sig.normalizedTitle))
    ) {
      duplicatesSkipped++;
      continue;
    }

    let isDup = false;
    for (let i = 0; i < acceptedSigs.length; i++) {
      if (areSignaturesDuplicates(sig, acceptedSigs[i])) {
        isDup = true;
        break;
      }
    }

    if (isDup) {
      duplicatesSkipped++;
      continue;
    }

    unique.push({
      ...candidate,
      canonical_url: sig.canonicalUrl || candidate.canonical_url || candidate.source_url
    });
    acceptedSigs.push(sig);
    if (sig.canonicalUrl) seenUrls.add(sig.canonicalUrl);
    if (sig.sourceUrl) seenUrls.add(sig.sourceUrl);
    if (sig.normalizedTitle && sig.normalizedTitle.length >= 16) {
      seenTitles.add(sig.normalizedTitle);
    }
  }

  return { unique, duplicatesSkipped };
}

/**
 * Identifies redundant duplicate rows in a list of DB articles, returning ONLY the IDs
 * that are safe to delete (always keeping the highest-quality / earliest canonical record).
 */
export function findSafeDuplicateIdsToRemove(allRows) {
  if (!Array.isArray(allRows) || allRows.length <= 1) {
    return { duplicateIds: [], pairs: [] };
  }

  // Sort oldest-first so when quality ties, we preserve the earliest established ID & URL slug
  const ordered = [...allRows].sort((a, b) => {
    const idA = Number(a.id);
    const idB = Number(b.id);
    if (Number.isFinite(idA) && Number.isFinite(idB)) return idA - idB;
    return (
      new Date(a.created_at || a.published_at || 0).getTime() -
      new Date(b.created_at || b.published_at || 0).getTime()
    );
  });

  const kept = [];
  const keptSigs = [];
  const keptScores = [];
  const duplicateIds = [];
  const pairs = [];

  for (const row of ordered) {
    if (!row || row.id == null) continue;
    const sig = buildArticleDedupSignature(row);
    const score = scoreArticleQuality(row);

    let matchIdx = -1;
    for (let i = 0; i < keptSigs.length; i++) {
      if (areSignaturesDuplicates(sig, keptSigs[i])) {
        matchIdx = i;
        break;
      }
    }

    if (matchIdx === -1) {
      kept.push(row);
      keptSigs.push(sig);
      keptScores.push(score);
    } else {
      // Only replace keeper if the newer row is meaningfully higher quality (e.g. has verified photo while old lacks one)
      if (score >= keptScores[matchIdx] + 20) {
        duplicateIds.push(kept[matchIdx].id);
        pairs.push({
          keptId: row.id,
          keptTitle: row.title,
          removedId: kept[matchIdx].id,
          removedTitle: kept[matchIdx].title
        });
        kept[matchIdx] = row;
        keptSigs[matchIdx] = sig;
        keptScores[matchIdx] = score;
      } else {
        duplicateIds.push(row.id);
        pairs.push({
          keptId: kept[matchIdx].id,
          keptTitle: kept[matchIdx].title,
          removedId: row.id,
          removedTitle: row.title
        });
      }
    }
  }

  return { duplicateIds, pairs };
}
