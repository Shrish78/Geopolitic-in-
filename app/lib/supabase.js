import { createClient } from "@supabase/supabase-js";
import { articleMatchesCountry } from "./countries.js";
import { findArticleBySlug } from "./articles.js";
import {
  deduplicateArticlesList,
  filterNewUniqueArticles,
  findSafeDuplicateIdsToRemove,
  normalizeCanonicalUrl,
  stripPublisherSuffix
} from "./deduplication.js";

function getMemoryStore() {
  if (!globalThis.__geopoliticMemoryStore) {
    globalThis.__geopoliticMemoryStore = {
      // Strictly empty on boot — populated ONLY by real live RSS ingestion (no fabricated news)
      articles: [],
      subscriptions: new Map(),
      users: new Map(),
      currentUser: null,
      warned: false
    };
  }
  return globalThis.__geopoliticMemoryStore;
}

export function isSupabaseConfigured({ serviceRole = false } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = serviceRole
    ? process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key);
}

function createFallbackSupabaseClient() {
  const store = getMemoryStore();
  if (!store.warned) {
    console.warn(
      "[GEOPOLITIC.IN] Supabase env vars not configured — storing live ingested news in server memory until Supabase credentials are provided."
    );
    store.warned = true;
  }

  const readBrowserUser = () => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("geopolitic_mock_user");
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore storage errors
      }
    }
    return store.currentUser;
  };

  const writeBrowserUser = (user) => {
    store.currentUser = user;
    if (typeof window !== "undefined") {
      try {
        if (user) {
          window.localStorage.setItem("geopolitic_mock_user", JSON.stringify(user));
        } else {
          window.localStorage.removeItem("geopolitic_mock_user");
        }
      } catch {
        // ignore storage errors
      }
    }
  };

  const buildQuery = (table) => {
    const state = {
      filters: [],
      inFilters: [],
      containsFilters: [],
      orders: [],
      limitCount: null,
      singleMode: false
    };

    const executeSelect = () => {
      let rows = [];
      if (table === "articles") {
        rows = [...store.articles];
      } else if (table === "subscriptions") {
        rows = Array.from(store.subscriptions.values());
      }

      for (const { col, val } of state.filters) {
        rows = rows.filter((row) => row?.[col] === val);
      }

      for (const { col, vals } of state.inFilters) {
        const set = new Set(vals);
        rows = rows.filter((row) => set.has(row?.[col]));
      }

      for (const { col, vals } of state.containsFilters) {
        rows = rows.filter((row) => {
          const arr = row?.[col];
          if (!Array.isArray(arr)) return false;
          return vals.every((v) => arr.includes(v));
        });
      }

      if (state.orders.length > 0) {
        rows.sort((a, b) => {
          for (const { col, asc } of state.orders) {
            const av = a?.[col] ?? "";
            const bv = b?.[col] ?? "";
            if (av < bv) return asc ? -1 : 1;
            if (av > bv) return asc ? 1 : -1;
          }
          return 0;
        });
      }

      if (typeof state.limitCount === "number") {
        rows = rows.slice(0, state.limitCount);
      }

      if (state.singleMode) {
        return { data: rows[0] ?? null, error: null };
      }

      return { data: rows, error: null };
    };

    const query = {
      select() {
        return query;
      },
      eq(col, val) {
        state.filters.push({ col, val });
        return query;
      },
      in(col, vals) {
        state.inFilters.push({ col, vals: Array.isArray(vals) ? vals : [] });
        return query;
      },
      contains(col, vals) {
        state.containsFilters.push({ col, vals: Array.isArray(vals) ? vals : [vals] });
        return query;
      },
      order(col, opts = {}) {
        state.orders.push({ col, asc: opts.ascending !== false });
        return query;
      },
      limit(n) {
        state.limitCount = n;
        return query;
      },
      maybeSingle() {
        state.singleMode = true;
        return Promise.resolve(executeSelect());
      },
      insert(payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted = [];
        if (table === "articles") {
          for (const item of items) {
            const exists = store.articles.some(
              (a) =>
                (item.canonical_url && a.canonical_url === item.canonical_url) ||
                (item.source_url && a.source_url === item.source_url)
            );
            if (exists) continue;
            const record = {
              id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              created_at: new Date().toISOString(),
              ...item
            };
            store.articles.push(record);
            inserted.push(record);
          }
          store.articles.sort(
            (a, b) =>
              new Date(b.published_at || b.created_at || 0).getTime() -
              new Date(a.published_at || a.created_at || 0).getTime()
          );
          if (store.articles.length > 800) {
            store.articles.length = 800;
          }
        }
        const resultPromise = Promise.resolve({ data: inserted, error: null });
        resultPromise.select = () => resultPromise;
        return resultPromise;
      },
      upsert(payload, opts = {}) {
        const items = Array.isArray(payload) ? payload : [payload];
        const saved = [];
        if (table === "subscriptions") {
          for (const item of items) {
            if (item?.user_email) {
              const record = {
                ...item,
                user_email: item.user_email.toLowerCase().trim()
              };
              store.subscriptions.set(record.user_email, record);
              saved.push(record);
            }
          }
        } else if (table === "articles") {
          const conflictCol = opts.onConflict || "canonical_url";
          for (const item of items) {
            const idx = store.articles.findIndex(
              (a) =>
                (item[conflictCol] && a[conflictCol] === item[conflictCol]) ||
                (item.canonical_url && a.canonical_url === item.canonical_url) ||
                (item.source_url && a.source_url === item.source_url)
            );
            if (idx >= 0) {
              if (!opts.ignoreDuplicates) {
                store.articles[idx] = { ...store.articles[idx], ...item };
              }
            } else {
              const record = {
                id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                created_at: new Date().toISOString(),
                ...item
              };
              store.articles.push(record);
              saved.push(record);
            }
          }
          store.articles.sort(
            (a, b) =>
              new Date(b.published_at || b.created_at || 0).getTime() -
              new Date(a.published_at || a.created_at || 0).getTime()
          );
          if (store.articles.length > 800) {
            store.articles.length = 800;
          }
        }
        const resultPromise = Promise.resolve({ data: saved, error: null });
        resultPromise.select = () => resultPromise;
        return resultPromise;
      },
      then(resolve, reject) {
        return Promise.resolve(executeSelect()).then(resolve, reject);
      }
    };

    return query;
  };

  return {
    __isFallback: true,
    from: (table) => buildQuery(table),
    auth: {
      async getUser() {
        return { data: { user: readBrowserUser() }, error: null };
      },
      async signUp({ email, password }) {
        const normalized = (email || "").toLowerCase().trim();
        if (!normalized || !password || password.length < 6) {
          return {
            data: { user: null },
            error: { message: "Enter a valid email and a password of at least 6 characters." }
          };
        }
        const user = { id: `user-${Date.now()}`, email: normalized };
        store.users.set(normalized, { user, password });
        writeBrowserUser(user);
        return { data: { user }, error: null };
      },
      async signInWithPassword({ email, password }) {
        const normalized = (email || "").toLowerCase().trim();
        if (!normalized || !password) {
          return {
            data: { user: null },
            error: { message: "Email and password are required." }
          };
        }
        const existing = store.users.get(normalized);
        const user = existing?.user || { id: `user-${Date.now()}`, email: normalized };
        writeBrowserUser(user);
        return { data: { user }, error: null };
      },
      async signOut() {
        writeBrowserUser(null);
        return { error: null };
      }
    }
  };
}

