import { createClient } from "@supabase/supabase-js";
import { articleMatchesCountry } from "./countries.js";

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

export function getSupabaseClient({ serviceRole = false } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = serviceRole
    ? process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && key) {
    return createClient(url, key);
  }

  return createFallbackSupabaseClient();
}

/**
 * Fetches latest articles ordered by publication timestamp first (falling back
 * cleanly if `published_at` does not yet exist on an unmigrated Supabase table).
 */
export async function fetchLatestArticles({ limit = 120, country = null } = {}) {
  const supabase = getSupabaseClient();
  const safeLimit = Math.min(Math.max(Number(limit) || 120, 1), 300);
  const queryLimit = country ? Math.min(Math.max(safeLimit * 4, 400), 500) : safeLimit;

  let query = supabase
    .from("articles")
    .select("*")
    .order("published_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(queryLimit);

  let { data, error } = await query;

  // Graceful fallback if the user hasn't run the SQL migration yet (missing published_at column)
  if (error && /published_at|column/i.test(error.message || "")) {
    const fallback = await supabase
      .from("articles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(queryLimit);
    data = fallback.data;
    error = fallback.error;
  }

  const rows = Array.isArray(data) ? data : [];

  // Ensure deterministic latest-first sort by published_at -> created_at
  rows.sort(
    (a, b) =>
      new Date(b.published_at || b.created_at || 0).getTime() -
      new Date(a.published_at || a.created_at || 0).getTime()
  );

  if (country) {
    return rows.filter((a) => articleMatchesCountry(a, country)).slice(0, safeLimit);
  }

  return rows.slice(0, safeLimit);
}

/**
 * Inserts or upserts deduplicated articles into Supabase, gracefully falling
 * back to base schema columns if the user has not yet applied the SQL migration.
 */
export async function saveIngestedArticles(supabase, rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { inserted: 0, errors: [] };
  }

  // First try full enriched schema with canonical_url conflict protection
  const { data, error } = await supabase
    .from("articles")
    .upsert(rows, { onConflict: "canonical_url", ignoreDuplicates: true })
    .select("id");

  if (!error) {
    return { inserted: Array.isArray(data) ? data.length : rows.length, errors: [] };
  }

  // If canonical_url unique index or new columns don't exist yet in user's Supabase DB,
  // fall back to checking source_url and inserting core columns so ingestion still succeeds.
  const isSchemaMismatch =
    error.code === "42703" ||
    error.code === "42P10" ||
    error.code === "PGRST204" ||
    /column|constraint|conflict|schema/i.test(error.message || "");

  if (!isSchemaMismatch) {
    return { inserted: 0, errors: [error.message] };
  }

  const sourceUrls = rows.map((r) => r.source_url).filter(Boolean);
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

  const newRows = rows.filter((r) => !r.source_url || !existingUrlSet.has(r.source_url));
  if (newRows.length === 0) {
    return { inserted: 0, errors: [] };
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
    return {
      inserted: Array.isArray(batchRes.data) ? batchRes.data.length : legacyBatch.length,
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

  return { inserted, errors };
}
