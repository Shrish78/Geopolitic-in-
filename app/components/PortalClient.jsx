"use client";

import { useState, useEffect, useCallback, useMemo, useRef, memo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { getSupabaseClient } from "../lib/supabase";
import {
  COUNTRY_CATALOG,
  FEATURED_COUNTRIES,
  getArticleCountries,
  articleMatchesCountry,
  normalizeCountryName,
  getCountryProfile,
  getCountrySlug,
  getMapCountryPins,
  mapArticleToIntelCategories
} from "../lib/countries";
import {
  Search,
  Sun,
  Moon,
  X,
  RefreshCw,
  ChevronDown,
  User,
  Bookmark,
  Zap,
  Award,
  LogOut,
  LogIn,
  Globe,
  Clock,
  ArrowUpRight,
  Radar,
  Scale,
  History,
  Brain,
  FileText,
  GraduationCap,
  Crown,
  MapPin,
  Sparkles,
  ShieldAlert,
  Pause,
  Play
} from "lucide-react";
import {
  generateArticleSlug,
  estimateReadingMinutes,
  isDuplicateHeadlineText
} from "../lib/articles";
import { isLowValueImageUrl } from "../lib/imageQuality";
import { deduplicateArticlesList } from "../lib/deduplication";
import GeopoliticBrand from "./GeopoliticBrand";
import EditorialImage from "./EditorialImage";
import HighlightedHeadline from "./HighlightedHeadline";
import MotionCard from "./MotionCard";
import {
  VerifiedMarketsBar,
  LeadAndLatestSection,
  BroadsheetPillarsAndMonitored
} from "./EditorialSections";
import {
  TheaterCommandSection,
  EditorialFooter,
  PortalModals
} from "./TheaterAndFooter";

const IntelligenceDrawer = dynamic(() => import("./IntelligenceDrawer"), { ssr: false });
const CountryActionPopup = dynamic(() => import("./CountryActionPopup"), { ssr: false });
const CountryProfileModal = dynamic(() => import("./CountryProfileModal"), { ssr: false });
const SubscriptionModal = dynamic(() => import("./SubscriptionModal"), { ssr: false });

const LiveIstClock = memo(function LiveIstClock() {
  const [clockText, setClockText] = useState("");
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour12: false
        }) +
          " IST · " +
          now
            .toLocaleDateString("en-GB", {
              timeZone: "Asia/Kolkata",
              weekday: "short",
              day: "2-digit",
              month: "short",
              year: "numeric"
            })
            .toUpperCase()
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="text-[#111111] dark:text-[#F3F2ED] font-medium">
      {clockText || "SYNCING IST..."}
    </span>
  );
});

