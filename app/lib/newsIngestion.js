import Parser from "rss-parser";
import { classifyArticlesBatch, cleanSnippet } from "./classifier.js";
import {
  getSupabaseClient,
  saveIngestedArticles,
  fetchLatestArticles,
  updateArticleImageUrls,
  cleanupDuplicateArticlesInDb
} from "./supabase.js";
import { pickBestRssImage, enrichArticlesWithMetadataImages } from "./imageQuality.js";
import {
  normalizeCanonicalUrl,
  normalizeHeadlineForDedup,
  extractDedupTokens,
  buildArticleDedupSignature,
  areSignaturesDuplicates,
  stripPublisherSuffix
} from "./deduplication.js";

export const INGESTION_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ARTICLE_AGE_MS = 14 * 24 * 60 * 60 * 1000; // Ignore stale items older than 14 days
const MAX_ITEMS_PER_SOURCE = 10;
const MAX_NEW_ARTICLES_PER_RUN = 180;
const FEED_FETCH_TIMEOUT_MS = 8500;
const MIN_CRON_COOLDOWN_MS = 45 * 1000; // Prevent back-to-back overlapping cron triggers
const RATE_LIMIT_COOLDOWN_MS = 20 * 60 * 1000; // 20-minute polite backoff when an upstream host returns HTTP 429
const AGGREGATOR_STAGGER_MS = 900; // Polite delay between sequential requests to shared aggregator hosts
const MAX_AGGREGATORS_PER_RUN = 0; // Direct publisher feeds supply real photos, canonical URLs, and full summaries without Google News 429 stubs