const ARTICLES_CACHE_TTL_MS = 45 * 1000; // 45s hot read cache (instantly invalidated on writes)
const ARTICLES_CACHE_FETCH_SIZE = 300;

function getSupabaseClientPool() {
  if (!globalThis.__geopoliticSupabaseClients) {
    globalThis.__geopoliticSupabaseClients = { anon: null, service: null, keySig: "" };
  }
  return globalThis.__geopoliticSupabaseClients;
}

function getArticlesCacheState() {
  if (!globalThis.__geopoliticArticlesCache) {
    globalThis.__geopoliticArticlesCache = {
      rows: null,
      fetchedAt: 0,
      inFlight: null
    };
  }
  return globalThis.__geopoliticArticlesCache;
}

export function invalidateArticlesCache() {
  const cache = getArticlesCacheState();
  cache.rows = null;
  cache.fetchedAt = 0;
}

const SUPABASE_FETCH_TIMEOUT_MS = 6500;

function createTimedFetch(timeoutMs = SUPABASE_FETCH_TIMEOUT_MS) {
  return async (input, init = {}) => {
    // Respect caller's abort signal if already provided
    if (init?.signal) {
      return fetch(input, init);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };
}

export function getSupabaseClient({ serviceRole = false } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = serviceRole
    ? process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && key) {
    const pool = getSupabaseClientPool();
    const sig = `${url}|${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""}|${process.env.SUPABASE_SERVICE_KEY || ""}`;
    if (pool.keySig !== sig) {
      pool.anon = null;
      pool.service = null;
      pool.keySig = sig;
    }
    const slot = serviceRole ? "service" : "anon";
    if (!pool[slot]) {
      pool[slot] = createClient(url, key, {
        auth: { persistSession: typeof window !== "undefined" },
        global: {
          fetch: createTimedFetch(SUPABASE_FETCH_TIMEOUT_MS)
        }
      });
    }
    return pool[slot];
  }

  return createFallbackSupabaseClient();
}

