import { createClient } from "@supabase/supabase-js";

const SEED_ARTICLES = [
  {
    id: "seed-1",
    title: "BRICS Finance Ministers Accelerate Cross-Border Settlement Rail Bypassing SWIFT",
    summary:
      "Senior central bank officials across Brazil, Russia, India, China, and South Africa finalized technical protocols for a multi-currency sovereign settlement ledger designed to reduce dollar clearing exposure across energy and commodities trade corridors.",
    takeaways: [
      "Direct bilateral liquidity bridges cut dollar settlement overhead by an estimated 18%.",
      "Energy and fertilizer cargoes are designated as priority Phase-1 settlement corridors.",
      "Central banks retain sovereign custody over domestic ledger nodes without a shared currency.",
      "Gulf accession members are reviewing observer integration ahead of the next summit.",
      "Western clearing institutions are monitoring secondary sanctions compliance pathways."
    ],
    category: "Economy",
    theater: "BRICS",
    is_exclusive: false,
    image_url: "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=900&q=80",
    source_name: "GEOPOLITIC.IN DESK",
    source_url: "https://geopolitic.in/dispatch/brics-settlement-rail",
    created_at: new Date(Date.now() - 1000 * 60 * 12).toISOString()
  },
  {
    id: "seed-2",
    title: "India Expands Indo-Pacific Maritime Domain Awareness Network With Long-Range Patrols",
    summary:
      "New Delhi commissioned upgraded coastal radar links and long-endurance maritime reconnaissance sorties across the Andaman and Nicobar corridor, strengthening real-time vessel tracking along approaches to the Strait of Malacca.",
    takeaways: [
      "Integrated coastal radar feeds now synchronize with regional Quad partner fusion centers.",
      "Andaman-Nicobar forward airbases support rapid maritime deterrence deployment.",
      "Subsurface acoustic monitoring enhances visibility over extra-regional submarine transits.",
      "Commercial shipping lanes carrying 60% of regional trade gain real-time piracy telemetry.",
      "Indigenous DRDO surveillance payloads reduce reliance on imported sensor suites."
    ],
    category: "Defense",
    theater: "INDIA",
    is_exclusive: false,
    image_url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900&q=80",
    source_name: "GEOPOLITIC.IN DESK",
    source_url: "https://geopolitic.in/dispatch/india-indo-pacific-mda",
    created_at: new Date(Date.now() - 1000 * 60 * 28).toISOString()
  },
  {
    id: "seed-3",
    title: "Pentagon Rebalances Pacific Munitions Stockpiles Amid First Island Chain Posture Shift",
    summary:
      "US Indo-Pacific Command unveiled a dispersed logistics blueprint prepositioning anti-ship missiles, mobile air-defense batteries, and expeditionary fuel reserves across allied archipelagos to complicate adversary targeting matrices.",
    takeaways: [
      "Distributed basing lowers vulnerability of major hubs like Guam and Okinawa.",
      "Joint production agreements with Japan and Australia expand interceptor output.",
      "Autonomous maritime resupply vessels enter operational testing in the Philippine Sea.",
      "Congressional defense appropriations prioritize long-range precision strike inventory.",
      "Allied interoperability exercises now integrate space-based missile warning links."
    ],
    category: "Defense",
    theater: "UNITED STATES",
    is_exclusive: true,
    image_url: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?w=900&q=80",
    source_name: "GEOPOLITIC.IN DESK",
    source_url: "https://geopolitic.in/dispatch/pentagon-pacific-stockpiles",
    created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString()
  },
  {
    id: "seed-4",
    title: "Beijing Conducts Joint Amphibious Readiness Drills Along Southern Taiwan Approaches",
    summary:
      "PLA Eastern Theater units executed synchronized naval blockade simulations, electronic warfare jamming sweeps, and dual-carrier aviation sorties designed to test rapid isolation of maritime resupply routes around Taiwan.",
    takeaways: [
      "Joint air-sea taskings rehearsed airspace denial across the Bashi Channel.",
      "Coast Guard formations operated alongside naval frigates in gray-zone rehearsals.",
      "Semiconductor supply chain insurers raised short-term maritime transit advisories.",
      "Regional militaries elevated airborne early warning patrols across adjacent straits.",
      "Diplomatic backchannels remained open despite heightened military signaling."
    ],
    category: "Conflict",
    theater: "CHINA",
    is_exclusive: false,
    image_url: "https://images.unsplash.com/photo-1589519160732-57fc498494f8?w=900&q=80",
    source_name: "GEOPOLITIC.IN DESK",
    source_url: "https://geopolitic.in/dispatch/beijing-amphibious-drills",
    created_at: new Date(Date.now() - 1000 * 60 * 65).toISOString()
  },
  {
    id: "seed-5",
    title: "Moscow Pivots Arctic LNG Fleet Toward Asian Terminals Under Expanded Northern Sea Route",
    summary:
      "Russian energy planners commissioned additional ice-class LNG carriers and nuclear icebreaker escorts to maintain year-round hydrocarbon deliveries to East and South Asian refineries despite tightened maritime insurance restrictions.",
    takeaways: [
      "Northern Sea Route transit times cut European-to-Asia voyage duration by up to 40%.",
      "Sovereign reinsurance pools now underwrite non-Western tanker charters.",
      "Asian buyers secure long-term discounted gas contracts indexed outside European hubs.",
      "Arctic port radar and search-and-rescue stations receive dual-use upgrades.",
      "Sanctions enforcement shifts focus toward ship-to-ship transfer chokepoints."
    ],
    category: "Economy",
    theater: "RUSSIA",
    is_exclusive: false,
    image_url: "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=900&q=80",
    source_name: "GEOPOLITIC.IN DESK",
    source_url: "https://geopolitic.in/dispatch/moscow-arctic-lng-pivot",
    created_at: new Date(Date.now() - 1000 * 60 * 90).toISOString()
  },
  {
    id: "seed-6",
    title: "Red Sea Naval Coalition Deploys Layered Drone-Defense Shield Near Bab el-Mandeb",
    summary:
      "Multinational frigates and regional coastal batteries integrated low-cost directed-energy and surface-to-air interceptors along the southern Red Sea corridor to safeguard commercial container traffic and subsea data cables.",
    takeaways: [
      "Cost-per-intercept ratio drops sharply with new point-defense counter-UAS suites.",
      "Commercial rerouting around the Cape of Good Hope remains elevated for European lanes.",
      "Regional Gulf states expanded intelligence sharing to protect energy export terminals.",
      "Subsea telecom operators positioned standby repair vessels in Djibouti and Oman.",
      "UN maritime envoys intensified de-escalation talks with littoral stakeholders."
    ],
    category: "Diplomacy",
    theater: "MIDDLE EAST",
    is_exclusive: true,
    image_url: "https://images.unsplash.com/photo-1508615039623-a25605d2b022?w=900&q=80",
    source_name: "GEOPOLITIC.IN DESK",
    source_url: "https://geopolitic.in/dispatch/red-sea-defense-shield",
    created_at: new Date(Date.now() - 1000 * 60 * 120).toISOString()
  }
];