// Direct publisher feeds are ordered before aggregator feeds so direct canonical URLs always win deduplication.
export const NEWS_SOURCES = [
  {
    id: "bbc-world",
    name: "BBC News",
    url: "https://feeds.bbci.co.uk/news/world/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-asia",
    name: "BBC Asia",
    url: "https://feeds.bbci.co.uk/news/world/asia/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-middle-east",
    name: "BBC Middle East",
    url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-europe",
    name: "BBC Europe",
    url: "https://feeds.bbci.co.uk/news/world/europe/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-us-canada",
    name: "BBC US & Canada",
    url: "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-uk",
    name: "BBC UK",
    url: "https://feeds.bbci.co.uk/news/uk/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-africa",
    name: "BBC Africa",
    url: "https://feeds.bbci.co.uk/news/world/africa/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-business",
    name: "BBC Business",
    url: "https://feeds.bbci.co.uk/news/business/rss.xml",
    aggregator: false
  },
  {
    id: "bbc-tech",
    name: "BBC Technology",
    url: "https://feeds.bbci.co.uk/news/technology/rss.xml",
    aggregator: false
  },
  {
    id: "al-jazeera",
    name: "Al Jazeera",
    url: "https://www.aljazeera.com/xml/rss/all.xml",
    aggregator: false
  },
  {
    id: "the-guardian",
    name: "The Guardian",
    url: "https://www.theguardian.com/world/rss",
    aggregator: false
  },
  {
    id: "france-24",
    name: "France 24",
    url: "https://www.france24.com/en/rss",
    aggregator: false
  },
  {
    id: "dw-news",
    name: "DW News",
    url: "https://rss.dw.com/xml/rss-en-world",
    aggregator: false
  },
  {
    id: "the-hindu-world",
    name: "The Hindu",
    url: "https://www.thehindu.com/news/international/feeder/default.rss",
    aggregator: false
  },
  {
    id: "the-hindu-national",
    name: "The Hindu India",
    url: "https://www.thehindu.com/news/national/feeder/default.rss",
    aggregator: false
  },
  {
    id: "euronews",
    name: "Euronews",
    url: "https://www.euronews.com/rss?level=theme&name=news",
    aggregator: false
  },
  {
    id: "npr-world",
    name: "NPR World",
    url: "https://feeds.npr.org/1004/rss.xml",
    aggregator: false
  },
  {
    id: "un-news",
    name: "UN News",
    url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml",
    aggregator: false
  },
  {
    id: "nyt-world",
    name: "The New York Times",
    url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml",
    aggregator: false
  },
  {
    id: "sky-news-world",
    name: "Sky News",
    url: "https://feeds.skynews.com/feeds/rss/world.xml",
    aggregator: false
  },
  {
    id: "cnbc-world",
    name: "CNBC World",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362",
    aggregator: false
  },
  {
    id: "cbc-world",
    name: "CBC News",
    url: "https://www.cbc.ca/webfeed/rss/rss-world",
    aggregator: false
  },
  {
    id: "cnn-world",
    name: "CNN World",
    url: "http://rss.cnn.com/rss/edition_world.rss",
    aggregator: false
  },
  {
    id: "nhk-world",
    name: "NHK World",
    url: "https://www3.nhk.or.jp/rss/news/cat0.xml",
    aggregator: false
  },
  {
    id: "dawn-pakistan",
    name: "Dawn",
    url: "https://www.dawn.com/feeds/home",
    aggregator: false
  },
  {
    id: "arab-news",
    name: "Arab News",
    url: "https://www.arabnews.com/rss.xml",
    aggregator: false
  },
  {
    id: "sbs-australia",
    name: "SBS News",
    url: "https://www.sbs.com.au/news/topic/world/feed",
    aggregator: false
  },
  {
    id: "korea-herald",
    name: "The Korea Herald",
    url: "https://www.koreaherald.com/common/rss_xml.php?ct=102",
    aggregator: false
  },
  {
    id: "daily-sabah",
    name: "Daily Sabah",
    url: "https://www.dailysabah.com/rssFeed/politics",
    aggregator: false
  },
  {
    id: "kathmandu-post",
    name: "The Kathmandu Post",
    url: "https://kathmandupost.com/rss",
    aggregator: false
  },
  {
    id: "daily-mirror-lk",
    name: "Daily Mirror Sri Lanka",
    url: "https://www.dailymirror.lk/RSS_Feeds/breaking-news",
    aggregator: false
  },
  {
    id: "ndtv-world",
    name: "NDTV World",
    url: "https://feeds.feedburner.com/ndtvnews-world-news",
    aggregator: false
  },
  {
    id: "ndtv-india",
    name: "NDTV India",
    url: "https://feeds.feedburner.com/ndtvnews-india-news",
    aggregator: false
  },
  {
    id: "toi-world",
    name: "The Times of India",
    url: "https://timesofindia.indiatimes.com/rssfeeds/296589292.cms",
    aggregator: false
  },
  {
    id: "toi-india",
    name: "The Times of India",
    url: "https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms",
    aggregator: false
  },
  {
    id: "ht-world",
    name: "Hindustan Times",
    url: "https://www.hindustantimes.com/feeds/rss/world-news/rssfeed.xml",
    aggregator: false
  },
  {
    id: "ht-india",
    name: "Hindustan Times",
    url: "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml",
    aggregator: false
  },
  {
    id: "the-diplomat",
    name: "The Diplomat",
    url: "https://thediplomat.com/feed/",
    aggregator: false
  },
  {
    id: "foreign-policy",
    name: "Foreign Policy",
    url: "https://foreignpolicy.com/feed/",
    aggregator: false
  },
  {
    id: "scmp-asia",
    name: "South China Morning Post",
    url: "https://www.scmp.com/rss/3/feed",
    aggregator: false
  },
  {
    id: "abc-australia-world",
    name: "ABC News Australia",
    url: "https://www.abc.net.au/news/feed/51120/rss.xml",
    aggregator: false
  },
  {
    id: "reuters-gnews",
    name: "Reuters",
    url: "https://news.google.com/rss/search?q=site:reuters.com/world&hl=en-US&gl=US&ceid=US:en",
    aggregator: true,
    defaultPublisher: "Reuters"
  },
  {
    id: "ap-gnews",
    name: "Associated Press",
    url: "https://news.google.com/rss/search?q=site:apnews.com+world+OR+diplomacy+OR+defense+OR+conflict&hl=en-US&gl=US&ceid=US:en",
    aggregator: true,
    defaultPublisher: "Associated Press"
  },
  {
    id: "google-news-world",
    name: "Google News World",
    url: "https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-US&gl=US&ceid=US:en",
    aggregator: true,
    defaultPublisher: "Google News"
  },
  {
    id: "google-news-geopolitics",
    name: "Google News Geopolitics",
    url: "https://news.google.com/rss/search?q=geopolitics+OR+BRICS+OR+sanctions+OR+diplomacy+OR+defense+OR+India+China+Pakistan+Iran+Israel+Ukraine&hl=en-IN&gl=IN&ceid=IN:en",
    aggregator: true,
    defaultPublisher: "Google News"
  }
];