async function fetchUncachedArticlesBatch(supabase, limit) {
  let query = supabase
    .from("articles")
    .select("*")
    .order("published_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  let { data, error } = await query;

  // Graceful fallback if the user hasn't run the SQL migration yet (missing published_at column)
  if (error && /published_at|column/i.test(error.message || "")) {
    const fallback = await supabase
      .from("articles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    throw new Error(error.message || "Supabase articles query failed");
  }

  const rows = Array.isArray(data)
    ? data.map((row) =>
        row?.title ? { ...row, title: stripPublisherSuffix(row.title) } : row
      )
    : [];

  // Ensure deterministic latest-first sort by published_at -> created_at
  rows.sort(
    (a, b) =>
      new Date(b.published_at || b.created_at || 0).getTime() -
      new Date(a.published_at || a.created_at || 0).getTime()
  );

  // Enforce backend-level exact + near-duplicate deduplication across all consumers
  return deduplicateArticlesList(rows);
}

/**
 * Fetches latest articles ordered by publication timestamp first (falling back
 * cleanly if `published_at` does not yet exist on an unmigrated Supabase table).
 * Uses a 45-second single-flight server read cache with stale-on-error fallback
 * so transient Supabase network blips or timeouts never crash SSR pages.
 */
export async function fetchLatestArticles({
  limit = 120,
  country = null,
  bypassCache = false
} = {}) {
  const supabase = getSupabaseClient();
  const safeLimit = Math.min(Math.max(Number(limit) || 120, 1), 300);

  // Fallback in-memory client is already local RAM — no network cache layer needed
  if (supabase.__isFallback) {
    try {
      const queryLimit = country ? Math.min(Math.max(safeLimit * 4, 400), 500) : safeLimit;
      const rows = await fetchUncachedArticlesBatch(supabase, queryLimit);
      return country
        ? rows.filter((a) => articleMatchesCountry(a, country)).slice(0, safeLimit)
        : rows.slice(0, safeLimit);
    } catch {
      return [];
    }
  }

  const cache = getArticlesCacheState();
  const now = Date.now();
  let rows = null;

  try {
    if (!bypassCache && Array.isArray(cache.rows) && now - cache.fetchedAt < ARTICLES_CACHE_TTL_MS) {
      rows = cache.rows;
    } else if (!bypassCache && cache.inFlight) {
      rows = await cache.inFlight;
    } else {
      const fetchPromise = fetchUncachedArticlesBatch(supabase, ARTICLES_CACHE_FETCH_SIZE)
        .then((fetched) => {
          cache.rows = fetched;
          cache.fetchedAt = Date.now();
          return fetched;
        })
        .finally(() => {
          if (cache.inFlight === fetchPromise) {
            cache.inFlight = null;
          }
        });

      cache.inFlight = fetchPromise;
      rows = await fetchPromise;
    }
  } catch (err) {
    console.warn("[Supabase] fetchLatestArticles transient failure, using stale cache:", err?.message || err);
    rows = Array.isArray(cache.rows) ? cache.rows : [];
  }

  if (country) {
    return rows.filter((a) => articleMatchesCountry(a, country)).slice(0, safeLimit);
  }

  return rows.slice(0, safeLimit);
}

/**
 * Resolves ANY article by its URL slug reliably — checking the hot deduplicated pool first,
 * then falling back to direct ID lookup or targeted title search so older articles open fast
 * without triggering slow 5-second 800-row table scans.
 */
export async function findArticleBySlugInDatabase(rawSlug, existingPool = null) {
  const slug = String(rawSlug || "").trim();
  if (!slug) return { article: null, pool: Array.isArray(existingPool) ? existingPool : [] };

  const pool =
    Array.isArray(existingPool) && existingPool.length > 0
      ? existingPool
      : await fetchLatestArticles({ limit: 300 });

  const fastMatch = findArticleBySlug(pool, slug);
  if (fastMatch) {
    return { article: fastMatch, pool };
  }

  const supabase = getSupabaseClient();
  if (supabase.__isFallback) {
    try {
      const wider = await fetchUncachedArticlesBatch(supabase, 800);
      return { article: findArticleBySlug(wider, slug), pool: pool.length > 0 ? pool : wider };
    } catch {
      return { article: null, pool };
    }
  }

  // 1. Try direct lookup by trailing numeric ID token from slug (e.g. "headline-slug-1088" -> id 1088)
  const parts = slug.split("-");
  const tail = parts[parts.length - 1] || "";
  if (/^\d+$/.test(tail)) {
    try {
      const { data } = await supabase
        .from("articles")
        .select("*")
        .eq("id", Number(tail))
        .maybeSingle();
      if (data) {
        return {
          article: data?.title ? { ...data, title: stripPublisherSuffix(data.title) } : data,
          pool
        };
      }
    } catch {
      // fall through to targeted title lookup
    }
  }

  // 2. Targeted fast title search using longest meaningful keywords from the slug (avoids 800-row full scan)
  const slugWords = parts
    .slice(0, -1)
    .filter((w) => w.length >= 4 && !/^\d+$/.test(w))
    .slice(0, 3);

  if (slugWords.length >= 2) {
    try {
      const pattern = `%${slugWords.join("%")}%`;
      const { data } = await supabase
        .from("articles")
        .select("*")
        .ilike("title", pattern)
        .order("created_at", { ascending: false })
        .limit(20);
      if (Array.isArray(data) && data.length > 0) {
        const cleaned = data.map((row) =>
          row?.title ? { ...row, title: stripPublisherSuffix(row.title) } : row
        );
        const match = findArticleBySlug(cleaned, slug);
        if (match) {
          return { article: match, pool };
        }
      }
    } catch {
      // fall through gracefully
    }
  }

  return { article: null, pool };
}

function getWriteLockState() {
  if (!globalThis.__geopoliticArticleWriteLock) {
    globalThis.__geopoliticArticleWriteLock = { tail: Promise.resolve() };
  }
  return globalThis.__geopoliticArticleWriteLock;
}

function withSerializedArticleWrite(fn) {
  const lock = getWriteLockState();
  const next = lock.tail.then(fn, fn);
  lock.tail = next.catch(() => {});
  return next;
}

/**
 * Inserts or upserts deduplicated articles into Supabase with serialized write locking
 * and pre-insert canonical URL + normalized headline + syndicated near-duplicate protection,
 * gracefully falling back to base schema columns if SQL migrations are not yet applied.
 */
export async function saveIngestedArticles(supabase, rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { inserted: 0, duplicatesSkipped: 0, errors: [] };
  }

  return withSerializedArticleWrite(async () => {
    // Compare against the latest 400 stored rows right inside the write lock so
    // simultaneous ingestion / country-fetcher calls never race to double-insert
    let existingRecent = [];
    try {
      const { data: recentData } = await supabase
        .from("articles")
        .select("id, title, canonical_url, source_url, published_at, created_at")
        .order("created_at", { ascending: false })
        .limit(400);
      existingRecent = Array.isArray(recentData) ? recentData : [];
    } catch {
      existingRecent = [];
    }

    const normalizedIncoming = rows.map((r) => ({
      ...r,
      canonical_url: normalizeCanonicalUrl(r.canonical_url || r.source_url) || r.canonical_url || r.source_url
    }));

    const { unique: safeRows, duplicatesSkipped } = filterNewUniqueArticles(
      normalizedIncoming,
      existingRecent
    );

    if (safeRows.length === 0) {
      return { inserted: 0, duplicatesSkipped, errors: [] };
    }

    // First try full enriched schema with canonical_url conflict protection
    const { data, error } = await supabase
      .from("articles")
      .upsert(safeRows, { onConflict: "canonical_url", ignoreDuplicates: true })
      .select("id");

    if (!error) {
      const count = Array.isArray(data) ? data.length : safeRows.length;
      if (count > 0) invalidateArticlesCache();
      return { inserted: count, duplicatesSkipped, errors: [] };
    }

    // If canonical_url unique index or new columns don't exist yet in user's Supabase DB,
    // fall back to checking source_url and inserting core columns so ingestion still succeeds.
    const isSchemaMismatch =
      error.code === "42703" ||
      error.code === "42P10" ||
      error.code === "PGRST204" ||
      /column|constraint|conflict|schema/i.test(error.message || "");

    if (!isSchemaMismatch) {
      return { inserted: 0, duplicatesSkipped, errors: [error.message] };
    }

    const sourceUrls = safeRows.map((r) => r.source_url).filter(Boolean);
    const existingUrlSet = new Set();
    if (sourceUrls.length > 0) {
      const { data: existingRows } = await supabase
        .from("articles")
        .select("source_url")
        .in("source_url", sourceUrls);
      for (const r of existingRows || []) {
        if (r?.source_url) existingUrlSet.add(r.source_url);
      }
    }

    const newRows = safeRows.filter((r) => !r.source_url || !existingUrlSet.has(r.source_url));
    if (newRows.length === 0) {
      return { inserted: 0, duplicatesSkipped: duplicatesSkipped + safeRows.length, errors: [] };
    }

    // Try batch insert of core legacy columns in a single DB round-trip first
    const legacyBatch = newRows.map((row) => ({
      title: row.title,
      summary: row.summary,
      takeaways: row.takeaways || [],
      category: row.category,
      theater: row.theater,
      is_exclusive: Boolean(row.is_exclusive),
      image_url: row.image_url,
      source_name: row.source_name,
      source_url: row.source_url
    }));

    const batchRes = await supabase.from("articles").insert(legacyBatch).select("id");
    if (!batchRes.error) {
      const count = Array.isArray(batchRes.data) ? batchRes.data.length : legacyBatch.length;
      if (count > 0) invalidateArticlesCache();
      return {
        inserted: count,
        duplicatesSkipped,
        errors: []
      };
    }

    // Per-row fallback if any single row hits a unique constraint or validation error
    let inserted = 0;
    const errors = [];

    for (const legacyRow of legacyBatch) {
      const res = await supabase.from("articles").insert(legacyRow);
      if (!res.error) {
        inserted++;
      } else if (!/duplicate|unique/i.test(res.error.message || "")) {
        errors.push(res.error.message);
      }
    }

    if (inserted > 0) invalidateArticlesCache();
    return { inserted, duplicatesSkipped, errors };
  });
}

/**
 * Safely removes verified duplicate rows from the database while strictly preserving
 * the highest-quality / earliest canonical copy of every unique story.
 */
export async function cleanupDuplicateArticlesInDb(supabase, { dryRun = false, limit = 1000 } = {}) {
  if (!supabase || supabase.__isFallback) {
    return { scanned: 0, removed: 0, pairs: [] };
  }

  let { data, error } = await supabase
    .from("articles")
    .select("id, title, summary, takeaways, image_url, primary_country, countries, canonical_url, source_url, published_at, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    const fallbackRes = await supabase
      .from("articles")
      .select("id, title, summary, image_url, source_url, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    data = fallbackRes.data;
    error = fallbackRes.error;
  }

  if (error || !Array.isArray(data)) {
    return { scanned: 0, removed: 0, pairs: [], error: error?.message || "Query failed" };
  }

  const { duplicateIds, pairs } = findSafeDuplicateIdsToRemove(data);
  if (dryRun || duplicateIds.length === 0) {
    return { scanned: data.length, removed: 0, wouldRemove: duplicateIds.length, pairs };
  }

  let removed = 0;
  for (let i = 0; i < duplicateIds.length; i += 50) {
    const chunk = duplicateIds.slice(i, i + 50);
    const delRes = await supabase.from("articles").delete().in("id", chunk);
    if (!delRes.error) {
      removed += chunk.length;
    }
  }

  if (removed > 0) {
    invalidateArticlesCache();
  }

  return { scanned: data.length, removed, pairs };
}

/**
 * Non-destructively backfills missing `image_url` values on existing articles.
 * Never overwrites an existing non-null `image_url` or any other column.
 */
export async function updateArticleImageUrls(supabase, updates) {
  if (!supabase || !Array.isArray(updates) || updates.length === 0) {
    return { updated: 0 };
  }

  let updated = 0;

  if (supabase.__isFallback) {
    const store = getMemoryStore();
    for (const item of updates) {
      if (!item?.image_url) continue;
      const target = store.articles.find(
        (a) =>
          (item.id && a.id === item.id) ||
          (item.canonical_url && a.canonical_url === item.canonical_url) ||
          (item.source_url && a.source_url === item.source_url)
      );
      if (target && !target.image_url) {
        target.image_url = item.image_url;
        updated++;
      }
    }
    return { updated };
  }

  for (const item of updates) {
    if (!item?.image_url) continue;
    try {
      let query = supabase
        .from("articles")
        .update({ image_url: item.image_url })
        .is("image_url", null);

      if (item.id) {
        query = query.eq("id", item.id);
      } else if (item.canonical_url) {
        query = query.eq("canonical_url", item.canonical_url);
      } else if (item.source_url) {
        query = query.eq("source_url", item.source_url);
      } else {
        continue;
      }

      const { error } = await query;
      if (!error) {
        updated++;
      }
    } catch {
      // Non-fatal backfill failure
    }
  }

  if (updated > 0) {
    invalidateArticlesCache();
  }

  return { updated };
}