function getMockStore() {
  if (!globalThis.__geopoliticMockStore) {
    globalThis.__geopoliticMockStore = {
      articles: [...SEED_ARTICLES],
      subscriptions: new Map(),
      users: new Map(),
      currentUser: null,
      warned: false
    };
  }
  return globalThis.__geopoliticMockStore;
}

function createMockSupabaseClient() {
  const store = getMockStore();
  if (!store.warned) {
    console.warn("[AI Studio] Supabase env vars not configured — using in-memory mock store");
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
      orderCol: null,
      orderAsc: true,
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

      if (state.orderCol) {
        rows.sort((a, b) => {
          const av = a?.[state.orderCol] ?? "";
          const bv = b?.[state.orderCol] ?? "";
          if (av < bv) return state.orderAsc ? -1 : 1;
          if (av > bv) return state.orderAsc ? 1 : -1;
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
      order(col, opts = {}) {
        state.orderCol = col;
        state.orderAsc = opts.ascending !== false;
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
      async insert(payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        if (table === "articles") {
          for (const item of items) {
            store.articles.unshift({
              id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              created_at: new Date().toISOString(),
              ...item
            });
          }
        }
        return { data: items, error: null };
      },
      async upsert(payload) {
        const items = Array.isArray(payload) ? payload : [payload];
        if (table === "subscriptions") {
          for (const item of items) {
            if (item?.user_email) {
              store.subscriptions.set(item.user_email.toLowerCase().trim(), {
                ...item,
                user_email: item.user_email.toLowerCase().trim()
              });
            }
          }
        } else if (table === "articles") {
          for (const item of items) {
            const idx = store.articles.findIndex((a) => a.source_url === item.source_url);
            if (idx >= 0) {
              store.articles[idx] = { ...store.articles[idx], ...item };
            } else {
              store.articles.unshift({
                id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                created_at: new Date().toISOString(),
                ...item
              });
            }
          }
        }
        return { data: items, error: null };
      },
      then(resolve, reject) {
        return Promise.resolve(executeSelect()).then(resolve, reject);
      }
    };

    return query;
  };

  return {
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
        const user = { id: `mock-${Date.now()}`, email: normalized };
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
        const user = existing?.user || { id: `mock-${Date.now()}`, email: normalized };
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

  return createMockSupabaseClient();
}