export function canonicalizeUrl(rawUrl) {
  return normalizeCanonicalUrl(rawUrl);
}

export function normalizeHeadlineFingerprint(title = "") {
  return normalizeHeadlineForDedup(title).slice(0, 110);
}

export function tokenizeHeadline(title = "") {
  return extractDedupTokens(title);
}

export function isNearDuplicateHeadline(title, existingTokenSets) {
  const sig = buildArticleDedupSignature({ title });
  if (sig.tokens.size < 3) return false;
  for (const prev of existingTokenSets) {
    if (!prev) continue;
    // Support both Set<string> (legacy callers) and full dedup signatures
    if (prev instanceof Set) {
      if (prev.size < 3) continue;
      let shared = 0;
      for (const t of sig.tokens) {
        if (prev.has(t)) shared++;
      }
      if (shared < 4) continue;
      const minSize = Math.min(sig.tokens.size, prev.size);
      const union = sig.tokens.size + prev.size - shared;
      if ((union > 0 && shared / union >= 0.56) || (minSize > 0 && shared / minSize >= 0.78)) {
        return true;
      }
    } else if (areSignaturesDuplicates(sig, prev)) {
      return true;
    }
  }
  return false;
}

function extractImageUrl(item) {
  return pickBestRssImage(item);
}

function parsePublisherAndTitle(item, source) {
  const rawTitle = String(item.title || "").replace(/\s+/g, " ").trim();
  if (!source.aggregator) {
    return {
      title: stripPublisherSuffix(rawTitle),
      publisher: source.name
    };
  }

  let publisher =
    (typeof item.sourceTag === "string" ? item.sourceTag : item.sourceTag?._) ||
    source.defaultPublisher ||
    source.name;

  publisher = String(publisher || source.name).trim();

  // Google News RSS titles commonly append " - Publisher Name" at the end
  let cleanTitle = rawTitle;
  const dashIdx = rawTitle.lastIndexOf(" - ");
  if (dashIdx > 20) {
    const suffix = rawTitle.slice(dashIdx + 3).trim();
    if (suffix.length >= 2 && suffix.length <= 45) {
      if (!item.sourceTag) {
        publisher = suffix;
      }
      cleanTitle = rawTitle.slice(0, dashIdx).trim();
    }
  }

  return {
    title: stripPublisherSuffix(cleanTitle || rawTitle),
    publisher: publisher || source.name
  };
}

function parseValidPublishedAt(item) {
  const raw = item.isoDate || item.pubDate || item.dcDate;
  if (!raw) return null;
  const date = new Date(raw);
  const ts = date.getTime();
  if (!Number.isFinite(ts)) return null;

  const now = Date.now();
  // Reject stale articles (> 14 days) or nonsensical future dates (> 24h ahead)
  if (now - ts > MAX_ARTICLE_AGE_MS || ts - now > 24 * 60 * 60 * 1000) {
    return null;
  }

  return date.toISOString();
}

export function createRssParser() {
  return new Parser({
    timeout: 9000,
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; GeopoliticInBot/2.0; +https://geopolitic.in)",
      Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
    },
    customFields: {
      item: [
        ["media:thumbnail", "mediaThumb", { keepArray: true }],
        ["media:content", "mediaContent", { keepArray: true }],
        ["media:group", "mediaGroup"],
        ["content:encoded", "contentEncoded"],
        ["enclosure", "enclosure"],
        ["source", "sourceTag"],
        ["dc:date", "dcDate"]
      ]
    }
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, ms, label) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

function getSourceHost(rawUrl) {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return "unknown";
  }
}