const SyncCountdownLabel = memo(function SyncCountdownLabel({
  syncCycleKey,
  nextScheduledUpdateTitle
}) {
  const [countdown, setCountdown] = useState(AUTO_REFRESH_SECONDS);
  useEffect(() => {
    setCountdown(AUTO_REFRESH_SECONDS);
    const timer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? AUTO_REFRESH_SECONDS : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [syncCycleKey]);

  const mins = String(Math.floor(countdown / 60)).padStart(2, "0");
  const secs = String(countdown % 60).padStart(2, "0");
  return (
    <span
      className="hidden sm:inline text-[#525252] dark:text-[#AAB6C0] text-[10px]"
      title={nextScheduledUpdateTitle}
    >
      Sync {mins}:{secs}
    </span>
  );
});

function parseSubscriptionTier(planCode) {
  const raw = String(planCode || "").trim().toUpperCase();
  if (raw.startsWith("ELITE")) return { tier: "ELITE", cycle: raw.includes("ANNUAL") ? "annual" : "monthly" };
  if (raw.startsWith("PRO")) return { tier: "PRO", cycle: raw.includes("ANNUAL") ? "annual" : "monthly" };
  return { tier: "FREE", cycle: null };
}

const supabase = getSupabaseClient();
const PAGE_SIZE = 18;
const AUTO_REFRESH_SECONDS = 300; // 5 minutes

const TOP_THEATERS = [
  { id: "ALL", label: "All", kind: "reset" },
  { id: "India", label: "India", kind: "country" },
  { id: "United States", label: "United States", kind: "country" },
  { id: "China", label: "China", kind: "country" },
  { id: "Russia", label: "Russia", kind: "country" },
  { id: "Europe", label: "Europe", kind: "region" },
  { id: "Middle East", label: "Middle East", kind: "region" },
  { id: "Africa", label: "Africa", kind: "region" },
  { id: "Indo-Pacific", label: "Indo-Pacific", kind: "region" },
  { id: "BRICS", label: "BRICS", kind: "region" },
  { id: "MY_WIRE", label: "★ My Wire", kind: "mywire" }
];

const REGION_ALIASES = {
  BRICS: ["BRICS", "BRAZIL", "RUSSIA", "INDIA", "CHINA", "SOUTH AFRICA", "DEDOLLARIZATION"],
  "MIDDLE EAST": [
    "MIDDLE EAST",
    "ISRAEL",
    "GAZA",
    "PALESTINE",
    "IRAN",
    "SAUDI",
    "UAE",
    "RED SEA",
    "HOUTHI",
    "SYRIA",
    "LEBANON",
    "YEMEN",
    "IRAQ",
    "TURKEY"
  ],
  "INDO-PACIFIC": [
    "INDO-PACIFIC",
    "INDIA",
    "CHINA",
    "JAPAN",
    "TAIWAN",
    "SOUTH KOREA",
    "NORTH KOREA",
    "AUSTRALIA",
    "PAKISTAN",
    "BANGLADESH",
    "NEPAL",
    "SRI LANKA",
    "PHILIPPINES",
    "SOUTH CHINA SEA"
  ],
  EUROPE: [
    "EUROPE",
    "EUROPEAN UNION",
    "NATO",
    "UKRAINE",
    "UNITED KINGDOM",
    "BRITAIN",
    "FRANCE",
    "GERMANY",
    "POLAND",
    "ITALY",
    "SPAIN",
    "BRUSSELS"
  ],
  AMERICAS: ["AMERICAS", "UNITED STATES", "USA", "WASHINGTON", "CANADA", "BRAZIL", "MEXICO", "VENEZUELA"],
  EURASIA: ["EURASIA", "RUSSIA", "MOSCOW", "KREMLIN", "BELARUS", "CENTRAL ASIA", "KAZAKHSTAN"],
  AFRICA: ["AFRICA", "SOUTH AFRICA", "SUDAN", "ETHIOPIA", "SOMALIA", "NIGERIA", "EGYPT", "SAHEL"]
};

const WIRE_CATEGORIES = [
  { id: "ALL", label: "All Wire" },
  { id: "CONFLICT", label: "Conflict" },
  { id: "DEFENSE", label: "Defence & Security" },
  { id: "ECONOMY", label: "Economy" },
  { id: "DIPLOMACY", label: "Diplomacy & Politics" },
  { id: "ELECTIONS", label: "Elections" },
  { id: "TECHNOLOGY", label: "Technology" },
  { id: "SOCIETY", label: "Society" },
  { id: "GEOPOLITICS", label: "Analysis" },
  { id: "SAVED", label: "Saved" }
];

const HOTSPOTS = [
  {
    id: "taiwan",
    name: "Taiwan Strait & First Island Chain",
    country: "Taiwan",
    status: "CRITICAL ALERT",
    type: "Chokepoints",
    x: 79,
    y: 53,
    importance:
      "Controls 48% of global container traffic and 90% of critical advanced semiconductor fabrication.",
    parties: [
      { label: "Taiwan", country: "Taiwan" },
      { label: "China (PLA Navy)", country: "China" },
      { label: "United States (7th Fleet)", country: "USA" }
    ],
    incident: "Carrier Strike Group transit coupled with anti-submarine drills."
  },
  {
    id: "lac",
    name: "Indo-Pacific & Himalayan LAC",
    country: "India",
    status: "STRATEGIC WATCH",
    type: "Frontlines",
    x: 71,
    y: 49,
    importance:
      "High-altitude deterrence perimeter and primary Indian Ocean energy corridor.",
    parties: [
      { label: "India (Armed Forces)", country: "India" },
      { label: "China (PLA Western Theater)", country: "China" },
      { label: "Pakistan (Northern Sector)", country: "Pakistan" }
    ],
    incident:
      "Continuous ISR satellite overflights and forward logistics airfield expansion."
  },
  {
    id: "hormuz",
    name: "Strait of Hormuz",
    country: "Iran",
    status: "ELEVATED TENSION",
    type: "Chokepoints",
    x: 61,
    y: 52,
    importance:
      "Primary energy artery carrying 21% of global petroleum consumption.",
    parties: [
      { label: "Iran (IRGC Naval Forces)", country: "Iran" },
      { label: "United States (5th Fleet)", country: "USA" },
      { label: "Saudi Arabia", country: "Saudi Arabia" }
    ],
    incident:
      "Heightened fast-attack craft shadowing along commercial tanker lanes."
  },
  {
    id: "redsea",
    name: "Bab el-Mandeb & Red Sea",
    country: "Yemen",
    status: "CRITICAL ALERT",
    type: "Chokepoints",
    x: 56,
    y: 58,
    importance: "Handles 12% of global seaborne trade between Asia and Europe.",
    parties: [
      { label: "Yemen (Houthi Units)", country: "Yemen" },
      { label: "Israel", country: "Israel" },
      { label: "United States (Coalition Task Force)", country: "USA" }
    ],
    incident:
      "Multi-layered naval air-defense interception along southern corridor."
  }
];

const BUREAUS = [
  { city: "NEW DELHI", country: "India", desc: "India · Indian Ocean & Quad Indo-Pacific" },
  { city: "WASHINGTON", country: "USA", desc: "USA · Defense & Congressional Strategy" },
  { city: "BRUSSELS", country: "Belgium", desc: "Belgium · NATO & European Defence Union" },
  { city: "LONDON", country: "United Kingdom", desc: "United Kingdom · Maritime Chokepoints & Sanctions" },
  { city: "TAIPEI", country: "Taiwan", desc: "Taiwan · Semiconductors & Cross-Strait Risk" },
  { city: "GENEVA", country: "Switzerland", desc: "Switzerland · Monetary Systems & Disarmament" }
];

function formatPublishedTimestamp(isoString, nowMs = null) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const ts = date.getTime();
  if (!Number.isFinite(ts)) return "";

  let relative = "";
  if (typeof nowMs === "number") {
    const diffMs = nowMs - ts;
    if (diffMs >= 0 && diffMs < 60 * 1000) {
      relative = "Just now";
    } else if (diffMs >= 60 * 1000 && diffMs < 60 * 60 * 1000) {
      relative = `${Math.floor(diffMs / 60000)}m ago`;
    } else if (diffMs >= 60 * 60 * 1000 && diffMs < 24 * 60 * 60 * 1000) {
      relative = `${Math.floor(diffMs / 3600000)}h ago`;
    }
  }

  const formatted =
    date.toLocaleString("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }) + " IST";

  return relative ? `${relative} · ${formatted}` : formatted;
}

function getRecencyTier(isoString, nowMs = null) {
  if (!isoString || typeof nowMs !== "number") return null;
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return null;
  const ageMs = nowMs - ts;
  if (ageMs >= 0 && ageMs < 2 * 60 * 60 * 1000) {
    return { label: "Breaking", tone: "text-[#C81E1E] dark:text-[#E99A38] font-bold" };
  }
  if (ageMs >= 0 && ageMs < 8 * 60 * 60 * 1000) {
    return { label: "Developing", tone: "text-[#111111] dark:text-[#247C83] font-semibold" };
  }
  return { label: "Dispatch", tone: "text-[#525252] dark:text-[#AAB6C0]" };
}

function articleMatchesCategory(article, categoryKey, savedIds) {
  if (!categoryKey || categoryKey === "ALL") return true;
  if (categoryKey === "SAVED") return savedIds.includes(article.id);

  const stored = String(article.category || "").toUpperCase();
  const intelCats = mapArticleToIntelCategories(article);
  const text = `${article.title || ""} ${article.summary || ""}`;

  switch (categoryKey) {
    case "CONFLICT":
      return (
        stored === "CONFLICT" ||
        /\b(war|air\s*strike|airstrike|missile|bombing|shelling|ceasefire|frontline|drone\s*strike|houthi|hamas|hezbollah|killed in|clash|clashes|offensive|troops|hostage)\b/i.test(
          text
        )
      );
    case "DEFENSE":
      return (
        stored === "DEFENSE" ||
        stored === "CONFLICT" ||
        intelCats.includes("Defence") ||
        intelCats.includes("Security")
      );
    case "ECONOMY":
      return (
        stored === "ECONOMY" ||
        stored === "SANCTIONS" ||
        intelCats.includes("Economy")
      );
    case "SANCTIONS":
      return (
        stored === "SANCTIONS" ||
        /\b(sanction|sanctions|tariff|tariffs|embargo|export control|asset freeze|trade war)\b/i.test(
          text
        )
      );
    case "DIPLOMACY":
      return (
        stored === "DIPLOMACY" ||
        stored === "ELECTIONS" ||
        intelCats.includes("Diplomacy") ||
        intelCats.includes("Politics")
      );
    case "ELECTIONS":
      return (
        stored === "ELECTIONS" ||
        /\b(election|elections|vote|voting|ballot|referendum|polling|parliament|coalition|prime minister|president|campaign)\b/i.test(
          text
        )
      );
    case "TECHNOLOGY":
      return stored === "TECHNOLOGY" || intelCats.includes("Technology");
    case "SOCIETY":
      return stored === "SOCIETY" || intelCats.includes("Society");
    case "GEOPOLITICS":
      return (
        stored === "GEOPOLITICS" ||
        stored === "DIPLOMACY" ||
        getArticleCountries(article).length >= 2
      );
    default:
      return stored === categoryKey;
  }
}

function deriveInitialNavId(country, category, region, view) {
  if (country && country !== "ALL") return "country-intelligence";
  if (region && region !== "ALL") return "regions";
  if (view === "latest") return "latest-intelligence";
  switch (category) {
    case "CONFLICT":
      return "conflict-tracker";
    case "DEFENSE":
      return "defence-security";
    case "ECONOMY":
    case "SANCTIONS":
      return "world-economy";
    case "DIPLOMACY":
    case "ELECTIONS":
      return "diplomacy-politics";
    case "GEOPOLITICS":
      return "geopolitical-analysis";
    case "SAVED":
      return "saved-articles";
    default:
      return "global-overview";
  }
}

function getCategoryDisplayTitle(category) {
  const found = WIRE_CATEGORIES.find((c) => c.id === category);
  return found ? found.label : category;
}

function mergeArticleLists(incoming, existing) {
  const combined = [...(incoming || []), ...(existing || [])].filter(Boolean);
  combined.sort(
    (a, b) =>
      new Date(b.published_at || b.created_at || 0).getTime() -
      new Date(a.published_at || a.created_at || 0).getTime()
  );
  return deduplicateArticlesList(combined);
}

export default function PortalClient({
  articles,
  initialCountry = "ALL",
  initialCategory = "ALL",
  initialRegion = "ALL",
  initialView = "",
  initialLatestPublishedAt = null,
  initialLastUpdated = null,
  initialNextUpdate = null,
  paymentsEnabled = false
}) {
  const feedTopRef = useRef(null);
  const countriesBarRef = useRef(null);
  const latestWireRef = useRef(null);
  const mapSectionRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [intelHubOpen, setIntelHubOpen] = useState(false);
  const [countryDirectoryOpen, setCountryDirectoryOpen] = useState(false);
  const [countryDirectorySearch, setCountryDirectorySearch] = useState("");
  const [countryPopup, setCountryPopup] = useState(null);
  const [profileModalCountry, setProfileModalCountry] = useState(null);

  const [selectedCountry, setSelectedCountry] = useState(initialCountry || "ALL");
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || "ALL");
  const [selectedRegion, setSelectedRegion] = useState(initialRegion || "ALL");
  const [myWireOnly, setMyWireOnly] = useState(false);
  const [followedCountries, setFollowedCountries] = useState(["India", "United States", "China"]);
  const [followedTopics, setFollowedTopics] = useState(["Defence", "Diplomacy", "Economy"]);
  const [activeNavId, setActiveNavId] = useState(
    deriveInitialNavId(initialCountry, initialCategory, initialRegion, initialView)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [liveArticles, setLiveArticles] = useState(() =>
    deduplicateArticlesList(articles || [])
  );
  const [latestPublishedAt, setLatestPublishedAt] = useState(initialLatestPublishedAt);
  const [lastUpdated, setLastUpdated] = useState(initialLastUpdated);
  const [nextScheduledUpdate, setNextScheduledUpdate] = useState(initialNextUpdate);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [countryLoading, setCountryLoading] = useState("");
  const [refreshBanner, setRefreshBanner] = useState(null); // { tone: "info" | "warn", text: string }
  const [syncCycleKey, setSyncCycleKey] = useState(0);
  const [clientNowMs, setClientNowMs] = useState(null);
  const isRefreshingRef = useRef(false);
  const lastClientSyncRef = useRef(0);
  const scrollBarRef = useRef(null);

  useEffect(() => {
    const now = Date.now();
    lastClientSyncRef.current = now;
    setClientNowMs(now);
  }, []);

  const [darkMode, setDarkMode] = useState(false);
  const [marketQuotes, setMarketQuotes] = useState([]);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [failedImages, setFailedImages] = useState({});
  const [hotspotFilter, setHotspotFilter] = useState("All");
  const [activeSpot, setActiveSpot] = useState(HOTSPOTS[0]);
  const [savedIds, setSavedIds] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [tickerPaused, setTickerPaused] = useState(false);

  const [user, setUser] = useState(null);
  const [isPro, setIsPro] = useState(false);
  const [subscriptionTier, setSubscriptionTier] = useState("FREE");
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const [infoModal, setInfoModal] = useState(null);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState("");

  const markImageFailed = useCallback((id) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("geopolitic_theme_v2", next ? "dark" : "light");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    setLiveArticles((prev) => mergeArticleLists(articles || [], prev));
  }, [articles]);

  // Keep URL query params synced with active filter so Back navigation restores exact state
  const syncUrlParams = useCallback(({ country, category, region, view } = {}) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.delete("country");
    url.searchParams.delete("category");
    url.searchParams.delete("region");
    url.searchParams.delete("view");

    if (country && country !== "ALL") url.searchParams.set("country", country);
    if (category && category !== "ALL") url.searchParams.set("category", category);
    if (region && region !== "ALL") url.searchParams.set("region", region);
    if (view) url.searchParams.set("view", view);

    // Preserve Next.js App Router internal history state so Link clicks & Back navigation never break
    window.history.replaceState(window.history.state, "", url.toString());
  }, []);

  // Refresh live global wire (optionally forcing backend ingestion check on manual click)
  const refreshArticles = useCallback(
    async ({ force = false, silent = false } = {}) => {
      if (isRefreshingRef.current) return;
      isRefreshingRef.current = true;
      setIsRefreshing(true);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      try {
        const params = new URLSearchParams({ limit: "120" });
        if (force) params.set("refresh", "1");
        if (selectedCountry !== "ALL") params.set("country", selectedCountry);

        const res = await fetch(`/api/articles?${params.toString()}`, {
          cache: force ? "no-store" : "default",
          signal: controller.signal
        });

        if (!res.ok) {
          if (!silent) {
            setRefreshBanner({
              tone: "warn",
              text: "Live feed temporarily unreachable. Showing latest verified dispatches."
            });
          }
          return;
        }

        const payload = await res.json();
        const incoming = Array.isArray(payload.articles) ? payload.articles : [];

        if (incoming.length > 0) {
          setLiveArticles((prev) => {
            const merged = mergeArticleLists(incoming, prev);
            const prevIds = new Set(prev.map((a) => a.id));
            const brandNewCount = merged.filter((a) => !prevIds.has(a.id)).length;

            if (brandNewCount > 0) {
              setRefreshBanner({
                tone: "info",
                text: `${brandNewCount} new ${
                  brandNewCount === 1 ? "dispatch" : "dispatches"
                } added to the live wire.`
              });
            } else if (force) {
              setRefreshBanner({
                tone: "info",
                text: "Feed checked — you are viewing the latest available dispatches."
              });
            }
            return merged;
          });
        } else if (force) {
          setRefreshBanner({
            tone: "info",
            text: "Feed checked — no newer dispatches published yet."
          });
        }

        if (payload.latestPublishedAt) setLatestPublishedAt(payload.latestPublishedAt);
        if (payload.lastUpdated) setLastUpdated(payload.lastUpdated);
        if (payload.nextScheduledUpdate) {
          setNextScheduledUpdate(payload.nextScheduledUpdate);
        }
        lastClientSyncRef.current = Date.now();
      } catch (err) {
        if (err?.name !== "AbortError" && !silent) {
          setRefreshBanner({
            tone: "warn",
            text: "Network error during refresh. Previous dispatches remain available."
          });
        }
      } finally {
        clearTimeout(timeoutId);
        isRefreshingRef.current = false;
        setIsRefreshing(false);
        setSyncCycleKey((k) => k + 1);
      }
    },
    [selectedCountry]
  );

  // Auto-dismiss transient refresh banner after 6 seconds
  useEffect(() => {
    if (!refreshBanner) return;
    const t = setTimeout(() => setRefreshBanner(null), 6000);
    return () => clearTimeout(t);
  }, [refreshBanner]);

  // Fetch dedicated country coverage on demand when switching countries
  const enrichCountryFeed = useCallback(async (countryName) => {
    if (!countryName || countryName === "ALL") return;
    setCountryLoading(countryName);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 16000);

    try {
      const params = new URLSearchParams({
        country: countryName,
        limit: "120"
      });
      const res = await fetch(`/api/articles?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal
      });
      if (!res.ok) return;
      const payload = await res.json();
      if (Array.isArray(payload.articles) && payload.articles.length > 0) {
        setLiveArticles((prev) => mergeArticleLists(payload.articles, prev));
      }
      if (payload.lastUpdated) setLastUpdated(payload.lastUpdated);
    } catch {
      // keep existing articles silently on transient error
    } finally {
      clearTimeout(timeoutId);
      setCountryLoading((curr) => (curr === countryName ? "" : curr));
    }
  }, []);

  // Clean country switcher: resets conflicting region/category/search filters and enriches coverage
  const handleSelectCountry = useCallback(
    (rawCountry, { scrollToFeed = false } = {}) => {
      const normalized =
        !rawCountry || rawCountry === "ALL"
          ? "ALL"
          : normalizeCountryName(rawCountry) || rawCountry;

      setSelectedCountry(normalized);
      setSelectedRegion("ALL");
      setSelectedCategory("ALL");
      setMyWireOnly(false);
      setSearchQuery("");
      setVisibleCount(PAGE_SIZE);
      setCountryDirectoryOpen(false);

      if (normalized === "ALL") {
        setActiveNavId("global-overview");
        syncUrlParams({});
      } else {
        setActiveNavId("country-intelligence");
        syncUrlParams({ country: normalized });
        enrichCountryFeed(normalized);
      }

      if (scrollToFeed && feedTopRef.current) {
        feedTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [syncUrlParams, enrichCountryFeed]
  );

  // Clean region switcher: resets conflicting country/category/search filters
  const handleSelectRegion = useCallback(
    (region) => {
      setMyWireOnly(false);
      if (!region || region === "ALL") {
        setSelectedRegion("ALL");
        setActiveNavId("global-overview");
        syncUrlParams({});
        return;
      }
      setSelectedCountry("ALL");
      setSelectedCategory("ALL");
      setSearchQuery("");
      setSelectedRegion(region);
      setActiveNavId("regions");
      setVisibleCount(PAGE_SIZE);
      syncUrlParams({ region });

      if (feedTopRef.current) {
        feedTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [syncUrlParams]
  );

  // Clean category switcher (keeps country if triggered from wire tabs, resets conflicting filters if global desk)
  const handleSelectCategory = useCallback(
    (category, { resetCountry = false, scrollToFeed = false } = {}) => {
      const nextCountry = resetCountry ? "ALL" : selectedCountry;
      if (resetCountry) {
        setSelectedCountry("ALL");
        setSelectedRegion("ALL");
        setSearchQuery("");
      }
      setSelectedCategory(category);
      setVisibleCount(PAGE_SIZE);

      const nextNav = deriveInitialNavId(
        nextCountry,
        category,
        resetCountry ? "ALL" : selectedRegion,
        ""
      );
      setActiveNavId(nextNav);
      syncUrlParams({
        country: nextCountry,
        category,
        region: resetCountry ? "ALL" : selectedRegion
      });

      if (scrollToFeed && feedTopRef.current) {
        feedTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [selectedCountry, selectedRegion, syncUrlParams]
  );

  // Fix EVERY hamburger menu option so each shows its own exact, uncontaminated content
  const handleDrawerNavigate = useCallback(
    (navId) => {
      setVisibleCount(PAGE_SIZE);
      setMyWireOnly(false);

      switch (navId) {
        case "global-overview":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSelectedCategory("ALL");
          setSearchQuery("");
          setActiveNavId("global-overview");
          syncUrlParams({});
          if (typeof window !== "undefined") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
          break;
        case "latest-intelligence":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSelectedCategory("ALL");
          setSearchQuery("");
          setActiveNavId("latest-intelligence");
          syncUrlParams({ view: "latest" });
          latestWireRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "conflict-tracker":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSearchQuery("");
          setSelectedCategory("CONFLICT");
          setActiveNavId("conflict-tracker");
          syncUrlParams({ category: "CONFLICT" });
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "defence-security":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSearchQuery("");
          setSelectedCategory("DEFENSE");
          setActiveNavId("defence-security");
          syncUrlParams({ category: "DEFENSE" });
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "world-economy":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSearchQuery("");
          setSelectedCategory("ECONOMY");
          setActiveNavId("world-economy");
          syncUrlParams({ category: "ECONOMY" });
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "diplomacy-politics":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSearchQuery("");
          setSelectedCategory("DIPLOMACY");
          setActiveNavId("diplomacy-politics");
          syncUrlParams({ category: "DIPLOMACY" });
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "geopolitical-analysis":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSearchQuery("");
          setSelectedCategory("GEOPOLITICS");
          setActiveNavId("geopolitical-analysis");
          syncUrlParams({ category: "GEOPOLITICS" });
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "all-countries":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSelectedCategory("ALL");
          setSearchQuery("");
          setActiveNavId("all-countries");
          syncUrlParams({});
          setCountryDirectoryOpen(true);
          countriesBarRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          break;
        case "interactive-world-map":
          setActiveNavId("interactive-world-map");
          mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "saved-articles":
          setSelectedCountry("ALL");
          setSelectedRegion("ALL");
          setSearchQuery("");
          setSelectedCategory("SAVED");
          setActiveNavId("saved-articles");
          syncUrlParams({ category: "SAVED" });
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        default:
          break;
      }
    },
    [syncUrlParams]
  );

  const openCountryPopup = useCallback(
    (rawCountry, event) => {
      const profile = getCountryProfile(rawCountry);
      if (!profile) {
        handleSelectCountry(rawCountry, { scrollToFeed: true });
        return;
      }
      const anchorRect = event?.currentTarget?.getBoundingClientRect
        ? event.currentTarget.getBoundingClientRect()
        : null;
      setCountryPopup({ profile, anchorRect });
    },
    [handleSelectCountry]
  );

  const handleOpenDrawerModal = useCallback((modalId) => {
    if (modalId === "pro") {
      setShowProModal(true);
      return;
    }
    setContactSubmitted(false);
    setInfoModal(modalId);
  }, []);

  const handleAuthToggle = useCallback(() => {
    if (user) {
      supabase.auth.signOut().then(() => {
        setUser(null);
        setIsPro(false);
        setSubscriptionTier("FREE");
      });
    } else {
      setShowAuthModal(true);
    }
  }, [user]);

  // Check logged-in user and subscription tier (FREE / PRO / ELITE)
  useEffect(() => {
    let mounted = true;
    const checkUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (data?.user && mounted) {
        setUser(data.user);
        const { data: sub } = await supabase
          .from("subscriptions")
          .select("active, plan")
          .eq("user_email", data.user.email)
          .maybeSingle();
        if (mounted && sub?.active) {
          setIsPro(true);
          const parsed = parseSubscriptionTier(sub.plan || "PRO_MONTHLY");
          setSubscriptionTier(parsed.tier === "FREE" ? "PRO" : parsed.tier);
        }
      }
    };
    checkUser();
    return () => {
      mounted = false;
    };
  }, []);

  // Silent 5-minute background refresh without interrupting reading (clock & countdown live in isolated leaf components)
  useEffect(() => {
    const AUTO_REFRESH_MS = AUTO_REFRESH_SECONDS * 1000;

    const articleTimer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      refreshArticles({ force: false, silent: true });
    }, AUTO_REFRESH_MS);

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastClientSyncRef.current >= AUTO_REFRESH_MS
      ) {
        refreshArticles({ force: false, silent: true });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(articleTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshArticles]);

  useEffect(() => {
    if (menuOpen && !drawerMounted) {
      setDrawerMounted(true);
    }
  }, [menuOpen, drawerMounted]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("geopolitic_theme_v2");
      if (savedTheme === "light") setDarkMode(false);
      else if (savedTheme === "dark") setDarkMode(true);

      const saved = JSON.parse(localStorage.getItem("geopolitic_saved") || "[]");
      if (Array.isArray(saved)) setSavedIds(saved);

      const fc = JSON.parse(localStorage.getItem("geopolitic_followed_countries") || "null");
      if (Array.isArray(fc) && fc.length > 0) setFollowedCountries(fc);

      const ft = JSON.parse(localStorage.getItem("geopolitic_followed_topics") || "null");
      if (Array.isArray(ft) && ft.length > 0) setFollowedTopics(ft);
    } catch {
      // ignore
    }

    let rafId = 0;
    const updateScrollBar = () => {
      rafId = 0;
      const el = scrollBarRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const progress = maxScroll <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / maxScroll));
      el.style.transform = `scaleX(${progress})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScrollBar);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Fetch verified real-time market quotes (hides cleanly if none available; never fabricates data)
  useEffect(() => {
    let active = true;
    const loadMarkets = async () => {
      try {
        const res = await fetch("/api/markets");
        if (!res.ok) return;
        const payload = await res.json();
        if (active && Array.isArray(payload.quotes)) {
          setMarketQuotes(payload.quotes);
        }
      } catch {
        // omit market bar silently if upstream is unavailable
      }
    };
    loadMarkets();
    const marketTimer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadMarkets();
    }, AUTO_REFRESH_SECONDS * 1000);
    return () => {
      active = false;
      clearInterval(marketTimer);
    };
  }, []);

  const toggleSave = useCallback((id) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("geopolitic_saved", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleAuth = async (mode) => {
    setAuthMsg("Processing...");
    const fn =
      mode === "signup"
        ? supabase.auth.signUp({ email, password })
        : supabase.auth.signInWithPassword({ email, password });

    const { data, error } = await fn;
    if (error) {
      setAuthMsg(error.message);
      return;
    }

    if (data?.user) {
      setUser(data.user);
      setShowAuthModal(false);
      const { data: sub } = await supabase
        .from("subscriptions")
        .select("active, plan")
        .eq("user_email", data.user.email)
        .maybeSingle();
      if (sub?.active) {
        setIsPro(true);
        const parsed = parseSubscriptionTier(sub.plan || "PRO_MONTHLY");
        setSubscriptionTier(parsed.tier === "FREE" ? "PRO" : parsed.tier);
      }
    }
  };

  // Live country counts across loaded articles + full catalog directory
  const { countryCounts, orderedCountries } = useMemo(() => {
    const counts = {};
    for (const article of liveArticles) {
      for (const c of getArticleCountries(article)) {
        counts[c] = (counts[c] || 0) + 1;
      }
    }

    const remainingCatalog = COUNTRY_CATALOG.map((c) => c.name).filter(
      (name) => !FEATURED_COUNTRIES.includes(name)
    );
    remainingCatalog.sort((a, b) => (counts[b] || 0) - (counts[a] || 0) || a.localeCompare(b));

    return {
      countryCounts: counts,
      orderedCountries: [...FEATURED_COUNTRIES, ...remainingCatalog]
    };
  }, [liveArticles]);

  const filteredDirectoryCountries = useMemo(() => {
    const q = countryDirectorySearch.trim().toLowerCase();
    if (!q) return orderedCountries;
    return orderedCountries.filter((name) => {
      const p = getCountryProfile(name);
      return (
        name.toLowerCase().includes(q) ||
        (p?.region || "").toLowerCase().includes(q) ||
        (p?.capital || "").toLowerCase().includes(q)
      );
    });
  }, [orderedCountries, countryDirectorySearch]);

  const mapCountryPins = useMemo(() => getMapCountryPins(), []);

  // Filtered articles (My Wire + Country + Region + Semantic Category + Search), sorted newest-first
  const filteredAll = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    const list = liveArticles.filter((a) => {
      if (myWireOnly) {
        const cs = getArticleCountries(a);
        const cats = mapArticleToIntelCategories(a);
        const matchFollow =
          cs.some((c) => followedCountries.includes(c)) ||
          cats.some((cat) => followedTopics.includes(cat));
        if (!matchFollow) return false;
      }

      const countryMatch =
        selectedCountry === "ALL" || articleMatchesCountry(a, selectedCountry);

      const catMatch = articleMatchesCategory(a, selectedCategory, savedIds);

      const regionKey = selectedRegion.toUpperCase();
      const regionText = `${a.title || ""} ${a.summary || ""} ${a.region || ""} ${
        a.theater || ""
      }`.toUpperCase();
      const regionMatch =
        selectedRegion === "ALL" ||
        selectedCountry !== "ALL" ||
        (a.region || "").toUpperCase() === regionKey ||
        (a.theater || "").toUpperCase() === regionKey ||
        (REGION_ALIASES[regionKey] || [regionKey]).some((k) => regionText.includes(k));

      const searchMatch =
        !q ||
        `${a.title || ""} ${a.summary || ""} ${a.category || ""} ${a.region || ""} ${
          a.source_name || ""
        }`
          .toUpperCase()
          .includes(q) ||
        getArticleCountries(a).some((c) => c.toUpperCase().includes(q));

      return countryMatch && catMatch && regionMatch && searchMatch;
    });

    return list.sort(
      (a, b) =>
        new Date(b.published_at || b.created_at || 0).getTime() -
        new Date(a.published_at || a.created_at || 0).getTime()
    );
  }, [
    liveArticles,
    myWireOnly,
    followedCountries,
    followedTopics,
    selectedCountry,
    selectedCategory,
    selectedRegion,
    searchQuery,
    savedIds
  ]);

  const hasVerifiedPhoto = useCallback(
    (item) => Boolean(item?.image_url && !isLowValueImageUrl(item.image_url) && !failedImages[item.id]),
    [failedImages]
  );

  // For the primary visual lead slot, prefer the newest dispatch carrying a genuine article photograph
  const lead = useMemo(() => {
    if (filteredAll.length === 0) return null;
    const photographed = filteredAll.find((a) => hasVerifiedPhoto(a));
    return photographed || filteredAll[0];
  }, [filteredAll, hasVerifiedPhoto]);

  const remainingAfterLead = useMemo(
    () => (lead ? filteredAll.filter((a) => a.id !== lead.id) : filteredAll),
    [filteredAll, lead]
  );

  const hasActiveFilter =
    myWireOnly ||
    selectedCountry !== "ALL" ||
    selectedRegion !== "ALL" ||
    selectedCategory !== "ALL" ||
    Boolean(searchQuery.trim());

  const spotlightPair = useMemo(() => {
    if (!hasActiveFilter || remainingAfterLead.length < 2) return [];
    const withPhotos = remainingAfterLead.filter((a) => hasVerifiedPhoto(a));
    const withoutPhotos = remainingAfterLead.filter((a) => !hasVerifiedPhoto(a));
    return [...withPhotos, ...withoutPhotos].slice(0, 2);
  }, [hasActiveFilter, remainingAfterLead, hasVerifiedPhoto]);

  // Curated broadsheet sections for default unfiltered homepage view — strictly zero duplicates across sections
  const broadsheetData = useMemo(() => {
    const usedIds = new Set();
    if (lead?.id != null) usedIds.add(lead.id);

    const takeUnique = (candidates, count, preferPhotos = true) => {
      if (!Array.isArray(candidates) || candidates.length === 0 || count <= 0) return [];
      const available = candidates.filter((a) => a && a.id != null && !usedIds.has(a.id));
      const ordered = preferPhotos
        ? [...available.filter((a) => hasVerifiedPhoto(a)), ...available.filter((a) => !hasVerifiedPhoto(a))]
        : available;
      const picked = ordered.slice(0, count);
      for (const item of picked) {
        usedIds.add(item.id);
      }
      return picked;
    };

    const latestHeadlines = takeUnique(filteredAll, 5, true);
    const worldNews = takeUnique(liveArticles, 5, true);

    const pickByCategory = (catKey, count = 4) => {
      const matched = liveArticles.filter((a) => articleMatchesCategory(a, catKey, savedIds));
      return takeUnique(matched, count, true);
    };

    const geopoliticsStories = pickByCategory("GEOPOLITICS", 4);
    const defenceStories = pickByCategory("DEFENSE", 4);
    const diplomacyStories = pickByCategory("DIPLOMACY", 4);
    const strategicMarkets = pickByCategory("ECONOMY", 5);

    const priorityRank = { critical: 0, high: 1, medium: 2, standard: 3 };
    const prioritySorted = [...liveArticles].sort((a, b) => {
      const pa = priorityRank[a.priority] ?? 3;
      const pb = priorityRank[b.priority] ?? 3;
      if (pa !== pb) return pa - pb;
      return (
        new Date(b.published_at || b.created_at || 0).getTime() -
        new Date(a.published_at || a.created_at || 0).getTime()
      );
    });
    const mostMonitored = takeUnique(prioritySorted, 5, false);

    return {
      latestHeadlines,
      worldNews,
      geopoliticsStories,
      defenceStories,
      diplomacyStories,
      mostMonitored,
      strategicMarkets,
      usedIds
    };
  }, [filteredAll, lead, liveArticles, savedIds, hasVerifiedPhoto]);

  const wireList = useMemo(() => {
    if (!hasActiveFilter) {
      // Exclude articles already displayed in the broadsheet sections above so every card on `/` is unique
      return remainingAfterLead.filter((a) => !broadsheetData.usedIds.has(a.id));
    }
    if (spotlightPair.length === 0) return remainingAfterLead;
    const spotIds = new Set(spotlightPair.map((a) => a.id));
    return remainingAfterLead.filter((a) => !spotIds.has(a.id));
  }, [hasActiveFilter, remainingAfterLead, spotlightPair, broadsheetData.usedIds]);
  const visibleWire = useMemo(() => wireList.slice(0, visibleCount), [wireList, visibleCount]);

  // Real intelligence statistics derived directly from liveArticles
  const liveStats = useMemo(() => {
    const activeCountries = Object.keys(countryCounts).length;
    const sources = new Set();
    let securityCount = 0;
    for (const a of liveArticles) {
      if (a.source_name) sources.add(a.source_name);
      const cats = mapArticleToIntelCategories(a);
      if (cats.includes("Defence") || cats.includes("Security") || a.category === "CONFLICT") {
        securityCount += 1;
      }
    }
    return {
      total: liveArticles.length,
      activeCountries,
      securityCount,
      sourceCount: Math.max(sources.size, liveArticles.length > 0 ? 1 : 0)
    };
  }, [liveArticles, countryCounts]);

  // Regional dispatch volume for clean visual bar indicators in sidebar
  const regionalActivity = useMemo(() => {
    const regions = [
      "Indo-Pacific",
      "Middle East",
      "Europe",
      "Americas",
      "Eurasia",
      "Africa",
      "BRICS"
    ];
    const items = regions.map((region) => {
      const rk = region.toUpperCase();
      const aliases = REGION_ALIASES[rk] || [rk];
      const count = liveArticles.filter((a) => {
        const text = `${a.title || ""} ${a.summary || ""} ${a.region || ""} ${a.theater || ""}`.toUpperCase();
        return (
          (a.region || "").toUpperCase() === rk ||
          (a.theater || "").toUpperCase() === rk ||
          aliases.some((k) => text.includes(k))
        );
      }).length;
      return { region, count };
    });
    const maxCount = Math.max(1, ...items.map((i) => i.count));
    return items.map((i) => ({ ...i, pct: Math.round((i.count / maxCount) * 100) }));
  }, [liveArticles]);

  // Top active country hubs for the desktop right sidebar
  const topActiveCountries = useMemo(() => {
    return FEATURED_COUNTRIES.slice(0, 12)
      .map((name) => ({
        name,
        profile: getCountryProfile(name),
        count: countryCounts[name] || 0
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [countryCounts]);

  const visibleSpots =
    hotspotFilter === "All"
      ? HOTSPOTS
      : HOTSPOTS.filter((h) => h.type === hotspotFilter);

  const lastUpdatedLabel = formatPublishedTimestamp(lastUpdated, clientNowMs);
  const latestStoryLabel = formatPublishedTimestamp(
    latestPublishedAt || liveArticles[0]?.published_at || liveArticles[0]?.created_at,
    clientNowMs
  );

  const activeSectionHeading = myWireOnly
    ? "My Personalized Intelligence Wire"
    : selectedCountry !== "ALL"
      ? `${selectedCountry} Intelligence Wire`
      : selectedRegion !== "ALL"
        ? `${selectedRegion} Regional Desk`
        : selectedCategory !== "ALL"
          ? `${getCategoryDisplayTitle(selectedCategory)} Desk`
          : activeNavId === "latest-intelligence"
            ? "Latest Global Intelligence"
            : "Global Intelligence Wire";

  const waBase = "https://api.whatsapp.com/send?text=";

  const renderCountryBadges = (article) => {
    const countries = getArticleCountries(article);
    if (countries.length === 0) return null;

    return (
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        {countries.map((country) => {
          const isPrimary = normalizeCountryName(article.primary_country) === country;
          const isActive = selectedCountry === country;
          return (
            <button
              key={country}
              type="button"
              onClick={(e) => openCountryPopup(country, e)}
              title={`Open options for ${country}`}
              className={`font-mono text-[10px] px-2 py-0.5 border transition-colors cursor-pointer ${
                isActive
                  ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-bold"
                  : isPrimary
                    ? "bg-[#111111] dark:bg-[#12313A] text-white dark:text-[#F3F2ED] border-[#111111] dark:border-[#247C83] hover:bg-[#C81E1E] hover:border-[#C81E1E] dark:hover:border-[#E99A38] font-medium"
                    : "bg-[#F8F8F7] dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-[#D1D5DB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
              }`}
            >
              {country}
            </button>
          );
        })}
      </div>
    );
  };

  // Top Header active states
  const isHomeActive =
    activeNavId === "global-overview" &&
    selectedCountry === "ALL" &&
    selectedCategory === "ALL" &&
    selectedRegion === "ALL";
  const isWorldActive =
    activeNavId === "latest-intelligence" || selectedRegion !== "ALL";
  const isIndiaActive = selectedCountry === "India";
  const isDefenceActive =
    selectedCountry === "ALL" &&
    (selectedCategory === "DEFENSE" || selectedCategory === "CONFLICT");
  const isEconomyActive =
    selectedCountry === "ALL" &&
    (selectedCategory === "ECONOMY" || selectedCategory === "SANCTIONS");

  const getHeaderLinkClass = (active) =>
    `relative py-1.5 text-[13px] font-semibold tracking-[0.01em] whitespace-nowrap transition-colors ${
      active
        ? "text-[#C81E1E] dark:text-[#E99A38] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#C81E1E] dark:after:bg-[#E99A38]"
        : "text-[#111111] dark:text-[#AAB6C0] hover:text-[#C81E1E] dark:hover:text-[#F3F2ED]"
    }`;

  const tickerHeadlines = useMemo(() => liveArticles.slice(0, 6), [liveArticles]);

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen overflow-x-clip bg-[#F8F8F7] dark:bg-[#080E15] text-[#111111] dark:text-[#F3F2ED] transition-colors duration-200">
        {/* READING PROGRESS INDICATOR */}
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-transparent pointer-events-none"
        >
          <div
            ref={scrollBarRef}
            className="h-full bg-[#C81E1E] dark:bg-[#E99A38] origin-left transition-transform duration-100 ease-out"
            style={{ transform: "scaleX(0)" }}
          />
        </div>

        <div className="max-w-[1380px] mx-auto bg-white dark:bg-[#080E15] border-x border-[#E5E7EB] dark:border-[#12313A] min-h-screen">
          {/* TIER 1: LIVE INTELLIGENCE TELEMETRY COMMAND STRIP */}
          <div className="px-4 sm:px-6 lg:px-8 py-2 bg-[#F8F8F7] dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-b border-[#E5E7EB] dark:border-[#12313A] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[#C81E1E] dark:text-[#F3F2ED] font-bold uppercase tracking-[0.12em]">
                <span className="live-red-dot" aria-hidden="true" />
                LIVE WIRE
              </span>
              <span aria-hidden="true" className="text-[#D1D5DB] dark:text-[#247C83]">|</span>
              <LiveIstClock />
              {latestStoryLabel && (
                <>
                  <span aria-hidden="true" className="hidden md:inline text-[#D1D5DB] dark:text-[#247C83]">·</span>
                  <span className="hidden md:inline text-[#525252] dark:text-[#AAB6C0]">
                    Latest story:{" "}
                    <strong className="text-[#111111] dark:text-[#F3F2ED] font-medium">{latestStoryLabel}</strong>
                  </span>
                </>
              )}
              {lastUpdatedLabel && (
                <>
                  <span aria-hidden="true" className="hidden xl:inline text-[#D1D5DB] dark:text-[#247C83]">·</span>
                  <span className="hidden xl:inline-flex items-center gap-1 text-[#525252] dark:text-[#AAB6C0]">
                    <Clock size={11} strokeWidth={1.75} aria-hidden="true" />
                    Refreshed {lastUpdatedLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="hidden lg:flex items-center gap-3.5 pr-3 border-r border-[#D1D5DB] dark:border-[#12313A] text-[10px] uppercase tracking-[0.12em]">
                <Link
                  href="/intelligence?tab=briefing"
                  className="text-[#374151] dark:text-[#AAB6C0] hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors"
                >
                  Daily Briefing
                </Link>
                <Link
                  href="/intelligence?tab=risk"
                  className="text-[#374151] dark:text-[#AAB6C0] hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors"
                >
                  Risk Monitor
                </Link>
                <Link
                  href="/intelligence?tab=compare"
                  className="text-[#374151] dark:text-[#AAB6C0] hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors"
                >
                  Compare
                </Link>
                <Link
                  href="/intelligence?tab=quiz"
                  className="text-[#374151] dark:text-[#AAB6C0] hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors"
                >
                  Daily Quiz
                </Link>
              </div>

              <SyncCountdownLabel
                syncCycleKey={syncCycleKey}
                nextScheduledUpdateTitle={
                  nextScheduledUpdate
                    ? `Next 5-minute sync around ${formatPublishedTimestamp(nextScheduledUpdate, clientNowMs)}`
                    : "Automatic 5-minute refresh active"
                }
              />

              <button
                type="button"
                onClick={() => refreshArticles({ force: true, silent: false })}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#D1D5DB] dark:border-[#247C83] bg-white dark:bg-[#12313A] hover:border-[#111111] dark:hover:border-[#E99A38] text-[#111111] dark:text-[#F3F2ED] text-[10px] font-semibold transition-all disabled:opacity-50"
              >
                <RefreshCw
                  size={11}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className={isRefreshing ? "animate-spin text-[#C81E1E] dark:text-[#E99A38]" : "text-[#525252] dark:text-[#AAB6C0]"}
                />
                <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
              </button>
            </div>
          </div>

          {/* TIER 2: RESPONSIVE STICKY EDITORIAL HEADER (ORIGINAL TEXT-ONLY BRANDING, ZERO MOBILE OVERLAP) */}
          <header className="sticky top-0 z-40 px-3.5 sm:px-6 lg:px-8 py-2.5 lg:py-3 border-b-2 border-[#111111] dark:border-[#247C83]/70 bg-white/95 dark:bg-[#080E15]/95 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              {/* ZONE 1: Desktop Hamburger + Original GEOPOLITIC.IN Wordmark */}
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                  aria-expanded={menuOpen}
                  aria-controls="geopolitic-nav-drawer"
                  className={`hidden lg:flex w-10 h-10 shrink-0 items-center justify-center border transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C81E1E] dark:focus-visible:ring-[#E99A38] ${
                    menuOpen
                      ? "bg-[#111111] dark:bg-[#12313A] border-[#111111] dark:border-[#E99A38]"
                      : "bg-[#F8F8F7] dark:bg-[#101923] border-[#D1D5DB] dark:border-[#247C83] hover:border-[#111111] dark:hover:border-[#E99A38]"
                  }`}
                >
                  <span className="relative w-4 h-3 flex flex-col justify-between items-center">
                    <span
                      className={`block h-[1.5px] w-4 transition-transform duration-200 ease-out origin-center ${
                        menuOpen
                          ? "bg-white dark:bg-[#F3F2ED] translate-y-[5.25px] rotate-45"
                          : "bg-[#111111] dark:bg-[#F3F2ED]"
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 transition-opacity duration-150 ${
                        menuOpen
                          ? "opacity-0 bg-white dark:bg-[#F3F2ED]"
                          : "opacity-100 bg-[#111111] dark:bg-[#F3F2ED]"
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 transition-transform duration-200 ease-out origin-center ${
                        menuOpen
                          ? "bg-white dark:bg-[#F3F2ED] -translate-y-[5.25px] -rotate-45"
                          : "bg-[#111111] dark:bg-[#F3F2ED]"
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("global-overview")}
                  className="text-left min-w-0 focus-visible:outline-none group"
                >
                  <GeopoliticBrand
                    as="h1"
                    size="md"
                    showTagline
                    taglineClassName="hidden sm:block"
                  />
                </button>
              </div>

              {/* MOBILE-ONLY RIGHT CONTROLS (Row 1: Theme + Hamburger — Guaranteed Zero Overlap on 320px+) */}
              <div className="flex lg:hidden items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle reading theme"
                  title={darkMode ? "Switch to White Editorial Mode" : "Switch to Night Mode"}
                  className="w-9 h-9 flex items-center justify-center bg-[#F8F8F7] dark:bg-[#101923] border border-[#D1D5DB] dark:border-[#247C83] text-[#111111] dark:text-[#F3F2ED] hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors"
                >
                  {darkMode ? (
                    <Sun size={15} strokeWidth={1.75} aria-hidden="true" className="text-[#E99A38]" />
                  ) : (
                    <Moon size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                  aria-expanded={menuOpen}
                  aria-controls="geopolitic-nav-drawer"
                  className={`w-9 h-9 shrink-0 flex items-center justify-center border transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C81E1E] dark:focus-visible:ring-[#E99A38] ${
                    menuOpen
                      ? "bg-[#111111] dark:bg-[#12313A] border-[#111111] dark:border-[#E99A38]"
                      : "bg-[#F8F8F7] dark:bg-[#101923] border-[#D1D5DB] dark:border-[#247C83] hover:border-[#111111] dark:hover:border-[#E99A38]"
                  }`}
                >
                  <span className="relative w-4 h-3 flex flex-col justify-between items-center">
                    <span
                      className={`block h-[1.5px] w-4 transition-transform duration-200 ease-out origin-center ${
                        menuOpen
                          ? "bg-white dark:bg-[#F3F2ED] translate-y-[5.25px] rotate-45"
                          : "bg-[#111111] dark:bg-[#F3F2ED]"
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 transition-opacity duration-150 ${
                        menuOpen
                          ? "opacity-0 bg-white dark:bg-[#F3F2ED]"
                          : "opacity-100 bg-[#111111] dark:bg-[#F3F2ED]"
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 transition-transform duration-200 ease-out origin-center ${
                        menuOpen
                          ? "bg-white dark:bg-[#F3F2ED] -translate-y-[5.25px] -rotate-45"
                          : "bg-[#111111] dark:bg-[#F3F2ED]"
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* ZONE 2: Primary Desktop Navigation + Intelligence Hub Dropdown */}
              <nav
                aria-label="Primary sections"
                className="hidden xl:flex items-center gap-5"
              >
                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("global-overview")}
                  className={getHeaderLinkClass(isHomeActive && !myWireOnly)}
                >
                  Home
                </button>
                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("latest-intelligence")}
                  className={getHeaderLinkClass(isWorldActive)}
                >
                  World
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectCountry("India", { scrollToFeed: true })}
                  className={getHeaderLinkClass(isIndiaActive)}
                >
                  India
                </button>
                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("defence-security")}
                  className={getHeaderLinkClass(isDefenceActive)}
                >
                  Defence
                </button>
                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("world-economy")}
                  className={getHeaderLinkClass(isEconomyActive)}
                >
                  Economy
                </button>

                {/* Intelligence Hub Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIntelHubOpen((prev) => !prev)}
                    aria-expanded={intelHubOpen}
                    className="inline-flex items-center gap-1.5 py-1.5 text-[13px] font-semibold tracking-[0.01em] text-[#111111] dark:text-[#AAB6C0] hover:text-[#C81E1E] dark:hover:text-[#F3F2ED] transition-colors whitespace-nowrap"
                  >
                    <Radar size={14} strokeWidth={1.75} className="text-[#C81E1E] dark:text-[#247C83]" />
                    <span>Intelligence Hub</span>
                    <ChevronDown
                      size={12}
                      className={`transition-transform duration-150 ${intelHubOpen ? "rotate-180 text-[#C81E1E] dark:text-[#E99A38]" : ""}`}
                    />
                  </button>

                  {intelHubOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIntelHubOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="absolute left-0 mt-2.5 z-50 w-64 bg-white dark:bg-[#101923] border-2 border-[#111111] dark:border-[#247C83] shadow-editorial p-1.5 space-y-0.5 text-xs">
                        {[
                          { href: "/intelligence?tab=briefing", label: "Daily Intelligence Briefing", Icon: FileText },
                          { href: "/intelligence?tab=risk", label: "Geopolitical Risk Monitor", Icon: Radar },
                          { href: "/intelligence?tab=conflicts", label: "Global Conflict Tracker", Icon: ShieldAlert },
                          { href: "/intelligence?tab=compare", label: "Compare Any 2 Countries", Icon: Scale },
                          { href: "/intelligence?tab=timeline", label: "Geopolitical Timeline", Icon: History },
                          { href: "/intelligence?tab=my-feed", label: "My Personalized Wire", Icon: Bookmark },
                          { href: "/intelligence?tab=quiz", label: "Daily Knowledge Quiz", Icon: Brain }
                        ].map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setIntelHubOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2.5 text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#12313A] transition-colors group"
                          >
                            <item.Icon size={14} className="text-[#525252] dark:text-[#247C83] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38]" />
                            <span className="font-medium">{item.label}</span>
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </nav>

              {/* ZONE 3: DESKTOP ACTION SUITE (Exam Essentials, Brief Scroll, Search, Theme, Login, PRO/ELITE) */}
              <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 shrink-0">
                <Link
                  href="/exam-essentials"
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 bg-[#F8F8F7] dark:bg-[#101923] border border-[#D1D5DB] dark:border-[#247C83] hover:border-[#111111] dark:hover:border-[#E99A38] text-[#111111] dark:text-[#F3F2ED] font-mono text-[11px] font-semibold tracking-wide transition-all whitespace-nowrap"
                >
                  <GraduationCap size={14} strokeWidth={1.75} aria-hidden="true" className="text-[#C81E1E] dark:text-[#247C83]" />
                  <span>EXAM ESSENTIALS</span>
                </Link>

                <Link
                  href={
                    selectedCountry !== "ALL"
                      ? `/brief-scroll?country=${encodeURIComponent(selectedCountry)}`
                      : "/brief-scroll"
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 bg-[#111111] dark:bg-[#12313A] border border-[#111111] dark:border-[#247C83] hover:bg-[#C81E1E] hover:border-[#C81E1E] dark:hover:border-[#E99A38] text-white dark:text-[#F3F2ED] font-mono text-[11px] font-semibold tracking-wide transition-all whitespace-nowrap"
                >
                  <Zap size={13} strokeWidth={2} aria-hidden="true" className="text-[#FDE047] dark:text-[#E99A38]" />
                  <span>BRIEF SCROLL</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setShowSearch((prev) => !prev)}
                  aria-label="Toggle search"
                  aria-expanded={showSearch}
                  className={`w-9 h-9 flex items-center justify-center border transition-colors ${
                    showSearch
                      ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38]"
                      : "bg-[#F8F8F7] dark:bg-[#101923] border-[#D1D5DB] dark:border-[#247C83] text-[#111111] dark:text-[#AAB6C0] hover:border-[#111111] dark:hover:border-[#E99A38] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                  }`}
                >
                  {showSearch ? (
                    <X size={15} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Search size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle reading theme"
                  title={darkMode ? "Switch to White Editorial Mode" : "Switch to Night Mode"}
                  className="w-9 h-9 flex items-center justify-center bg-[#F8F8F7] dark:bg-[#101923] border border-[#D1D5DB] dark:border-[#247C83] text-[#111111] dark:text-[#AAB6C0] hover:border-[#111111] dark:hover:border-[#E99A38] hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors"
                >
                  {darkMode ? (
                    <Sun size={15} strokeWidth={1.75} aria-hidden="true" className="text-[#E99A38]" />
                  ) : (
                    <Moon size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      user ? setAccountMenuOpen((prev) => !prev) : setShowAuthModal(true)
                    }
                    aria-expanded={user ? accountMenuOpen : undefined}
                    aria-label={user ? "Account options" : "Sign in"}
                    className="h-9 px-2.5 xl:px-3 bg-[#F8F8F7] dark:bg-[#101923] border border-[#D1D5DB] dark:border-[#247C83] hover:border-[#111111] dark:hover:border-[#E99A38] flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#111111] dark:text-[#F3F2ED] transition-colors whitespace-nowrap"
                  >
                    {user ? (
                      <>
                        <User size={13} strokeWidth={1.85} aria-hidden="true" className="text-[#525252] dark:text-[#247C83]" />
                        <span>ACCOUNT</span>
                        <ChevronDown size={12} />
                      </>
                    ) : (
                      <>
                        <LogIn size={13} strokeWidth={1.85} aria-hidden="true" className="text-[#525252] dark:text-[#247C83]" />
                        <span>LOGIN</span>
                      </>
                    )}
                  </button>

                  {user && accountMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setAccountMenuOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="absolute right-0 mt-2 z-50 w-56 bg-white dark:bg-[#101923] border-2 border-[#111111] dark:border-[#247C83] shadow-editorial py-1.5 text-xs">
                        <div className="px-3 py-2 border-b border-[#E5E7EB] dark:border-[#12313A] font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] truncate">
                          {user.email}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            handleDrawerNavigate("saved-articles");
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#12313A] text-left"
                        >
                          <span className="flex items-center gap-2">
                            <Bookmark size={14} className="text-[#525252] dark:text-[#247C83]" />
                            <span>Saved Articles</span>
                          </span>
                          <span className="font-mono text-[10px] tabular-nums text-[#C81E1E] dark:text-[#E99A38] font-bold">
                            {savedIds.length}
                          </span>
                        </button>
                        <Link
                          href="/intelligence?tab=my-feed"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#12313A]"
                        >
                          <Sparkles size={14} className="text-[#C81E1E] dark:text-[#E99A38]" />
                          <span>My Personalized Wire</span>
                        </Link>
                        <div className="my-1 border-t border-[#E5E7EB] dark:border-[#12313A]" />
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            handleAuthToggle();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-[#C81E1E] dark:text-[#E99A38] hover:bg-[#F8F8F7] dark:hover:bg-[#12313A] text-left font-medium"
                        >
                          <LogOut size={14} />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* PRO / ELITE Primary CTA */}
                <button
                  type="button"
                  onClick={() => setShowProModal(true)}
                  className="h-9 px-3 font-mono text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 border transition-all whitespace-nowrap bg-[#C81E1E] hover:bg-[#991B1B] text-white border-[#C81E1E] dark:bg-[#E99A38] dark:hover:bg-[#F2A64A] dark:text-[#080E15] dark:border-[#E99A38]"
                >
                  <Crown size={13} strokeWidth={2} aria-hidden="true" />
                  <span>
                    {subscriptionTier === "ELITE"
                      ? "ELITE"
                      : subscriptionTier === "PRO"
                        ? "PRO"
                        : "PRO / ELITE"}
                  </span>
                </button>
              </div>
            </div>

            {/* MOBILE & TABLET ROW 2: Dedicated Non-Overlapping Quick Action Strip */}
            <div className="lg:hidden mt-2.5 pt-2.5 border-t border-[#E5E7EB] dark:border-[#12313A] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 py-0.5">
                <button
                  type="button"
                  onClick={() => setShowSearch((prev) => !prev)}
                  aria-label="Toggle search"
                  aria-expanded={showSearch}
                  className={`shrink-0 h-8 px-2.5 border inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                    showSearch
                      ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38]"
                      : "bg-[#F8F8F7] dark:bg-[#101923] border-[#D1D5DB] dark:border-[#247C83] text-[#111111] dark:text-[#F3F2ED]"
                  }`}
                >
                  {showSearch ? (
                    <X size={13} strokeWidth={1.85} aria-hidden="true" />
                  ) : (
                    <Search size={13} strokeWidth={1.85} aria-hidden="true" className="text-[#525252] dark:text-[#AAB6C0]" />
                  )}
                  <span>Search</span>
                </button>

                <Link
                  href={
                    selectedCountry !== "ALL"
                      ? `/brief-scroll?country=${encodeURIComponent(selectedCountry)}`
                      : "/brief-scroll"
                  }
                  className="shrink-0 h-8 px-2.5 bg-[#111111] dark:bg-[#12313A] border border-[#111111] dark:border-[#247C83] text-white dark:text-[#F3F2ED] font-mono text-[10.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Zap size={12} strokeWidth={2} aria-hidden="true" className="text-[#FDE047] dark:text-[#E99A38]" />
                  <span>Brief Scroll</span>
                </Link>

                <Link
                  href="/exam-essentials"
                  className="shrink-0 h-8 px-2.5 bg-[#F8F8F7] dark:bg-[#101923] border border-[#D1D5DB] dark:border-[#247C83] text-[#111111] dark:text-[#F3F2ED] font-mono text-[10.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <GraduationCap size={13} strokeWidth={1.75} aria-hidden="true" className="text-[#C81E1E] dark:text-[#247C83]" />
                  <span>Exams</span>
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    user ? handleDrawerNavigate("saved-articles") : setShowAuthModal(true)
                  }
                  className="shrink-0 h-8 px-2.5 bg-[#F8F8F7] dark:bg-[#101923] border border-[#D1D5DB] dark:border-[#247C83] text-[#111111] dark:text-[#F3F2ED] font-mono text-[10.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  {user ? (
                    <>
                      <User size={12} strokeWidth={1.85} aria-hidden="true" className="text-[#525252] dark:text-[#247C83]" />
                      <span>Account</span>
                    </>
                  ) : (
                    <>
                      <LogIn size={12} strokeWidth={1.85} aria-hidden="true" className="text-[#525252] dark:text-[#247C83]" />
                      <span>Login</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowProModal(true)}
                className="shrink-0 h-8 px-2.5 sm:px-3 font-mono text-[10.5px] font-bold tracking-wider uppercase inline-flex items-center gap-1.5 border transition-all whitespace-nowrap bg-[#C81E1E] hover:bg-[#991B1B] text-white border-[#C81E1E] dark:bg-[#E99A38] dark:hover:bg-[#F2A64A] dark:text-[#080E15] dark:border-[#E99A38]"
              >
                <Crown size={12} strokeWidth={2} aria-hidden="true" />
                <span>
                  {subscriptionTier === "ELITE"
                    ? "ELITE"
                    : subscriptionTier === "PRO"
                      ? "PRO"
                      : "PRO / ELITE"}
                </span>
              </button>
            </div>
          </header>

          {/* EXPANDABLE SEARCH DRAWER */}
          {showSearch && (
            <div className="px-4 sm:px-6 lg:px-8 py-3.5 bg-[#F8F8F7] dark:bg-[#101923] border-b border-[#E5E7EB] dark:border-[#12313A]">
              <div className="relative max-w-2xl">
                <Search
                  size={15}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#525252] dark:text-[#AAB6C0] pointer-events-none"
                />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Search countries, headlines, defence, diplomacy, economy, sanctions..."
                  aria-label="Search geopolitical news"
                  className="w-full pl-10 pr-10 py-2.5 text-xs font-mono bg-white dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] focus:outline-none focus:border-[#111111] dark:focus:border-[#E99A38] text-[#111111] dark:text-[#F3F2ED] placeholder:text-[#737373] dark:placeholder:text-[#AAB6C0]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search query"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                  >
                    <X size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {refreshBanner && (
            <div
              className={`px-4 sm:px-6 lg:px-8 py-2.5 border-b font-mono text-[11px] flex items-center justify-between gap-2 ${
                refreshBanner.tone === "warn"
                  ? "bg-[#FEF2F2] dark:bg-[#12313A] border-[#FECACA] dark:border-[#E99A38]/40 text-[#991B1B] dark:text-[#E99A38]"
                  : "bg-[#F8F8F7] dark:bg-[#101923] border-[#E5E7EB] dark:border-[#12313A] text-[#374151] dark:text-[#AAB6C0]"
              }`}
            >
              <span>{refreshBanner.text}</span>
              <button
                type="button"
                onClick={() => setRefreshBanner(null)}
                aria-label="Dismiss notification"
                className="text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
              >
                <X size={13} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* TIER 3A: THEATERS BAR */}
          <div className="px-4 sm:px-6 lg:px-8 py-2 bg-[#F8F8F7] dark:bg-[#101923] border-b border-[#E5E7EB] dark:border-[#12313A] flex items-center gap-2.5 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#AAB6C0] shrink-0 pr-2.5 border-r border-[#D1D5DB] dark:border-[#247C83]/50">
              <MapPin size={12} strokeWidth={1.85} aria-hidden="true" className="text-[#C81E1E] dark:text-[#E99A38]" />
              THEATERS
            </span>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0">
              {TOP_THEATERS.map((theater) => {
                const isSelected =
                  theater.kind === "reset"
                    ? !myWireOnly && selectedCountry === "ALL" && selectedRegion === "ALL"
                    : theater.kind === "mywire"
                      ? myWireOnly
                      : theater.kind === "country"
                        ? !myWireOnly && selectedCountry === theater.id
                        : !myWireOnly && selectedRegion === theater.id;

                return (
                  <button
                    key={theater.id}
                    type="button"
                    onClick={() => {
                      if (theater.kind === "reset") {
                        handleDrawerNavigate("global-overview");
                      } else if (theater.kind === "mywire") {
                        setSelectedCountry("ALL");
                        setSelectedRegion("ALL");
                        setSelectedCategory("ALL");
                        setMyWireOnly(true);
                        setVisibleCount(PAGE_SIZE);
                      } else if (theater.kind === "country") {
                        handleSelectCountry(theater.id, { scrollToFeed: true });
                      } else {
                        handleSelectRegion(theater.id);
                      }
                    }}
                    className={`shrink-0 h-7 px-2.5 border text-[10px] font-semibold tracking-wider uppercase transition-all whitespace-nowrap ${
                      isSelected
                        ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38]"
                        : "bg-white dark:bg-[#080E15] text-[#374151] dark:text-[#AAB6C0] border-[#D1D5DB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                    }`}
                  >
                    {theater.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* TIER 3B: COUNTRIES QUICK BAR + SEARCHABLE 190+ COUNTRY DIRECTORY */}
          <div
            ref={countriesBarRef}
            id="countries-bar"
            className="relative px-4 sm:px-6 lg:px-8 py-2 bg-white dark:bg-[#080E15] border-b border-[#E5E7EB] dark:border-[#12313A] flex items-center gap-2.5 font-mono text-[11px]"
          >
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setCountryDirectoryOpen((prev) => !prev)}
                aria-expanded={countryDirectoryOpen}
                className="h-8 px-2.5 border border-[#D1D5DB] dark:border-[#247C83] bg-[#F8F8F7] dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] flex items-center gap-1.5 text-[#111111] dark:text-[#F3F2ED] font-semibold whitespace-nowrap transition-colors"
              >
                <Globe size={13} strokeWidth={1.75} aria-hidden="true" className="text-[#C81E1E] dark:text-[#247C83]" />
                <span>COUNTRIES</span>
                <ChevronDown
                  size={12}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${
                    countryDirectoryOpen ? "rotate-180 text-[#C81E1E] dark:text-[#E99A38]" : ""
                  }`}
                />
              </button>

              {countryDirectoryOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setCountryDirectoryOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute left-0 mt-2 z-50 w-72 sm:w-80 bg-white dark:bg-[#101923] border-2 border-[#111111] dark:border-[#247C83] shadow-editorial overflow-hidden">
                    <div className="p-2.5 border-b border-[#E5E7EB] dark:border-[#12313A]">
                      <div className="relative">
                        <Search
                          size={13}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#525252] dark:text-[#AAB6C0]"
                        />
                        <input
                          type="text"
                          value={countryDirectorySearch}
                          onChange={(e) => setCountryDirectorySearch(e.target.value)}
                          placeholder="Find any country or capital..."
                          aria-label="Find any country"
                          className="w-full pl-8 pr-2.5 py-1.5 bg-[#F8F8F7] dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] text-xs font-mono text-[#111111] dark:text-[#F3F2ED] placeholder:text-[#737373] dark:placeholder:text-[#AAB6C0] focus:outline-none focus:border-[#111111] dark:focus:border-[#E99A38]"
                        />
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => handleSelectCountry("ALL", { scrollToFeed: true })}
                        className={`w-full flex items-center justify-between px-2.5 py-2 text-xs transition-colors ${
                          selectedCountry === "ALL"
                            ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] font-semibold"
                            : "text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#12313A]"
                        }`}
                      >
                        <span>All Countries</span>
                        <span className="tabular-nums text-[10px] opacity-80">
                          {liveArticles.length}
                        </span>
                      </button>

                      {filteredDirectoryCountries.map((countryName) => {
                        const p = getCountryProfile(countryName);
                        const count = countryCounts[countryName] || 0;
                        const isSelected = selectedCountry === countryName;
                        return (
                          <div
                            key={countryName}
                            className={`flex items-center justify-between gap-1 transition-colors ${
                              isSelected
                                ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15]"
                                : "hover:bg-[#F8F8F7] dark:hover:bg-[#12313A]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                handleSelectCountry(countryName, { scrollToFeed: true })
                              }
                              className="flex-1 flex items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs min-w-0"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span>{p?.flag || "🌐"}</span>
                                <span className="truncate font-medium">{countryName}</span>
                              </span>
                              <span className="tabular-nums text-[10px] opacity-75 shrink-0">
                                {count}
                              </span>
                            </button>
                            <Link
                              href={`/country/${p?.slug || getCountrySlug(countryName)}`}
                              onClick={() => setCountryDirectoryOpen(false)}
                              className={`px-2 py-1.5 text-[10px] border-l shrink-0 ${
                                isSelected
                                  ? "border-white/20 dark:border-[#080E15]/25 text-white dark:text-[#080E15] font-semibold"
                                  : "border-[#E5E7EB] dark:border-[#12313A] text-[#C81E1E] dark:text-[#E99A38] hover:underline"
                              }`}
                            >
                              Hub →
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0">
              <button
                type="button"
                onClick={() => handleSelectCountry("ALL", { scrollToFeed: true })}
                className={`shrink-0 h-8 px-2.5 border transition-colors whitespace-nowrap ${
                  selectedCountry === "ALL" && selectedRegion === "ALL" && !myWireOnly
                    ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-semibold"
                    : "bg-[#F8F8F7] dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-[#D1D5DB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                }`}
              >
                All ({liveArticles.length})
              </button>

              {FEATURED_COUNTRIES.map((country) => {
                const count = countryCounts[country] || 0;
                const isSelected = selectedCountry === country;
                return (
                  <button
                    key={country}
                    type="button"
                    onClick={(e) => openCountryPopup(country, e)}
                    className={`shrink-0 h-8 px-2.5 border transition-colors whitespace-nowrap ${
                      isSelected
                        ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-semibold"
                        : "bg-[#F8F8F7] dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-[#D1D5DB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                    }`}
                  >
                    {country}
                    {count > 0 && (
                      <span className="ml-1 opacity-70 text-[10px] tabular-nums">
                        ({count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* TIER 3C: BREAKING NEWS MARQUEE TICKER */}
          {tickerHeadlines.length > 0 && (
            <div className="bg-white dark:bg-[#101923] text-[#111111] dark:text-[#F3F2ED] border-b border-[#E5E7EB] dark:border-[#12313A] flex items-center overflow-hidden font-mono text-xs">
              <span className="px-3 sm:px-4 py-2 bg-[#C81E1E] dark:bg-[#E99A38] text-white dark:text-[#080E15] font-bold text-[10px] tracking-[0.18em] uppercase shrink-0 flex items-center gap-1.5 z-10">
                <span className="w-1.5 h-1.5 rounded-full bg-white dark:bg-[#080E15] animate-pulse" aria-hidden="true" />
                BREAKING
              </span>
              <div className="flex-1 overflow-hidden py-2 geo-ticker-mask">
                <div
                  key={syncCycleKey}
                  className={`geo-ticker-track geo-ticker-arrive${tickerPaused ? " geo-ticker-paused" : ""}`}
                >
                  {[...tickerHeadlines, ...tickerHeadlines].map((item, idx) => (
                    <Link
                      key={`${item.id}-${idx}`}
                      href={`/news/${generateArticleSlug(item)}`}
                      className="inline-flex items-center gap-3 px-5 text-[#111111] dark:text-[#F3F2ED] hover:text-[#C81E1E] dark:hover:text-[#F2A64A] whitespace-nowrap transition-colors"
                    >
                      <span className="text-[#C81E1E] dark:text-[#E99A38] text-[9px]">◆</span>
                      <span className="font-sans text-[12.5px] font-medium">{item.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTickerPaused((prev) => !prev)}
                aria-pressed={tickerPaused}
                aria-label={tickerPaused ? "Resume breaking news ticker" : "Pause breaking news ticker"}
                title={tickerPaused ? "Resume ticker" : "Pause ticker"}
                className="shrink-0 px-2.5 py-2 border-l border-[#E5E7EB] dark:border-[#12313A] text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#E99A38] transition-colors"
              >
                {tickerPaused ? (
                  <Play size={12} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Pause size={12} strokeWidth={2} aria-hidden="true" />
                )}
              </button>
            </div>
          )}

          {/* VERIFIED GLOBAL MARKETS BAR (ONLY RENDERS WHEN REAL QUOTES ARE AVAILABLE) */}
          <VerifiedMarketsBar quotes={marketQuotes} />

          {/* DEFAULT HOMEPAGE BROADSHEET EDITION (WHEN NO FILTER IS ACTIVE) */}
          {!hasActiveFilter && (
            <>
              <LeadAndLatestSection
                lead={lead}
                latestHeadlines={broadsheetData.latestHeadlines}
                savedIds={savedIds}
                failedImages={failedImages}
                onMarkImageFailed={markImageFailed}
                onToggleSave={toggleSave}
                onOpenCountryPopup={openCountryPopup}
                selectedCountry={selectedCountry}
              />

              {/* INTELLIGENCE COMMAND QUICK-LAUNCH & LIVE STATISTICS STRIP */}
              <section className="relative z-10 px-4 sm:px-6 lg:px-8 py-5 border-b-2 border-[#111111] dark:border-[#247C83]/50 bg-[#F8F8F7] dark:bg-[#101923]">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#12313A]">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#C81E1E] dark:text-[#E99A38] font-bold">
                      BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
                    </p>
                    <p className="text-xs sm:text-sm text-[#374151] dark:text-[#AAB6C0] mt-1.5 max-w-2xl leading-relaxed">
                      International geopolitical intelligence — multi-source dispatches, country hubs, conflict risk radar, and daily strategic briefings.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    {[
                      { href: "/intelligence?tab=briefing", label: "Daily Briefing", Icon: FileText },
                      { href: "/intelligence?tab=risk", label: "Risk Monitor", Icon: Radar },
                      { href: "/intelligence?tab=compare", label: "Compare Nations", Icon: Scale },
                      { href: "/intelligence?tab=timeline", label: "Timeline", Icon: History },
                      { href: "/intelligence?tab=quiz", label: "Daily Quiz", Icon: Brain }
                    ].map((tool) => (
                      <Link
                        key={tool.href}
                        href={tool.href}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] hover:border-[#111111] dark:hover:border-[#E99A38] font-mono text-[11px] font-semibold text-[#111111] dark:text-[#F3F2ED] transition-all whitespace-nowrap group"
                      >
                        <tool.Icon size={13} strokeWidth={1.75} className="text-[#C81E1E] dark:text-[#247C83] group-hover:text-[#111111] dark:group-hover:text-[#E99A38]" />
                        <span>{tool.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Live Intelligence Statistics Bar (100% Real Computed Counts) */}
                <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252] dark:text-[#AAB6C0]">
                      Live Dispatches
                    </p>
                    <p className="font-mono text-xl sm:text-2xl font-bold text-[#111111] dark:text-[#F3F2ED] tabular-nums mt-0.5">
                      {liveStats.total}
                    </p>
                  </div>
                  <div className="sm:border-l sm:border-[#D1D5DB] sm:dark:border-[#12313A] sm:pl-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252] dark:text-[#AAB6C0]">
                      Nations Tracked
                    </p>
                    <p className="font-mono text-xl sm:text-2xl font-bold text-[#111111] dark:text-[#F3F2ED] tabular-nums mt-0.5">
                      {liveStats.activeCountries}
                    </p>
                  </div>
                  <div className="sm:border-l sm:border-[#D1D5DB] sm:dark:border-[#12313A] sm:pl-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] font-semibold">
                      Security Signals
                    </p>
                    <p className="font-mono text-xl sm:text-2xl font-bold text-[#C81E1E] dark:text-[#E99A38] tabular-nums mt-0.5">
                      {liveStats.securityCount}
                    </p>
                  </div>
                  <div className="sm:border-l sm:border-[#D1D5DB] sm:dark:border-[#12313A] sm:pl-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525252] dark:text-[#AAB6C0]">
                      Verified Sources
                    </p>
                    <p className="font-mono text-xl sm:text-2xl font-bold text-[#111111] dark:text-[#F3F2ED] tabular-nums mt-0.5">
                      {liveStats.sourceCount}
                    </p>
                  </div>
                </div>
              </section>

              <BroadsheetPillarsAndMonitored
                worldNews={broadsheetData.worldNews}
                geopoliticsStories={broadsheetData.geopoliticsStories}
                defenceStories={broadsheetData.defenceStories}
                diplomacyStories={broadsheetData.diplomacyStories}
                mostMonitored={broadsheetData.mostMonitored}
                strategicMarkets={broadsheetData.strategicMarkets}
                failedImages={failedImages}
                onMarkImageFailed={markImageFailed}
                onSelectCategory={handleSelectCategory}
                onSelectRegion={(r) =>
                  r === "ALL" ? handleDrawerNavigate("latest-intelligence") : handleSelectRegion(r)
                }
              />
            </>
          )}

          {/* ACTIVE CONTEXT BANNER (Country / Region / Category / Search / My Wire) */}
          <div ref={feedTopRef} className="scroll-mt-20" />
          {hasActiveFilter && (
            <div className="px-4 sm:px-6 lg:px-8 py-3 bg-[#F8F8F7] dark:bg-[#101923] text-[#111111] dark:text-[#F3F2ED] border-b-2 border-[#111111] dark:border-[#247C83] flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-[#C81E1E] dark:text-[#E99A38] font-bold uppercase tracking-wider">
                  ACTIVE DESK
                </span>
                <span aria-hidden="true" className="text-[#9CA3AF] dark:text-[#247C83]">·</span>
                <span className="font-semibold truncate">
                  {activeSectionHeading}
                </span>
                <span aria-hidden="true" className="text-[#9CA3AF] dark:text-[#247C83]">·</span>
                <span className="text-[#525252] dark:text-[#AAB6C0] tabular-nums">
                  {filteredAll.length}{" "}
                  {filteredAll.length === 1 ? "dispatch" : "dispatches"}
                </span>
                {countryLoading && countryLoading === selectedCountry && (
                  <span className="text-[#525252] dark:text-[#AAB6C0] text-[11px]">
                    · Fetching dedicated {countryLoading} reports...
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {myWireOnly && (
                  <Link
                    href="/intelligence?tab=my-feed"
                    className="px-3 py-1.5 bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A] text-[11px] font-semibold transition-colors whitespace-nowrap"
                  >
                    Customize My Wire →
                  </Link>
                )}
                {selectedCountry !== "ALL" && (
                  <Link
                    href={`/country/${getCountrySlug(selectedCountry)}`}
                    className="px-3 py-1.5 bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A] text-[11px] font-semibold transition-colors whitespace-nowrap"
                  >
                    Open {selectedCountry} Hub →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("global-overview")}
                  className="px-3 py-1.5 bg-white dark:bg-[#12313A] hover:border-[#111111] dark:hover:border-[#E99A38] text-[#111111] dark:text-[#F3F2ED] border border-[#D1D5DB] dark:border-[#247C83] text-[11px] font-semibold transition-colors whitespace-nowrap"
                >
                  Reset View
                </button>
              </div>
            </div>
          )}

          {/* MAIN INTELLIGENCE WIRE & SIDEBAR (8-COL WIRE + 4-COL COUNTRY HUBS & REGIONAL DESKS) */}
          <div className="px-4 sm:px-6 lg:px-8 py-7 lg:py-9 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 border-b-2 border-[#111111] dark:border-[#247C83]/50 bg-white dark:bg-[#080E15]">
            {/* LEFT 8 COLS: FILTERED LEAD (WHEN FILTERED) + PAGINATED INTELLIGENCE WIRE */}
            <main className="lg:col-span-8 space-y-8 min-w-0">
              {hasActiveFilter && (
                lead ? (() => {
                  const leadSlug = generateArticleSlug(lead);
                  const leadHref = `/news/${leadSlug}`;
                  const leadRecency = getRecencyTier(lead.published_at || lead.created_at, clientNowMs);
                  const leadTime = formatPublishedTimestamp(lead.published_at || lead.created_at, clientNowMs);
                  const leadReadMin = estimateReadingMinutes([lead.title, lead.summary, ...(lead.takeaways || [])]);
                  const showLeadImg = Boolean(lead.image_url && !failedImages[lead.id]);

                  return (
                    <article className="border border-[#E5E7EB] dark:border-[#12313A] bg-white dark:bg-[#101923] overflow-hidden">
                      <Link href={leadHref} prefetch={false} className="block w-full overflow-hidden group">
                        <EditorialImage
                          src={showLeadImg ? lead.image_url : null}
                          alt={lead.title}
                          variant="hero"
                          aspectClass="aspect-[16/9]"
                          priority
                          fallbackKicker="GEOPOLITIC.IN · LEAD DISPATCH"
                          fallbackRegion={lead.region || "GLOBAL"}
                          fallbackTitle={lead.title}
                          onUnavailable={() => markImageFailed(lead.id)}
                        />
                      </Link>

                      <div className="p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#525252] dark:text-[#AAB6C0] mb-2.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {leadRecency && (
                              <>
                                <span className={`uppercase tracking-wider ${leadRecency.tone}`}>
                                  {leadRecency.label}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span className="text-[#C81E1E] dark:text-[#E99A38] font-bold uppercase tracking-wider">
                              {lead.category || "Geopolitics"}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{lead.region || "Global"}</span>
                            {leadTime && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{leadTime}</span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSave(lead.id)}
                            aria-label={savedIds.includes(lead.id) ? "Remove bookmark" : "Bookmark article"}
                            className={`p-1.5 transition-colors ${
                              savedIds.includes(lead.id)
                                ? "text-[#C81E1E] dark:text-[#E99A38]"
                                : "text-[#737373] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                            }`}
                          >
                            <Bookmark
                              size={15}
                              strokeWidth={1.75}
                              fill={savedIds.includes(lead.id) ? "currentColor" : "none"}
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <h2 className="font-serif text-2xl sm:text-3xl font-extrabold leading-[1.18] text-[#111111] dark:text-[#F3F2ED] mb-3">
                          <Link
                            href={leadHref}
                            prefetch={false}
                            className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                          >
                            <HighlightedHeadline text={lead.title} />
                          </Link>
                        </h2>

                        {renderCountryBadges(lead)}

                        <p className="text-[14.5px] text-[#374151] dark:text-[#AAB6C0] leading-[1.7] mb-4">
                          {lead.summary}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-[#E5E7EB] dark:border-[#12313A] font-mono text-xs">
                          <Link
                            href={leadHref}
                            prefetch={false}
                            className="inline-flex items-center gap-1.5 text-[#C81E1E] dark:text-[#E99A38] font-bold hover:underline"
                          >
                            <span>Read Full Geopolitic.in Report</span>
                            <span aria-hidden="true">→</span>
                          </Link>
                          <span className="text-[11px] text-[#525252] dark:text-[#AAB6C0] tabular-nums">
                            {leadReadMin} min read
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })() : (
                  <div className="p-10 border border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7] dark:bg-[#101923] text-center space-y-3">
                    <p className="font-serif text-xl font-bold text-[#111111] dark:text-[#F3F2ED]">
                      {countryLoading
                        ? `Loading verified ${countryLoading} dispatches...`
                        : "No dispatches match this view"}
                    </p>
                    <p className="text-xs text-[#525252] dark:text-[#AAB6C0] max-w-md mx-auto leading-relaxed">
                      {selectedCountry !== "ALL"
                        ? `No articles currently stored match ${selectedCountry}. Return to all countries or open the ${selectedCountry} Intelligence Hub.`
                        : selectedCategory === "SAVED"
                          ? "You have not bookmarked any articles yet. Click the bookmark icon on any dispatch to save it here."
                          : "No live stories match the active filter combination. Reset filters to view the full global intelligence wire."}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      {selectedCountry !== "ALL" && (
                        <Link
                          href={`/country/${getCountrySlug(selectedCountry)}`}
                          className="px-4 py-2 bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] font-mono text-xs font-semibold hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A] transition-colors"
                        >
                          Open {selectedCountry} Hub →
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDrawerNavigate("global-overview")}
                        className="px-4 py-2 bg-white dark:bg-[#12313A] text-[#111111] dark:text-[#F3F2ED] border border-[#111111] dark:border-[#247C83] hover:border-[#C81E1E] dark:hover:border-[#E99A38] font-mono text-xs font-semibold"
                      >
                        Show All Dispatches
                      </button>
                    </div>
                  </div>
                )
              )}

              {/* SPOTLIGHT PAIR (ONLY IN FILTERED DESK MODE TO KEEP BROADSHEET CLEAN) */}
              {hasActiveFilter && spotlightPair.length > 0 && (
                <section aria-label="Featured geopolitical dispatches" className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {spotlightPair.map((item, spotIdx) => {
                    const itemHref = `/news/${generateArticleSlug(item)}`;
                    const pubTime = formatPublishedTimestamp(item.published_at || item.created_at, clientNowMs);
                    const readMin = estimateReadingMinutes([item.title, item.summary]);
                    const isSaved = savedIds.includes(item.id);
                    const showImg = Boolean(item.image_url && !failedImages[item.id]);

                    return (
                      <MotionCard
                        as="article"
                        key={item.id}
                        staggerIndex={spotIdx}
                        immediate
                        className="border border-[#E5E7EB] dark:border-[#12313A] bg-white dark:bg-[#101923] overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <Link href={itemHref} prefetch={false} className="block w-full overflow-hidden">
                            <EditorialImage
                              src={showImg ? item.image_url : null}
                              alt={item.title}
                              variant="card"
                              aspectClass="aspect-[16/10]"
                              fallbackKicker={`${item.region || "Global"} Desk`}
                              fallbackRegion={item.category || "GEOPOLITICS"}
                              onUnavailable={() => markImageFailed(item.id)}
                            />
                          </Link>

                          <div className="p-4 sm:p-5">
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] mb-2">
                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                <span className="text-[#C81E1E] dark:text-[#E99A38] font-bold uppercase">
                                  {item.category || "Geopolitics"}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{readMin} min read</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleSave(item.id)}
                                aria-label={isSaved ? "Remove bookmark" : "Bookmark article"}
                                className={`p-1 transition-colors shrink-0 ${
                                  isSaved
                                    ? "text-[#C81E1E] dark:text-[#E99A38]"
                                    : "text-[#737373] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                                }`}
                              >
                                <Bookmark
                                  size={14}
                                  strokeWidth={1.75}
                                  fill={isSaved ? "currentColor" : "none"}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>

                            <h3 className="font-serif text-lg sm:text-xl font-bold leading-snug text-[#111111] dark:text-[#F3F2ED] mb-2.5">
                              <Link
                                href={itemHref}
                                prefetch={false}
                                className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                              >
                                {item.title}
                              </Link>
                            </h3>

                            {renderCountryBadges(item)}

                            {item.summary && !isDuplicateHeadlineText(item.title, item.summary) && (
                              <p className="text-[13px] text-[#374151] dark:text-[#AAB6C0] leading-relaxed line-clamp-3">
                                {item.summary}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="px-4 sm:px-5 py-3 border-t border-[#E5E7EB] dark:border-[#12313A] flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="text-[#525252] dark:text-[#AAB6C0] tabular-nums truncate">
                            {pubTime || `${item.region || "Global"} Desk`}
                          </span>
                          <Link
                            href={itemHref}
                            prefetch={false}
                            className="text-[#C81E1E] dark:text-[#E99A38] font-bold hover:underline shrink-0"
                          >
                            Read →
                          </Link>
                        </div>
                      </MotionCard>
                    );
                  })}
                </section>
              )}

              {/* FILTERABLE PAGINATED INTELLIGENCE WIRE */}
              <section ref={latestWireRef} id="latest-wire" className="scroll-mt-20">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b-2 border-[#111111] dark:border-[#247C83]">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-[#C81E1E]" aria-hidden="true" />
                    <h3 className="font-serif text-xl sm:text-2xl font-extrabold text-[#111111] dark:text-[#F3F2ED]">
                      {activeSectionHeading}
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-[#525252] dark:text-[#AAB6C0] tabular-nums">
                    {filteredAll.length} {filteredAll.length === 1 ? "dispatch" : "dispatches"}
                  </span>
                </div>

                {/* CATEGORY FILTER TABS */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-3 mb-5 font-mono text-[11px]">
                  {WIRE_CATEGORIES.map((cat) => {
                    const isSelected = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          handleSelectCategory(cat.id, { resetCountry: false })
                        }
                        className={`px-3 py-1.5 border font-semibold shrink-0 transition-colors whitespace-nowrap ${
                          isSelected
                            ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38]"
                            : "bg-[#F8F8F7] dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-[#D1D5DB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                        }`}
                      >
                        {cat.id === "SAVED" ? `Saved (${savedIds.length})` : cat.label}
                      </button>
                    );
                  })}
                </div>

                {/* COMPACT HORIZONTAL WIRE CARDS */}
                {visibleWire.length > 0 && (
                  <div className="space-y-4">
                    {visibleWire.map((item, wireIdx) => {
                      const locked = item.is_exclusive && !isPro;
                      const itemSlug = generateArticleSlug(item);
                      const itemHref = `/news/${itemSlug}`;
                      const pubTime = formatPublishedTimestamp(
                        item.published_at || item.created_at,
                        clientNowMs
                      );
                      const recency = getRecencyTier(
                        item.published_at || item.created_at,
                        clientNowMs
                      );
                      const readMin = estimateReadingMinutes([item.title, item.summary]);
                      const isSaved = savedIds.includes(item.id);
                      const showImg = Boolean(
                        item.image_url && !isLowValueImageUrl(item.image_url) && !failedImages[item.id]
                      );

                      return (
                        <MotionCard
                          as="article"
                          key={item.id}
                          staggerIndex={wireIdx % 6}
                          immediate={wireIdx < 2}
                          className="border border-[#E5E7EB] dark:border-[#12313A] bg-white dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#247C83] transition-colors p-4 sm:p-5"
                        >
                          <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
                            {showImg && (
                              <Link
                                href={itemHref}
                                prefetch={false}
                                className="w-full sm:w-48 sm:h-36 shrink-0 block overflow-hidden border border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7] dark:bg-[#080E15]"
                              >
                                <EditorialImage
                                  src={item.image_url}
                                  alt={item.title}
                                  variant="thumbnail"
                                  aspectClass="aspect-[16/10] sm:aspect-auto sm:h-full"
                                  fallbackKicker={item.category || "GEOPOLITICS"}
                                  fallbackRegion={item.region || "GLOBAL"}
                                  onUnavailable={() => markImageFailed(item.id)}
                                />
                              </Link>
                            )}

                            <div className="flex-1 min-w-0 flex flex-col justify-between">
                              <div>
                                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#525252] dark:text-[#AAB6C0] mb-2">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                                    {recency && (
                                      <>
                                        <span className={`uppercase tracking-wider ${recency.tone}`}>
                                          {recency.label}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                      </>
                                    )}
                                    <span className="text-[#C81E1E] dark:text-[#E99A38] font-bold uppercase tracking-wider">
                                      {item.category || "Geopolitics"}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">{readMin} min read</span>
                                    {pubTime && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="tabular-nums">{pubTime}</span>
                                      </>
                                    )}
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => toggleSave(item.id)}
                                    aria-label={isSaved ? "Remove bookmark" : "Bookmark article"}
                                    className={`p-1.5 shrink-0 transition-colors ${
                                      isSaved
                                        ? "text-[#C81E1E] dark:text-[#E99A38]"
                                        : "text-[#737373] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                                    }`}
                                  >
                                    <Bookmark
                                      size={14}
                                      strokeWidth={1.75}
                                      fill={isSaved ? "currentColor" : "none"}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>

                                <h4 className="font-serif text-lg sm:text-[19px] font-bold leading-snug text-[#111111] dark:text-[#F3F2ED] mb-2.5">
                                  <Link
                                    href={itemHref}
                                    prefetch={false}
                                    className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                                  >
                                    {item.title}
                                  </Link>
                                </h4>

                                {renderCountryBadges(item)}

                                {locked ? (
                                  <div className="bg-[#F8F8F7] dark:bg-[#080E15] border-l-2 border-[#C81E1E] dark:border-[#E99A38] p-3.5 my-2.5">
                                    <p className="text-xs text-[#374151] dark:text-[#AAB6C0] mb-2.5">
                                      Strategic intelligence dossier reserved for GEOPOLITIC.IN PRO &amp; ELITE subscribers.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setShowProModal(true)}
                                      disabled={!paymentsEnabled}
                                      className={`font-mono text-[10px] font-bold px-3 py-1.5 ${
                                        paymentsEnabled
                                          ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A]"
                                          : "bg-[#F8F8F7] dark:bg-[#101923] text-[#737373] dark:text-[#AAB6C0] border border-[#D1D5DB] dark:border-[#12313A] cursor-not-allowed"
                                      }`}
                                    >
                                      {paymentsEnabled
                                        ? "UNLOCK PRO DOSSIER"
                                        : "PRO CHECKOUT UNAVAILABLE"}
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    {item.summary && !isDuplicateHeadlineText(item.title, item.summary) && (
                                      <p className="text-[13.5px] text-[#374151] dark:text-[#AAB6C0] leading-relaxed mb-3.5">
                                        {item.summary}
                                      </p>
                                    )}

                                    {expandedId === item.id &&
                                      Array.isArray(item.takeaways) &&
                                      item.takeaways.length > 0 && (
                                        <ol className="bg-[#F8F8F7] dark:bg-[#080E15] border-l-2 border-[#C81E1E] dark:border-[#E99A38] p-3.5 mb-3.5 space-y-1.5 text-xs text-[#111111] dark:text-[#F3F2ED]">
                                          {item.takeaways.map((t, i) => (
                                            <li key={i} className="flex items-start gap-2">
                                              <span className="font-mono font-bold text-[#C81E1E] dark:text-[#E99A38] shrink-0">
                                                0{i + 1}.
                                              </span>
                                              <span>{t}</span>
                                            </li>
                                          ))}
                                        </ol>
                                      )}
                                  </>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] pt-3 border-t border-[#E5E7EB] dark:border-[#12313A]">
                                <span className="text-[#525252] dark:text-[#AAB6C0]">
                                  {item.region || "Global"} Desk
                                </span>

                                <div className="flex items-center gap-3.5">
                                  <Link
                                    href={itemHref}
                                    prefetch={false}
                                    className="text-[#C81E1E] dark:text-[#E99A38] font-bold hover:underline"
                                  >
                                    Read Full Report →
                                  </Link>

                                  <a
                                    href={`${waBase}${encodeURIComponent(
                                      `${item.title} — Read on GEOPOLITIC.IN: https://geopolitic.in${itemHref}`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                                  >
                                    Share
                                  </a>

                                  {!locked &&
                                    Array.isArray(item.takeaways) &&
                                    item.takeaways.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedId(
                                            expandedId === item.id ? null : item.id
                                          )
                                        }
                                        className="text-[#111111] dark:text-[#247C83] font-semibold hover:text-[#C81E1E] dark:hover:text-[#E99A38]"
                                      >
                                        {expandedId === item.id ? "Close ▲" : "Brief ▼"}
                                      </button>
                                    )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </MotionCard>
                      );
                    })}

                    {/* PAGINATION / LOAD MORE */}
                    {wireList.length > visibleCount && (
                      <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E5E7EB] dark:border-[#12313A]">
                        <span className="font-mono text-xs text-[#525252] dark:text-[#AAB6C0] tabular-nums">
                          Showing {visibleWire.length} of {wireList.length} wire dispatches
                        </span>
                        <button
                          type="button"
                          onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                          className="px-5 py-2.5 border border-[#111111] dark:border-[#247C83] bg-white dark:bg-[#101923] hover:bg-[#111111] hover:text-white dark:hover:border-[#E99A38] dark:hover:text-[#E99A38] font-mono text-xs font-bold text-[#111111] dark:text-[#F3F2ED] transition-colors"
                        >
                          Load More Dispatches ({wireList.length - visibleCount} remaining)
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </main>

            {/* RIGHT 4 COLS: COUNTRY HUBS, REGIONAL ACTIVITY BARS & SPOTLIGHTS */}
            <aside className="lg:col-span-4 space-y-6">
              {/* COUNTRY INTELLIGENCE HUBS */}
              <div className="p-5 border border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7] dark:bg-[#101923]">
                <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b-2 border-[#111111] dark:border-[#247C83]">
                  <h3 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#F3F2ED]">
                    Country Intelligence Hubs
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCountryDirectoryOpen(true)}
                    className="font-mono text-[10px] font-bold text-[#C81E1E] dark:text-[#E99A38] hover:underline"
                  >
                    All {orderedCountries.length}
                  </button>
                </div>

                <div className="space-y-2">
                  {topActiveCountries.map(({ name, profile, count }) => (
                    <Link
                      key={name}
                      href={`/country/${profile?.slug || getCountrySlug(name)}`}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 border border-[#E5E7EB] dark:border-[#12313A] bg-white dark:bg-[#080E15] hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors group"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base leading-none shrink-0">
                          {profile?.flag || "🌐"}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38] truncate">
                            {name}
                          </span>
                          <span className="block font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] truncate">
                            {profile?.region || "Global"}
                          </span>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] tabular-nums shrink-0">
                        {count}
                        <ArrowUpRight size={12} strokeWidth={1.75} aria-hidden="true" className="text-[#737373] dark:text-[#247C83] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38]" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* REGIONAL DESKS & DISPATCH INTENSITY BARS */}
              <div className="p-5 border border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7] dark:bg-[#101923]">
                <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b-2 border-[#111111] dark:border-[#247C83]">
                  <h3 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#F3F2ED]">
                    Regional Activity
                  </h3>
                  <span className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0]">
                    Live wire
                  </span>
                </div>
                <div className="space-y-2.5">
                  {regionalActivity.map(({ region, count, pct }) => {
                    const isSelected = selectedRegion === region;
                    return (
                      <button
                        key={region}
                        type="button"
                        onClick={() => handleSelectRegion(region)}
                        className={`w-full p-2.5 border text-left transition-colors ${
                          isSelected
                            ? "bg-[#111111] dark:bg-[#12313A] border-[#111111] dark:border-[#E99A38]"
                            : "bg-white dark:bg-[#080E15] border-[#E5E7EB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] mb-1.5">
                          <span
                            className={`font-semibold ${
                              isSelected
                                ? "text-white dark:text-[#E99A38]"
                                : "text-[#111111] dark:text-[#F3F2ED]"
                            }`}
                          >
                            {region}
                          </span>
                          <span
                            className={`tabular-nums text-[10px] ${
                              isSelected
                                ? "text-white/80 dark:text-[#F3F2ED]"
                                : "text-[#525252] dark:text-[#AAB6C0]"
                            }`}
                          >
                            {count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#E5E7EB] dark:bg-[#101923] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isSelected
                                ? "bg-[#C81E1E] dark:bg-[#E99A38]"
                                : "bg-[#111111] dark:bg-[#247C83]"
                            }`}
                            style={{ width: `${Math.max(8, pct)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GOVT EXAM ESSENTIALS SPOTLIGHT */}
              <div className="p-5 border-2 border-[#111111] dark:border-[#247C83] bg-[#111111] dark:bg-[#12313A] text-white dark:text-[#F3F2ED]">
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#FDE047] dark:text-[#E99A38] uppercase mb-1.5 font-bold">
                  UPSC · SSC · CDS · NDA · CAPF
                </p>
                <h3 className="font-serif text-xl font-extrabold text-white dark:text-[#F3F2ED] mb-2">
                  Govt Exam Essentials
                </h3>
                <p className="text-xs text-white/80 dark:text-[#AAB6C0] leading-relaxed mb-4">
                  Structured daily current affairs, bilateral relations notes, international organizations, and interactive MCQ practice quizzes.
                </p>
                <Link
                  href="/exam-essentials"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C81E1E] hover:bg-[#991B1B] dark:bg-[#E99A38] dark:hover:bg-[#F2A64A] text-white dark:text-[#080E15] font-mono text-xs font-bold transition-colors"
                >
                  Open Exam Essentials →
                </Link>
              </div>

              {/* EXECUTIVE BRIEF & OPTIONAL PRO */}
              <div className="p-5 border border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7] dark:bg-[#101923]">
                <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#C81E1E] dark:text-[#E99A38] uppercase mb-1.5">
                  GEOPOLITIC.IN BRIEF
                </p>
                <h3 className="font-serif text-xl font-extrabold text-[#111111] dark:text-[#F3F2ED] mb-1.5">
                  Strategic Clarity Daily
                </h3>
                <p className="text-xs text-[#374151] dark:text-[#AAB6C0] leading-relaxed mb-4">
                  Multi-source geopolitical briefs covering defence, diplomacy, sanctions, and regional flashpoints.
                </p>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowProModal(true)}
                    className="w-full font-mono text-[11px] font-bold px-4 py-2.5 transition-colors bg-[#111111] hover:bg-[#C81E1E] dark:bg-[#E99A38] dark:hover:bg-[#F2A64A] text-white dark:text-[#080E15]"
                  >
                    {subscriptionTier === "ELITE"
                      ? "★ ELITE Membership Active"
                      : subscriptionTier === "PRO"
                        ? "★ PRO Active · Upgrade to ELITE"
                        : "Explore Free / Pro / Elite Plans"}
                  </button>

                  {!subscribed ? (
                    <button
                      type="button"
                      onClick={() => setSubscribed(true)}
                      className="w-full bg-white dark:bg-[#080E15] text-[#111111] dark:text-[#F3F2ED] border border-[#D1D5DB] dark:border-[#247C83] hover:border-[#111111] dark:hover:border-[#E99A38] font-mono text-[11px] font-semibold px-4 py-2.5 transition-colors"
                    >
                      Subscribe to 06:00 IST Brief
                    </button>
                  ) : (
                    <p className="font-mono text-[11px] text-[#C81E1E] dark:text-[#E99A38] font-semibold text-center py-1">
                      06:00 IST Brief preference saved.
                    </p>
                  )}
                </div>
              </div>
            </aside>
          </div>

          {/* GLOBAL THEATER COMMAND (INTERACTIVE 3D GLOBE, WORLD MAP & STRATEGIC FLASHPOINTS) */}
          <TheaterCommandSection
            mapSectionRef={mapSectionRef}
            hotspotFilter={hotspotFilter}
            setHotspotFilter={setHotspotFilter}
            mapCountryPins={mapCountryPins}
            visibleSpots={visibleSpots}
            activeSpot={activeSpot}
            setActiveSpot={setActiveSpot}
            selectedCountry={selectedCountry}
            onOpenCountryPopup={openCountryPopup}
            articles={liveArticles}
            countryCounts={countryCounts}
          />

          {/* EDITORIAL FOOTER (CLICKABLE GLOBAL BUREAUS + PUBLICATION LINKS) */}
          <EditorialFooter
            bureaus={BUREAUS}
            onOpenCountryPopup={openCountryPopup}
            onOpenInfoModal={(modalId) => {
              setContactSubmitted(false);
              setInfoModal(modalId);
            }}
          />

          {/* AUTH & PLATFORM INFO MODALS */}
          {(showAuthModal || infoModal) && (
            <PortalModals
              showAuthModal={showAuthModal}
              setShowAuthModal={setShowAuthModal}
              email={email}
              setEmail={setEmail}
              password={password}
              setPassword={setPassword}
              authMsg={authMsg}
              handleAuth={handleAuth}
              infoModal={infoModal}
              setInfoModal={setInfoModal}
              contactName={contactName}
              setContactName={setContactName}
              contactEmail={contactEmail}
              setContactEmail={setContactEmail}
              contactMessage={contactMessage}
              setContactMessage={setContactMessage}
              contactSubmitted={contactSubmitted}
              setContactSubmitted={setContactSubmitted}
            />
          )}

          {/* 3-TIER PREMIUM SUBSCRIPTION MODAL */}
          {showProModal && (
            <SubscriptionModal
              isOpen={showProModal}
              onClose={() => setShowProModal(false)}
              userEmail={user?.email || null}
              currentTier={subscriptionTier}
              onRequireLogin={() => {
                setShowProModal(false);
                setShowAuthModal(true);
              }}
              onSubscriptionActivated={(tier) => {
                setIsPro(true);
                setSubscriptionTier(tier || "PRO");
              }}
            />
          )}

          {/* SLIDE-OUT INTELLIGENCE NAVIGATION DRAWER */}
          {drawerMounted && (
            <IntelligenceDrawer
              isOpen={menuOpen}
              onClose={() => setMenuOpen(false)}
              activeNavId={activeNavId}
              selectedCountry={selectedCountry}
              selectedRegion={selectedRegion}
              orderedCountries={orderedCountries}
              countryCounts={countryCounts}
              totalArticles={liveArticles.length}
              savedCount={savedIds.length}
              lastUpdatedLabel={lastUpdatedLabel}
              isPro={isPro}
              user={user}
              onNavigate={handleDrawerNavigate}
              onSelectCountry={(country) =>
                handleSelectCountry(country, { scrollToFeed: true })
              }
              onSelectRegion={handleSelectRegion}
              onOpenModal={handleOpenDrawerModal}
              onAuthAction={handleAuthToggle}
              onOpenSearch={() => {
                setShowSearch(true);
                if (typeof window !== "undefined") {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            />
          )}

          {/* COMPACT COUNTRY ACTION POPUP */}
          {countryPopup && (
            <CountryActionPopup
              profile={countryPopup?.profile || null}
              anchorRect={countryPopup?.anchorRect || null}
              articleCount={
                countryPopup?.profile
                  ? countryCounts[countryPopup.profile.name] || 0
                  : 0
              }
              onClose={() => setCountryPopup(null)}
              onViewLatestNews={(profile) =>
                handleSelectCountry(profile.name, { scrollToFeed: true })
              }
              onExploreProfile={(profile) => setProfileModalCountry(profile)}
            />
          )}

          {/* COUNTRY PROFILE OVERVIEW MODAL */}
          {profileModalCountry && (
            <CountryProfileModal
              profile={profileModalCountry}
              articles={liveArticles}
              onClose={() => setProfileModalCountry(null)}
              onViewLatestNews={(profile) =>
                handleSelectCountry(profile.name, { scrollToFeed: true })
              }
              onSelectRelatedCountry={(countryName) => {
                setProfileModalCountry(null);
                openCountryPopup(countryName);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
