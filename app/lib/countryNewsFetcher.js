import {
  createRssParser,
  canonicalizeUrl,
  normalizeHeadlineFingerprint,
  tokenizeHeadline,
  isNearDuplicateHeadline
} from "./newsIngestion.js";
import {
  buildArticleDedupSignature,
  areSignaturesDuplicates
} from "./deduplication.js";
import { classifyDeterministic, cleanSnippet } from "./classifier.js";
import { getSupabaseClient, fetchLatestArticles, saveIngestedArticles } from "./supabase.js";
import { getCountryProfile, articleMatchesCountry } from "./countries.js";
import { pickBestRssImage, enrichArticlesWithMetadataImages } from "./imageQuality.js";

const COUNTRY_FETCH_TTL_MS = 5 * 60 * 1000; // Refresh per-country targeted feeds at most every 5 minutes
const COUNTRY_FEED_TIMEOUT_MS = 7500;
const TARGET_MIN_COUNTRY_ARTICLES = 14;
const MAX_ITEMS_PER_COUNTRY_FEED = 12;
const MAX_NEW_PER_COUNTRY_RUN = 24;
const RATE_LIMIT_COOLDOWN_MS = 20 * 60 * 1000;

// Verified direct regional/national feeds (all verified HTTP 200 with direct URLs & photos)
const COUNTRY_DIRECT_FEEDS = {
  India: [
    { id: "ndtv-india", name: "NDTV India", url: "https://feeds.feedburner.com/ndtvnews-india-news", domesticCountry: "India" },
    { id: "ht-india", name: "Hindustan Times", url: "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml", domesticCountry: "India" },
    { id: "toi-india", name: "The Times of India", url: "https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms", domesticCountry: "India" },
    { id: "the-hindu-national", name: "The Hindu", url: "https://www.thehindu.com/news/national/feeder/default.rss", domesticCountry: "India" },
    { id: "bbc-asia", name: "BBC Asia", url: "https://feeds.bbci.co.uk/news/world/asia/rss.xml" }
  ],
  China: [
    { id: "scmp-asia", name: "South China Morning Post", url: "https://www.scmp.com/rss/3/feed" },
    { id: "the-diplomat", name: "The Diplomat", url: "https://thediplomat.com/feed/" },
    { id: "bbc-asia", name: "BBC Asia", url: "https://feeds.bbci.co.uk/news/world/asia/rss.xml" }
  ],
  Taiwan: [
    { id: "scmp-asia", name: "South China Morning Post", url: "https://www.scmp.com/rss/3/feed" },
    { id: "the-diplomat", name: "The Diplomat", url: "https://thediplomat.com/feed/" }
  ],
  Pakistan: [
    { id: "dawn-pakistan", name: "Dawn", url: "https://www.dawn.com/feeds/home", domesticCountry: "Pakistan" },
    { id: "bbc-asia", name: "BBC Asia", url: "https://feeds.bbci.co.uk/news/world/asia/rss.xml" }
  ],
  Nepal: [
    { id: "kathmandu-post", name: "The Kathmandu Post", url: "https://kathmandupost.com/rss", domesticCountry: "Nepal" }
  ],
  "Sri Lanka": [
    { id: "daily-mirror-lk", name: "Daily Mirror Sri Lanka", url: "https://www.dailymirror.lk/RSS_Feeds/breaking-news", domesticCountry: "Sri Lanka" }
  ],
  Japan: [
    { id: "nhk-world", name: "NHK World", url: "https://www3.nhk.or.jp/rss/news/cat0.xml", domesticCountry: "Japan" },
    { id: "the-diplomat", name: "The Diplomat", url: "https://thediplomat.com/feed/" }
  ],
  "South Korea": [
    { id: "korea-herald", name: "The Korea Herald", url: "https://www.koreaherald.com/common/rss_xml.php?ct=102", domesticCountry: "South Korea" },
    { id: "the-diplomat", name: "The Diplomat", url: "https://thediplomat.com/feed/" }
  ],
  "North Korea": [
    { id: "korea-herald", name: "The Korea Herald", url: "https://www.koreaherald.com/common/rss_xml.php?ct=102" },
    { id: "nhk-world", name: "NHK World", url: "https://www3.nhk.or.jp/rss/news/cat0.xml" }
  ],
  Turkey: [
    { id: "daily-sabah", name: "Daily Sabah", url: "https://www.dailysabah.com/rssFeed/politics", domesticCountry: "Turkey" }
  ],
  "Saudi Arabia": [
    { id: "arab-news", name: "Arab News", url: "https://www.arabnews.com/rss.xml" },
    { id: "bbc-middle-east", name: "BBC Middle East", url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml" }
  ],
  UAE: [
    { id: "arab-news", name: "Arab News", url: "https://www.arabnews.com/rss.xml" },
    { id: "bbc-middle-east", name: "BBC Middle East", url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml" }
  ],
  Israel: [
    { id: "bbc-middle-east", name: "BBC Middle East", url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml" },
    { id: "al-jazeera", name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" }
  ],
  Iran: [
    { id: "bbc-middle-east", name: "BBC Middle East", url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml" },
    { id: "al-jazeera", name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" }
  ],
  Russia: [
    { id: "bbc-europe", name: "BBC Europe", url: "https://feeds.bbci.co.uk/news/world/europe/rss.xml" },
    { id: "foreign-policy", name: "Foreign Policy", url: "https://foreignpolicy.com/feed/" }
  ],
  Ukraine: [
    { id: "bbc-europe", name: "BBC Europe", url: "https://feeds.bbci.co.uk/news/world/europe/rss.xml" },
    { id: "euronews", name: "Euronews", url: "https://www.euronews.com/rss?level=theme&name=news" }
  ],
  "United Kingdom": [
    { id: "bbc-uk", name: "BBC UK", url: "https://feeds.bbci.co.uk/news/uk/rss.xml", domesticCountry: "United Kingdom" },
    { id: "sky-news-world", name: "Sky News", url: "https://feeds.skynews.com/feeds/rss/world.xml" }
  ],
  USA: [
    { id: "bbc-us-canada", name: "BBC US & Canada", url: "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml" },
    { id: "npr-world", name: "NPR World", url: "https://feeds.npr.org/1004/rss.xml" },
    { id: "foreign-policy", name: "Foreign Policy", url: "https://foreignpolicy.com/feed/" }
  ],
  Canada: [
    { id: "cbc-world", name: "CBC News", url: "https://www.cbc.ca/webfeed/rss/rss-world" },
    { id: "bbc-us-canada", name: "BBC US & Canada", url: "https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml" }
  ],
  Australia: [
    { id: "abc-australia-world", name: "ABC News Australia", url: "https://www.abc.net.au/news/feed/51120/rss.xml" },
    { id: "sbs-australia", name: "SBS News", url: "https://www.sbs.com.au/news/topic/world/feed" }
  ],
  France: [
    { id: "france-24", name: "France 24", url: "https://www.france24.com/en/rss" },
    { id: "bbc-europe", name: "BBC Europe", url: "https://feeds.bbci.co.uk/news/world/europe/rss.xml" }
  ],
  Germany: [
    { id: "dw-news", name: "DW News", url: "https://rss.dw.com/xml/rss-en-world" },
    { id: "bbc-europe", name: "BBC Europe", url: "https://feeds.bbci.co.uk/news/world/europe/rss.xml" }
  ],
  "South Africa": [
    { id: "bbc-africa", name: "BBC Africa", url: "https://feeds.bbci.co.uk/news/world/africa/rss.xml" }
  ]
};

function getCountryCache() {
  if (!globalThis.__geopoliticCountryFetchCache) {
    globalThis.__geopoliticCountryFetchCache = new Map();
  }
  return globalThis.__geopoliticCountryFetchCache;
}

function getHostCooldownMap() {
  if (!globalThis.__geopoliticIngestionState) {
    globalThis.__geopoliticIngestionState = { hostCooldownUntil: {} };
  }
  if (!globalThis.__geopoliticIngestionState.hostCooldownUntil) {
    globalThis.__geopoliticIngestionState.hostCooldownUntil = {};
  }
  return globalThis.__geopoliticIngestionState.hostCooldownUntil;
}

function withTimeout(promise, ms, label) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

function parsePublisherAndTitle(item, source) {
  const rawTitle = String(item.title || "").replace(/\s+/g, " ").trim();
  if (!source.aggregator) {
    return { title: rawTitle, publisher: source.name };
  }

  let publisher =
    (typeof item.sourceTag === "string" ? item.sourceTag : item.sourceTag?._) ||
    source.name;
  publisher = String(publisher || source.name).trim();

  let cleanTitle = rawTitle;
  const dashIdx = rawTitle.lastIndexOf(" - ");
  if (dashIdx > 20) {
    const suffix = rawTitle.slice(dashIdx + 3).trim();
    if (suffix.length >= 2 && suffix.length <= 45) {
      if (!item.sourceTag) publisher = suffix;
      cleanTitle = rawTitle.slice(0, dashIdx).trim();
    }
  }

  return { title: cleanTitle || rawTitle, publisher: publisher || source.name };
}

function extractImageUrl(item) {
  return pickBestRssImage(item);
}

function parsePublishedAt(item) {
  const raw = item.isoDate || item.pubDate || item.dcDate;
  if (!raw) return null;
  const d = new Date(raw);
  const ts = d.getTime();
  if (!Number.isFinite(ts)) return null;
  const now = Date.now();
  if (now - ts > 14 * 24 * 60 * 60 * 1000 || ts - now > 24 * 60 * 60 * 1000) {
    return null;
  }
  return d.toISOString();
}

function buildCountrySearchSource(profile) {
  const capitalClause =
    profile.capital && profile.capital !== "—" && profile.capital.toLowerCase() !== profile.name.toLowerCase()
      ? ` OR "${profile.capital}"`
      : "";
  const query = `("${profile.name}"${capitalClause}) (politics OR government OR economy OR defence OR defense OR diplomacy OR security OR trade OR parliament)`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
  return {
    id: `country-search-${profile.slug}`,
    name: "Google News",
    url,
    aggregator: true
  };
}

/**
 * Ensures dedicated, strictly relevant multi-source coverage for a requested country.
 * Uses direct country/regional RSS feeds plus a polite rate-limited targeted RSS query
 * when stored articles for that nation are sparse (< 14). Runs strictly deterministic
 * classification so zero extra Gemini API quota is consumed.
 */
export async function ensureCountryCoverage(countryInput, { force = false } = {}) {
  const profile = getCountryProfile(countryInput);
  if (!profile) {
    return { fetched: false, inserted: 0, reason: "unknown-country" };
  }

  const cache = getCountryCache();
  const entry = cache.get(profile.name) || { lastFetchedAt: 0, inFlightPromise: null };

  if (entry.inFlightPromise) {
    return entry.inFlightPromise;
  }

  const now = Date.now();
  const existingCountryArticles = await fetchLatestArticles({
    limit: 30,
    country: profile.name
  });

  if (
    !force &&
    entry.lastFetchedAt > 0 &&
    now - entry.lastFetchedAt < COUNTRY_FETCH_TTL_MS &&
    existingCountryArticles.length >= 6
  ) {
    return {
      fetched: false,
      inserted: 0,
      existingCount: existingCountryArticles.length,
      reason: "cache-fresh"
    };
  }

  if (!force && existingCountryArticles.length >= TARGET_MIN_COUNTRY_ARTICLES) {
    entry.lastFetchedAt = now;
    cache.set(profile.name, entry);
    return {
      fetched: false,
      inserted: 0,
      existingCount: existingCountryArticles.length,
      reason: "sufficient-coverage"
    };
  }

  const promise = (async () => {
    try {
      const parser = createRssParser();
      const supabase = getSupabaseClient({ serviceRole: true });
      const cooldownMap = getHostCooldownMap();

      const sourcesToFetch = [...(COUNTRY_DIRECT_FEEDS[profile.name] || [])];
      // Use Google News search ONLY as a last resort when a nation has zero direct feeds AND zero existing coverage
      const gnewsCooldownUntil = cooldownMap["news.google.com"] || 0;
      if (
        sourcesToFetch.length === 0 &&
        existingCountryArticles.length === 0 &&
        gnewsCooldownUntil <= Date.now()
      ) {
        sourcesToFetch.push(buildCountrySearchSource(profile));
      }

      if (sourcesToFetch.length === 0) {
        entry.lastFetchedAt = Date.now();
        return { fetched: false, inserted: 0, reason: "no-available-sources" };
      }

      // Build fast dedup lookup from recent stored articles
      const existingCanonical = new Set();
      const existingFingerprints = new Set();
      const existingSignatures = [];
      const recentStored = await fetchLatestArticles({ limit: 300 });
      for (const r of recentStored) {
        const sig = buildArticleDedupSignature(r);
        existingSignatures.push(sig);
        if (sig.canonicalUrl) existingCanonical.add(sig.canonicalUrl);
        if (sig.normalizedTitle) existingFingerprints.add(sig.normalizedTitle.slice(0, 110));
      }

      const settled = await Promise.all(
        sourcesToFetch.map(async (source) => {
          try {
            const feed = await withTimeout(
              parser.parseURL(source.url),
              COUNTRY_FEED_TIMEOUT_MS,
              source.name
            );
            return { source, ok: true, items: Array.isArray(feed?.items) ? feed.items : [] };
          } catch (err) {
            const msg = String(err?.message || err || "");
            if (/\b429\b|too many requests|rate.?limit/i.test(msg)) {
              try {
                const host = new URL(source.url).hostname.toLowerCase();
                cooldownMap[host] = Date.now() + RATE_LIMIT_COOLDOWN_MS;
              } catch {
                // ignore
              }
            }
            return { source, ok: false, items: [] };
          }
        })
      );

      const rowsToInsert = [];

      for (const { source, ok, items } of settled) {
        if (!ok || items.length === 0) continue;

        const sorted = [...items].sort((a, b) => {
          const ta = new Date(a.isoDate || a.pubDate || 0).getTime() || 0;
          const tb = new Date(b.isoDate || b.pubDate || 0).getTime() || 0;
          return tb - ta;
        });

        for (const item of sorted.slice(0, MAX_ITEMS_PER_COUNTRY_FEED)) {
          const canonicalUrl = canonicalizeUrl(item.link || item.guid);
          const publishedAt = parsePublishedAt(item);
          if (!canonicalUrl || !publishedAt) continue;

          const { title, publisher } = parsePublisherAndTitle(item, source);
          if (!title || title.length < 12) continue;

          const candidateSig = buildArticleDedupSignature({
            title,
            canonical_url: canonicalUrl,
            source_url: item.link || canonicalUrl,
            published_at: publishedAt
          });
          const fp = candidateSig.normalizedTitle.slice(0, 110);
          if (
            existingCanonical.has(canonicalUrl) ||
            (fp && existingFingerprints.has(fp)) ||
            existingSignatures.some((prevSig) => areSignaturesDuplicates(candidateSig, prevSig))
          ) {
            continue;
          }

          const rawSummary = cleanSnippet(
            item.contentSnippet || item.summary || item.content || "",
            title
          );
          const cls = classifyDeterministic({ title, rawSummary });

          // Reject non-news / sports / lifestyle items
          if (!cls.is_geopolitics) {
            // Allow domestic national feeds ONLY if not sports/celebrity and has clear news substance
            const isDomesticFeed = source.domesticCountry === profile.name;
            if (
              !isDomesticFeed ||
              /\b(cricket|ipl|football|soccer|tennis|match|movie|film|actor|actress|celebrity|recipe|horoscope|lifestyle|fashion)\b/i.test(
                title
              )
            ) {
              continue;
            }
          }

          const candidateRow = {
            title,
            summary: cls.summary || rawSummary,
            primary_country: cls.primary_country,
            countries: Array.isArray(cls.countries) ? [...cls.countries] : []
          };

          const matchesDirectly = articleMatchesCountry(candidateRow, profile.name);
          const isDomesticMatch = source.domesticCountry === profile.name && candidateRow.countries.length === 0;

          // Strictly ensure ZERO unrelated global news leaks into this country's feed
          if (!matchesDirectly && !isDomesticMatch) {
            continue;
          }

          const mergedCountries = Array.from(
            new Set([profile.name, ...candidateRow.countries].filter(Boolean))
          ).slice(0, 6);

          existingCanonical.add(canonicalUrl);
          if (fp) existingFingerprints.add(fp);
          existingSignatures.push(candidateSig);

          rowsToInsert.push({
            title,
            summary: cls.summary || rawSummary,
            takeaways: [],
            category: cls.category || "Geopolitics",
            theater: cls.theater || profile.theater || "GLOBAL",
            region: cls.region || profile.region || "Global",
            priority: cls.priority || "standard",
            primary_country: cls.primary_country || profile.name,
            countries: mergedCountries,
            is_exclusive: false,
            image_url: extractImageUrl(item),
            source_name: publisher,
            source_url: canonicalUrl,
            canonical_url: canonicalUrl,
            published_at: publishedAt,
            ingestion_source: source.id
          });

          if (rowsToInsert.length >= MAX_NEW_PER_COUNTRY_RUN) break;
        }
        if (rowsToInsert.length >= MAX_NEW_PER_COUNTRY_RUN) break;
      }

      let inserted = 0;
      if (rowsToInsert.length > 0) {
        await enrichArticlesWithMetadataImages(rowsToInsert, {
          maxToEnrich: 20,
          concurrency: 6,
          timeoutMs: 3800,
          enrichText: true
        });
        rowsToInsert.sort(
          (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
        );
        const saveRes = await saveIngestedArticles(supabase, rowsToInsert);
        inserted = saveRes.inserted || 0;
      }

      entry.lastFetchedAt = Date.now();
      return {
        fetched: true,
        inserted,
        reason: inserted > 0 ? "enriched" : "checked-no-new"
      };
    } catch (err) {
      console.warn(`[CountryFetcher] Failed enriching ${profile.name}:`, err?.message || err);
      entry.lastFetchedAt = Date.now() - Math.floor(COUNTRY_FETCH_TTL_MS / 2);
      return { fetched: false, inserted: 0, reason: "error" };
    } finally {
      entry.inFlightPromise = null;
      cache.set(profile.name, entry);
    }
  })();

  entry.inFlightPromise = promise;
  cache.set(profile.name, entry);
  return promise;
}