function isRateLimitError(errMessage = "") {
  const msg = String(errMessage || "");
  return /\b429\b|too many requests|rate.?limit/i.test(msg);
}

async function fetchFeedWithRetry(parser, source, maxAttempts = 2) {
  let lastError = null;
  let rateLimited = false;
  let attempts = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attempts = attempt;
    try {
      const feed = await withTimeout(
        parser.parseURL(source.url),
        FEED_FETCH_TIMEOUT_MS,
        source.name
      );
      return {
        ok: true,
        items: Array.isArray(feed?.items) ? feed.items : [],
        attempts,
        rateLimited: false
      };
    } catch (err) {
      lastError = err?.message || String(err);
      // Never hammer a rate-limited host with immediate retries
      if (isRateLimitError(lastError)) {
        rateLimited = true;
        break;
      }
      if (attempt < maxAttempts) {
        await sleep(500 * Math.pow(2, attempt - 1));
      }
    }
  }
  return {
    ok: false,
    items: [],
    attempts,
    rateLimited,
    error: lastError || "Unknown RSS error"
  };
}

function getIngestionState() {
  if (!globalThis.__geopoliticIngestionState) {
    globalThis.__geopoliticIngestionState = {
      isRunning: false,
      activePromise: null,
      schedulerStarted: false,
      timerId: null,
      lastRunAt: null,
      lastSuccessAt: null,
      nextRunAt: null,
      lastSummary: null,
      runCount: 0,
      hostCooldownUntil: {},
      aggregatorCursor: 0,
      dbDedupCleaned: false
    };
  }
  if (!globalThis.__geopoliticIngestionState.hostCooldownUntil) {
    globalThis.__geopoliticIngestionState.hostCooldownUntil = {};
  }
  if (typeof globalThis.__geopoliticIngestionState.aggregatorCursor !== "number") {
    globalThis.__geopoliticIngestionState.aggregatorCursor = 0;
  }
  return globalThis.__geopoliticIngestionState;
}

export function getIngestionStatus() {
  const state = getIngestionState();
  return {
    isRunning: state.isRunning,
    schedulerStarted: state.schedulerStarted,
    intervalMs: INGESTION_INTERVAL_MS,
    lastRunAt: state.lastRunAt,
    lastSuccessAt: state.lastSuccessAt,
    nextRunAt: state.nextRunAt,
    runCount: state.runCount,
    lastSummary: state.lastSummary
  };
}

export async function waitForInitialIngestion() {
  const state = getIngestionState();
  if (state.activePromise) {
    try {
      await state.activePromise;
    } catch {
      // handled internally
    }
  }
}

export async function runNewsIngestion({
  trigger = "manual",
  skipIfRunning = false,
  force = false
} = {}) {
  const state = getIngestionState();

  if (state.isRunning && state.activePromise) {
    if (skipIfRunning) {
      return {
        status: "ok",
        skipped: true,
        reason: "already-running",
        trigger,
        startedAt: state.lastRunAt,
        finishedAt: new Date().toISOString(),
        nextScheduledRunAt: state.nextRunAt,
        newArticlesInserted: 0,
        duplicatesSkipped: 0
      };
    }
    return state.activePromise;
  }

  // Prevent accidental rapid duplicate cron invocations within cooldown window
  if (!force && skipIfRunning && state.lastSuccessAt) {
    const elapsedMs = Date.now() - new Date(state.lastSuccessAt).getTime();
    if (Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < MIN_CRON_COOLDOWN_MS) {
      return {
        status: "ok",
        skipped: true,
        reason: "cooldown-active",
        cooldownRemainingSeconds: Math.ceil((MIN_CRON_COOLDOWN_MS - elapsedMs) / 1000),
        trigger,
        lastSuccessAt: state.lastSuccessAt,
        nextScheduledRunAt: state.nextRunAt,
        newArticlesInserted: 0,
        duplicatesSkipped: 0
      };
    }
  }

  const runPromise = (async () => {
    state.isRunning = true;
    const startedAt = new Date().toISOString();

    try {
      const supabase = getSupabaseClient({ serviceRole: true });
      const parser = createRssParser();

      // Load existing URLs and recent article signatures for exact + syndicated duplicate prevention
      const existingCanonical = new Set();
      const existingSourceUrls = new Set();
      const existingFingerprints = new Set();
      const existingSignatures = [];

      const { data: recentRows, error: recentErr } = await supabase
        .from("articles")
        .select("id, canonical_url, source_url, title, published_at, created_at")
        .order("created_at", { ascending: false })
        .limit(450);

      if (!recentErr && Array.isArray(recentRows)) {
        for (const r of recentRows) {
          const sig = buildArticleDedupSignature(r);
          existingSignatures.push(sig);
          if (sig.canonicalUrl) existingCanonical.add(sig.canonicalUrl);
          if (r.source_url) existingSourceUrls.add(r.source_url);
          if (sig.normalizedTitle) existingFingerprints.add(sig.normalizedTitle.slice(0, 110));
        }
      } else if (recentErr) {
        // Fallback query if canonical_url column doesn't exist yet on user's Supabase table
        const { data: fallbackRows } = await supabase
          .from("articles")
          .select("id, source_url, title, created_at")
          .order("created_at", { ascending: false })
          .limit(450);
        for (const r of fallbackRows || []) {
          const sig = buildArticleDedupSignature(r);
          existingSignatures.push(sig);
          if (sig.canonicalUrl) existingCanonical.add(sig.canonicalUrl);
          if (r.source_url) existingSourceUrls.add(r.source_url);
          if (sig.normalizedTitle) existingFingerprints.add(sig.normalizedTitle.slice(0, 110));
        }
      }

      // Fetch direct publisher feeds concurrently (distinct domains), then politely stagger rotated aggregator feeds
      const directSources = NEWS_SOURCES.filter((s) => !s.aggregator);
      const aggregatorSources = NEWS_SOURCES.filter((s) => s.aggregator);

      const rotatedAggregators = [];
      if (aggregatorSources.length > 0) {
        const count = Math.min(MAX_AGGREGATORS_PER_RUN, aggregatorSources.length);
        for (let i = 0; i < count; i++) {
          const idx = (state.aggregatorCursor + i) % aggregatorSources.length;
          rotatedAggregators.push(aggregatorSources[idx]);
        }
        state.aggregatorCursor =
          (state.aggregatorCursor + count) % aggregatorSources.length;
      }

      const fetchWithHostCooldown = async (source, retries) => {
        const host = getSourceHost(source.url);
        const cooldownUntil = state.hostCooldownUntil[host] || 0;
        if (cooldownUntil > Date.now()) {
          return {
            source,
            result: {
              ok: false,
              items: [],
              attempts: 0,
              rateLimited: true,
              skippedCooldown: true,
              error: `Skipped during polite rate-limit cooldown (${host})`
            }
          };
        }

        const result = await fetchFeedWithRetry(parser, source, retries);
        if (result.rateLimited) {
          state.hostCooldownUntil[host] = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        }
        return { source, result };
      };

      const directSettled = await Promise.all(
        directSources.map((source) => fetchWithHostCooldown(source, 2))
      );

      // Sequential polite fetch for shared aggregator host (news.google.com) to avoid HTTP 429 bursts
      const aggregatorSettled = [];
      for (let i = 0; i < rotatedAggregators.length; i++) {
        if (i > 0) {
          await sleep(AGGREGATOR_STAGGER_MS);
        }
        const entry = await fetchWithHostCooldown(rotatedAggregators[i], 1);
        aggregatorSettled.push(entry);
        // Stop remaining requests to the same host immediately if 429 occurred
        if (entry.result.rateLimited) {
          break;
        }
      }

      const settled = [...directSettled, ...aggregatorSettled];

      const sourceTelemetry = [];
      const candidates = [];
      let totalFetched = 0;
      let duplicatesSkipped = 0;
      let staleOrInvalidSkipped = 0;

      for (const { source, result } of settled) {
        const stats = {
          id: source.id,
          name: source.name,
          ok: result.ok,
          attempts: result.attempts,
          fetched: result.items.length,
          queued: 0,
          duplicatesSkipped: 0,
          rateLimited: Boolean(result.rateLimited),
          error: result.error || null
        };

        if (!result.ok) {
          if (result.rateLimited) {
            if (!result.skippedCooldown) {
              console.log(
                `[Ingestion] Rate-limit backoff applied for ${source.name} (${RATE_LIMIT_COOLDOWN_MS / 60000}m cooldown).`
              );
            }
          } else {
            console.log(`[Ingestion] Source temporarily unreachable (${source.name}): ${result.error}`);
          }
          sourceTelemetry.push(stats);
          continue;
        }

        totalFetched += result.items.length;

        // Sort source items newest-first before taking slice
        const sortedItems = [...result.items].sort((a, b) => {
          const ta = new Date(a.isoDate || a.pubDate || 0).getTime() || 0;
          const tb = new Date(b.isoDate || b.pubDate || 0).getTime() || 0;
          return tb - ta;
        });

        for (const item of sortedItems.slice(0, MAX_ITEMS_PER_SOURCE)) {
          const canonicalUrl = canonicalizeUrl(item.link || item.guid);
          const publishedAt = parseValidPublishedAt(item);
          if (!canonicalUrl || !publishedAt) {
            staleOrInvalidSkipped++;
            continue;
          }

          const { title, publisher } = parsePublisherAndTitle(item, source);
          if (!title || title.length < 12) {
            staleOrInvalidSkipped++;
            continue;
          }

          const candidateSig = buildArticleDedupSignature({
            title,
            canonical_url: canonicalUrl,
            source_url: item.link || canonicalUrl,
            published_at: publishedAt
          });
          const fp = candidateSig.normalizedTitle.slice(0, 110);
          if (
            existingCanonical.has(canonicalUrl) ||
            existingSourceUrls.has(item.link) ||
            (fp && existingFingerprints.has(fp)) ||
            existingSignatures.some((prevSig) => areSignaturesDuplicates(candidateSig, prevSig))
          ) {
            duplicatesSkipped++;
            stats.duplicatesSkipped++;
            continue;
          }

          existingCanonical.add(canonicalUrl);
          if (item.link) existingSourceUrls.add(item.link);
          if (fp) existingFingerprints.add(fp);
          existingSignatures.push(candidateSig);

          candidates.push({
            title,
            source_name: publisher,
            source_url: canonicalUrl,
            canonical_url: canonicalUrl,
            published_at: publishedAt,
            image_url: extractImageUrl(item),
            rawSummary: cleanSnippet(item.contentSnippet || item.summary || item.content || "", title),
            ingestion_source: source.id
          });

          stats.queued++;
          if (candidates.length >= MAX_NEW_ARTICLES_PER_RUN) break;
        }

        sourceTelemetry.push(stats);
      }

      // Classify candidate batch (Gemini AI when configured, deterministic fallback otherwise)
      const classifications = await classifyArticlesBatch(candidates);

      const rowsToInsert = [];
      let nonGeopoliticsSkipped = 0;

      for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        const cls = classifications[i];

        if (!cls || !cls.is_geopolitics) {
          nonGeopoliticsSkipped++;
          continue;
        }

        rowsToInsert.push({
          title: candidate.title, // Strictly preserve original publisher headline
          summary: cls.summary || candidate.rawSummary,
          takeaways: Array.isArray(cls.takeaways) ? cls.takeaways : [],
          category: cls.category || "Geopolitics",
          theater: cls.theater || "GLOBAL",
          region: cls.region || "Global",
          priority: cls.priority || "standard",
          primary_country: cls.primary_country || null,
          countries: Array.isArray(cls.countries) ? cls.countries : [],
          is_exclusive: false,
          image_url: candidate.image_url,
          source_name: candidate.source_name, // Preserve actual publisher name
          source_url: candidate.source_url,
          canonical_url: candidate.canonical_url,
          published_at: candidate.published_at, // Preserve genuine publication timestamp
          ingestion_source: candidate.ingestion_source
        });
      }

      // Enrich articles lacking RSS images or non-duplicate summaries with genuine publisher metadata (og:image / og:description / JSON-LD)
      if (rowsToInsert.length > 0) {
        await enrichArticlesWithMetadataImages(rowsToInsert, {
          maxToEnrich: 55,
          concurrency: 8,
          timeoutMs: 4000,
          enrichText: true
        });
      }

      // Save newest-first
      rowsToInsert.sort(
        (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
      );

      const saveResult = await saveIngestedArticles(supabase, rowsToInsert);
      duplicatesSkipped += saveResult.duplicatesSkipped || 0;

      // One-time safe DB duplicate sweep per server lifecycle (preserves richest canonical copy of every story)
      if (!state.dbDedupCleaned && !supabase.__isFallback) {
        state.dbDedupCleaned = true;
        cleanupDuplicateArticlesInDb(supabase, { dryRun: false, limit: 800 })
          .then((res) => {
            if (res?.removed > 0) {
              console.log(
                `[Ingestion] Safe DB dedup cleanup removed ${res.removed} redundant duplicate rows (scanned ${res.scanned}).`
              );
            }
          })
          .catch(() => {});
      }

      // Non-blocking background backfill for any existing recent articles still missing image_url
      Promise.resolve()
        .then(async () => {
          const recentExisting = await fetchLatestArticles({ limit: 80 });
          const missingExisting = recentExisting.filter((a) => !a.image_url);
          if (missingExisting.length > 0) {
            const backfilled = await enrichArticlesWithMetadataImages(missingExisting, {
              maxToEnrich: 16,
              concurrency: 6,
              timeoutMs: 3000
            });
            if (backfilled.length > 0) {
              await updateArticleImageUrls(supabase, backfilled);
            }
          }
        })
        .catch(() => {});

      const finishedAt = new Date().toISOString();
      state.lastRunAt = finishedAt;
      state.lastSuccessAt = finishedAt;
      state.nextRunAt = new Date(Date.now() + INGESTION_INTERVAL_MS).toISOString();
      state.runCount += 1;

      const summary = {
        status: "ok",
        trigger,
        startedAt,
        finishedAt,
        nextScheduledRunAt: state.nextRunAt,
        sourcesTotal: NEWS_SOURCES.length,
        sourcesSucceeded: sourceTelemetry.filter((s) => s.ok).length,
        sourcesFailed: sourceTelemetry.filter((s) => !s.ok).length,
        totalFetched,
        candidatesEvaluated: candidates.length,
        duplicatesSkipped,
        staleOrInvalidSkipped,
        nonGeopoliticsSkipped,
        newArticlesInserted: saveResult.inserted,
        saveErrors: saveResult.errors,
        sources: sourceTelemetry
      };

      state.lastSummary = summary;
      console.log(
        `[Ingestion] Run #${state.runCount} (${trigger}): ${summary.sourcesSucceeded}/${summary.sourcesTotal} sources OK, ${summary.newArticlesInserted} inserted, ${summary.duplicatesSkipped} duplicates skipped.`
      );
      return summary;
    } catch (err) {
      const finishedAt = new Date().toISOString();
      state.lastRunAt = finishedAt;
      state.nextRunAt = new Date(Date.now() + INGESTION_INTERVAL_MS).toISOString();
      console.error("[Ingestion] Fatal run error:", err?.message || err);
      return {
        status: "error",
        trigger,
        startedAt,
        finishedAt,
        error: err?.message || "Ingestion failed"
      };
    } finally {
      state.isRunning = false;
      state.activePromise = null;
    }
  })();

  state.activePromise = runPromise;
  return runPromise;
}

/**
 * Starts the server-side 5-minute news ingestion scheduler on persistent Node.js runtimes.
 * On Vercel serverless deployments, Cloudflare Workers Cron Triggers invoke `/api/fetch-news`
 * every 5 minutes instead of relying on in-memory timers.
 */
export function startNewsScheduler() {
  const state = getIngestionState();
  if (state.schedulerStarted) {
    return state;
  }

  // On Vercel serverless functions, Cloudflare Workers handles the 5-minute cron trigger
  if (process.env.VERCEL === "1") {
    state.nextRunAt = new Date(Date.now() + INGESTION_INTERVAL_MS).toISOString();
    return state;
  }

  state.schedulerStarted = true;
  state.nextRunAt = new Date(Date.now() + INGESTION_INTERVAL_MS).toISOString();

  console.log(
    `[Ingestion] Server-side 5-minute news scheduler started (interval: ${INGESTION_INTERVAL_MS / 1000}s).`
  );

  // Trigger initial boot ingestion immediately (non-blocking)
  runNewsIngestion({ trigger: "server-boot" }).catch((err) => {
    console.error("[Ingestion] Initial boot run failed:", err?.message || err);
  });

  // Schedule recurring ingestion every 5 minutes regardless of visitor traffic
  const timer = setInterval(() => {
    runNewsIngestion({ trigger: "server-scheduler-5m", skipIfRunning: true }).catch((err) => {
      console.error("[Ingestion] Scheduled 5-minute run failed:", err?.message || err);
    });
  }, INGESTION_INTERVAL_MS);

  if (typeof timer.unref === "function") {
    timer.unref();
  }

  state.timerId = timer;
  return state;
}

/**
 * Self-healing freshness guard: ensures the site never serves stale news (> 5 minutes old)
 * even in serverless environments or if an external cron trigger was missed.
 * Respects cooldown & single-flight locks so repeated user clicks never spam upstream feeds.
 */
export async function ensureFreshNews({
  latestRecordTs = null,
  force = false,
  background = false,
  trigger = "auto-freshness-check"
} = {}) {
  const state = getIngestionState();

  if (state.isRunning && state.activePromise) {
    if (force) {
      try {
        await state.activePromise;
      } catch {
        // handled inside runNewsIngestion
      }
    }
    return { triggered: false, reason: "already-running" };
  }

  const now = Date.now();
  const lastSuccessMs = state.lastSuccessAt ? new Date(state.lastSuccessAt).getTime() : 0;
  const latestRecordMs = latestRecordTs ? new Date(latestRecordTs).getTime() : 0;
  const effectiveLatestMs = Math.max(
    Number.isFinite(lastSuccessMs) ? lastSuccessMs : 0,
    Number.isFinite(latestRecordMs) ? latestRecordMs : 0
  );
  const ageMs = effectiveLatestMs > 0 ? now - effectiveLatestMs : Infinity;

  if (force) {
    const elapsedSinceRun = lastSuccessMs > 0 ? now - lastSuccessMs : Infinity;
    if (elapsedSinceRun < MIN_CRON_COOLDOWN_MS) {
      return {
        triggered: false,
        reason: "cooldown-active",
        cooldownRemainingSeconds: Math.ceil((MIN_CRON_COOLDOWN_MS - elapsedSinceRun) / 1000)
      };
    }
    const summary = await runNewsIngestion({ trigger, skipIfRunning: true, force: false });
    return { triggered: true, summary };
  }

  if (ageMs >= INGESTION_INTERVAL_MS) {
    if (background) {
      runNewsIngestion({ trigger, skipIfRunning: true, force: false }).catch((err) => {
        console.error("[Ingestion] Background freshness refresh failed:", err?.message || err);
      });
      return { triggered: false, backgroundStarted: true, reason: "background-refresh" };
    }
    const summary = await runNewsIngestion({ trigger, skipIfRunning: true, force: false });
    return { triggered: true, summary };
  }

  return { triggered: false, reason: "fresh" };
}
