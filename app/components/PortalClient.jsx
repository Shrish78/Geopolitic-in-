"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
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
  ShieldAlert
} from "lucide-react";
import { generateArticleSlug, estimateReadingMinutes } from "../lib/articles";
import IntelligenceDrawer from "./IntelligenceDrawer";
import CountryActionPopup from "./CountryActionPopup";
import CountryProfileModal from "./CountryProfileModal";
import SubscriptionModal from "./SubscriptionModal";
import GeopoliticBrand from "./GeopoliticBrand";
import EditorialImage from "./EditorialImage";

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
  { id: "ALL", label: "ALL", kind: "reset" },
  { id: "BRICS", label: "BRICS", kind: "region" },
  { id: "India", label: "INDIA", kind: "country" },
  { id: "United States", label: "UNITED STATES", kind: "country" },
  { id: "China", label: "CHINA", kind: "country" },
  { id: "Russia", label: "RUSSIA", kind: "country" },
  { id: "Middle East", label: "MIDDLE EAST", kind: "region" },
  { id: "Indo-Pacific", label: "INDO-PACIFIC", kind: "region" },
  { id: "Europe", label: "EUROPE", kind: "region" },
  { id: "MY_WIRE", label: "★ MY WIRE", kind: "mywire" }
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

function formatPublishedTimestamp(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const ts = date.getTime();
  if (!Number.isFinite(ts)) return "";

  const diffMs = Date.now() - ts;
  let relative = "";
  if (diffMs >= 0 && diffMs < 60 * 1000) {
    relative = "Just now";
  } else if (diffMs >= 60 * 1000 && diffMs < 60 * 60 * 1000) {
    relative = `${Math.floor(diffMs / 60000)}m ago`;
  } else if (diffMs >= 60 * 60 * 1000 && diffMs < 24 * 60 * 60 * 1000) {
    relative = `${Math.floor(diffMs / 3600000)}h ago`;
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

function getRecencyTier(isoString) {
  if (!isoString) return null;
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return null;
  const ageMs = Date.now() - ts;
  if (ageMs >= 0 && ageMs < 2 * 60 * 60 * 1000) {
    return { label: "Breaking", tone: "text-[#9E762A] dark:text-[#E6BD72] font-semibold" };
  }
  if (ageMs >= 0 && ageMs < 8 * 60 * 60 * 1000) {
    return { label: "Developing", tone: "text-[#3B6282] dark:text-[#779AB8] font-semibold" };
  }
  return { label: "Dispatch", tone: "text-[#5C6E85] dark:text-[#B2BDCA]" };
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
  const map = new Map();
  for (const item of [...(incoming || []), ...(existing || [])]) {
    if (!item) continue;
    const key = item.canonical_url || item.source_url || item.id;
    if (!key) continue;
    if (!map.has(key)) {
      map.set(key, item);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      new Date(b.published_at || b.created_at || 0).getTime() -
      new Date(a.published_at || a.created_at || 0).getTime()
  );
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

  const [liveArticles, setLiveArticles] = useState(articles || []);
  const [latestPublishedAt, setLatestPublishedAt] = useState(initialLatestPublishedAt);
  const [lastUpdated, setLastUpdated] = useState(initialLastUpdated);
  const [nextScheduledUpdate, setNextScheduledUpdate] = useState(initialNextUpdate);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [countryLoading, setCountryLoading] = useState("");
  const [refreshBanner, setRefreshBanner] = useState(null); // { tone: "info" | "warn", text: string }
  const [clock, setClock] = useState("");
  const [countdown, setCountdown] = useState(AUTO_REFRESH_SECONDS);
  const isRefreshingRef = useRef(false);
  const lastClientSyncRef = useRef(Date.now());

  const [darkMode, setDarkMode] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [failedImages, setFailedImages] = useState({});
  const [hotspotFilter, setHotspotFilter] = useState("All");
  const [activeSpot, setActiveSpot] = useState(HOTSPOTS[0]);
  const [savedIds, setSavedIds] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [subscribed, setSubscribed] = useState(false);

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

    window.history.replaceState({}, "", url.toString());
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
        const params = new URLSearchParams({ limit: "200" });
        if (force) params.set("refresh", "1");
        if (selectedCountry !== "ALL") params.set("country", selectedCountry);

        const res = await fetch(`/api/articles?${params.toString()}`, {
          cache: "no-store",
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
            const prevKeys = new Set(
              prev.map((a) => a.canonical_url || a.source_url || a.id)
            );
            const brandNewCount = incoming.filter(
              (a) => !prevKeys.has(a.canonical_url || a.source_url || a.id)
            ).length;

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
            return mergeArticleLists(incoming, prev);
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
        setCountdown(AUTO_REFRESH_SECONDS);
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

  // Clock + silent 5-minute background refresh without interrupting reading
  useEffect(() => {
    const AUTO_REFRESH_MS = AUTO_REFRESH_SECONDS * 1000;

    const updateClock = () => {
      const now = new Date();
      setClock(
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
    const clockTimer = setInterval(updateClock, 1000);
    const countdownTimer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? AUTO_REFRESH_SECONDS : prev - 1));
    }, 1000);

    const articleTimer = setInterval(() => {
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
      clearInterval(clockTimer);
      clearInterval(countdownTimer);
      clearInterval(articleTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshArticles]);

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

    const onScroll = () => {
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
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

  const lead = filteredAll[0] || null;
  const spotlightPair = useMemo(
    () => (filteredAll.length >= 3 ? filteredAll.slice(1, 3) : []),
    [filteredAll]
  );
  const wireList = useMemo(
    () => (filteredAll.length >= 3 ? filteredAll.slice(3) : filteredAll.slice(1)),
    [filteredAll]
  );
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

  const mins = String(Math.floor(countdown / 60)).padStart(2, "0");
  const secs = String(countdown % 60).padStart(2, "0");
  const lastUpdatedLabel = formatPublishedTimestamp(lastUpdated);
  const latestStoryLabel = formatPublishedTimestamp(
    latestPublishedAt || liveArticles[0]?.published_at || liveArticles[0]?.created_at
  );

  const hasActiveFilter =
    myWireOnly ||
    selectedCountry !== "ALL" ||
    selectedRegion !== "ALL" ||
    selectedCategory !== "ALL" ||
    Boolean(searchQuery.trim());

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
              className={`font-mono text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                isActive
                  ? "bg-[#E6BD72] text-[#0B1524] border-[#E6BD72] font-semibold"
                  : isPrimary
                    ? "bg-[#132238] dark:bg-[#132238] text-[#F1F0EB] border-[#293B50] hover:border-[#E6BD72] hover:text-[#E6BD72] font-medium"
                    : "bg-[#F4F2EC] dark:bg-[#0B1524]/60 text-[#475A72] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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
    `relative py-1.5 text-[13px] font-medium tracking-[0.01em] whitespace-nowrap transition-colors ${
      active
        ? "text-[#9E762A] dark:text-[#E6BD72] font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[1.5px] after:bg-[#9E762A] dark:after:bg-[#E6BD72]"
        : "text-[#475A72] dark:text-[#B2BDCA] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
    }`;

  const tickerHeadlines = useMemo(() => liveArticles.slice(0, 6), [liveArticles]);

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen overflow-x-clip bg-[#F4F2EC] dark:bg-[#0B1524] text-[#0B1524] dark:text-[#F1F0EB] transition-colors duration-200">
        {/* SUBTLE CHAMPAGNE GOLD READING PROGRESS INDICATOR */}
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-transparent pointer-events-none"
        >
          <div
            className="h-full bg-[#9E762A] dark:bg-[#E6BD72] origin-left transition-transform duration-100 ease-out"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>

        <div className="max-w-[1380px] mx-auto bg-white dark:bg-[#0B1524] border-x border-[#D5DDE6] dark:border-[#293B50]/65 min-h-screen">
          {/* TIER 1: LIVE INTELLIGENCE TELEMETRY COMMAND STRIP */}
          <div className="px-4 sm:px-6 lg:px-8 py-2 bg-[#EBF0F5] dark:bg-[#132238] text-[#475A72] dark:text-[#B2BDCA] border-b border-[#D5DDE6] dark:border-[#293B50] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[#9E762A] dark:text-[#E6BD72] font-semibold uppercase tracking-[0.12em]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9E762A] dark:bg-[#E6BD72]" />
                LIVE WIRE
              </span>
              <span aria-hidden="true" className="text-[#C4CEDB] dark:text-[#293B50]">|</span>
              <span className="text-[#0B1524] dark:text-[#F1F0EB] font-medium">
                {clock || "SYNCING IST..."}
              </span>
              {latestStoryLabel && (
                <>
                  <span aria-hidden="true" className="hidden md:inline text-[#C4CEDB] dark:text-[#293B50]">·</span>
                  <span className="hidden md:inline text-[#5C6E85] dark:text-[#B2BDCA]">
                    Latest story:{" "}
                    <strong className="text-[#0B1524] dark:text-[#F1F0EB] font-medium">{latestStoryLabel}</strong>
                  </span>
                </>
              )}
              {lastUpdatedLabel && (
                <>
                  <span aria-hidden="true" className="hidden xl:inline text-[#C4CEDB] dark:text-[#293B50]">·</span>
                  <span className="hidden xl:inline-flex items-center gap-1 text-[#5C6E85] dark:text-[#779AB8]">
                    <Clock size={11} strokeWidth={1.75} aria-hidden="true" />
                    Refreshed {lastUpdatedLabel}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="hidden lg:flex items-center gap-3.5 pr-3 border-r border-[#D5DDE6] dark:border-[#293B50] text-[10px] uppercase tracking-[0.12em]">
                <Link
                  href="/intelligence?tab=briefing"
                  className="text-[#475A72] dark:text-[#B2BDCA] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Daily Briefing
                </Link>
                <Link
                  href="/intelligence?tab=risk"
                  className="text-[#475A72] dark:text-[#B2BDCA] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Risk Monitor
                </Link>
                <Link
                  href="/intelligence?tab=compare"
                  className="text-[#475A72] dark:text-[#B2BDCA] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Compare
                </Link>
                <Link
                  href="/intelligence?tab=quiz"
                  className="text-[#475A72] dark:text-[#B2BDCA] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Daily Quiz
                </Link>
              </div>

              <span
                className="hidden sm:inline text-[#5C6E85] dark:text-[#779AB8] text-[10px]"
                title={
                  nextScheduledUpdate
                    ? `Next 5-minute sync around ${formatPublishedTimestamp(nextScheduledUpdate)}`
                    : "Automatic 5-minute refresh active"
                }
              >
                Sync {mins}:{secs}
              </span>

              <button
                type="button"
                onClick={() => refreshArticles({ force: true, silent: false })}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#D5DDE6] dark:border-[#293B50] bg-white dark:bg-[#192B40] hover:border-[#9E762A] dark:hover:border-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] text-[10px] font-semibold transition-all disabled:opacity-50"
              >
                <RefreshCw
                  size={11}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className={isRefreshing ? "animate-spin text-[#E6BD72]" : "text-[#779AB8]"}
                />
                <span>{isRefreshing ? "Syncing..." : "Refresh"}</span>
              </button>
            </div>
          </div>

          {/* TIER 2: RESPONSIVE STICKY INTELLIGENCE PUBLICATION HEADER (ZERO MOBILE OVERLAP, ALL FEATURES PRESERVED) */}
          <header className="sticky top-0 z-40 px-3.5 sm:px-6 lg:px-8 py-2.5 lg:py-3 border-b border-[#D5DDE6] dark:border-[#293B50] bg-white/95 dark:bg-[#0B1524]/95 backdrop-blur-md">
            {/* PRIMARY ROW: Brand + Desktop Nav + Desktop Actions (Mobile puts clean Theme + Hamburger on right) */}
            <div className="flex items-center justify-between gap-2 sm:gap-3">
              {/* ZONE 1: Desktop Hamburger + Custom Globe Brand Mark & Wordmark */}
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                  aria-expanded={menuOpen}
                  aria-controls="geopolitic-nav-drawer"
                  className={`hidden lg:flex w-10 h-10 shrink-0 rounded-lg items-center justify-center border transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E6BD72] ${
                    menuOpen
                      ? "bg-[#EBF0F5] dark:bg-[#192B40] border-[#9E762A] dark:border-[#E6BD72]"
                      : "bg-[#F4F2EC] dark:bg-[#132238] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72]"
                  }`}
                >
                  <span className="relative w-4 h-3 flex flex-col justify-between items-center">
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-[#0B1524] dark:bg-[#F1F0EB] transition-transform duration-200 ease-out origin-center ${
                        menuOpen ? "translate-y-[5.25px] rotate-45" : ""
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-[#0B1524] dark:bg-[#F1F0EB] transition-opacity duration-150 ${
                        menuOpen ? "opacity-0" : "opacity-100"
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-[#0B1524] dark:bg-[#F1F0EB] transition-transform duration-200 ease-out origin-center ${
                        menuOpen ? "-translate-y-[5.25px] -rotate-45" : ""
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
                  title={darkMode ? "Switch to Daytime Editorial Mode" : "Switch to Midnight Navy Mode"}
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-[#475A72] dark:text-[#B2BDCA] hover:border-[#9E762A] dark:hover:border-[#E6BD72] transition-colors"
                >
                  {darkMode ? (
                    <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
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
                  className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center border transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E6BD72] ${
                    menuOpen
                      ? "bg-[#EBF0F5] dark:bg-[#192B40] border-[#9E762A] dark:border-[#E6BD72]"
                      : "bg-[#F4F2EC] dark:bg-[#132238] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72]"
                  }`}
                >
                  <span className="relative w-4 h-3 flex flex-col justify-between items-center">
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-[#0B1524] dark:bg-[#F1F0EB] transition-transform duration-200 ease-out origin-center ${
                        menuOpen ? "translate-y-[5.25px] rotate-45" : ""
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-[#0B1524] dark:bg-[#F1F0EB] transition-opacity duration-150 ${
                        menuOpen ? "opacity-0" : "opacity-100"
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-[#0B1524] dark:bg-[#F1F0EB] transition-transform duration-200 ease-out origin-center ${
                        menuOpen ? "-translate-y-[5.25px] -rotate-45" : ""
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
                    className="inline-flex items-center gap-1.5 py-1.5 text-[13px] font-medium tracking-[0.01em] text-[#475A72] dark:text-[#B2BDCA] hover:text-[#0B1524] dark:hover:text-[#F1F0EB] transition-colors whitespace-nowrap"
                  >
                    <Radar size={14} strokeWidth={1.75} className="text-[#3B6282] dark:text-[#779AB8]" />
                    <span>Intelligence Hub</span>
                    <ChevronDown
                      size={12}
                      className={`transition-transform duration-150 ${intelHubOpen ? "rotate-180 text-[#E6BD72]" : ""}`}
                    />
                  </button>

                  {intelHubOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIntelHubOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="absolute left-0 mt-2.5 z-50 w-64 rounded-xl bg-white dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] shadow-editorial p-1.5 space-y-0.5 text-xs">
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
                            className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[#0B1524] dark:text-[#F1F0EB] hover:bg-[#F4F2EC] dark:hover:bg-[#192B40] transition-colors group"
                          >
                            <item.Icon size={14} className="text-[#3B6282] dark:text-[#779AB8] group-hover:text-[#9E762A] dark:group-hover:text-[#E6BD72]" />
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
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-lg bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] font-mono text-[11px] font-semibold tracking-wide transition-all whitespace-nowrap"
                >
                  <GraduationCap size={14} strokeWidth={1.75} aria-hidden="true" className="text-[#3B6282] dark:text-[#779AB8]" />
                  <span>EXAM ESSENTIALS</span>
                </Link>

                <Link
                  href={
                    selectedCountry !== "ALL"
                      ? `/brief-scroll?country=${encodeURIComponent(selectedCountry)}`
                      : "/brief-scroll"
                  }
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 xl:px-3 rounded-lg bg-[#132238] dark:bg-[#192B40] border border-[#293B50] hover:border-[#E6BD72] text-[#F1F0EB] font-mono text-[11px] font-semibold tracking-wide transition-all whitespace-nowrap"
                >
                  <Zap size={13} strokeWidth={2} aria-hidden="true" className="text-[#E6BD72]" />
                  <span>BRIEF SCROLL</span>
                </Link>

                <button
                  type="button"
                  onClick={() => setShowSearch((prev) => !prev)}
                  aria-label="Toggle search"
                  aria-expanded={showSearch}
                  className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors ${
                    showSearch
                      ? "bg-[#E6BD72] text-[#0B1524] border-[#E6BD72]"
                      : "bg-[#F4F2EC] dark:bg-[#132238] border-[#D5DDE6] dark:border-[#293B50] text-[#475A72] dark:text-[#B2BDCA] hover:border-[#9E762A] dark:hover:border-[#E6BD72] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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
                  title={darkMode ? "Switch to Daytime Editorial Mode" : "Switch to Midnight Navy Mode"}
                  className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-[#475A72] dark:text-[#B2BDCA] hover:border-[#9E762A] dark:hover:border-[#E6BD72] hover:text-[#0B1524] dark:hover:text-[#E6BD72] transition-colors"
                >
                  {darkMode ? (
                    <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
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
                    className="h-9 px-2.5 xl:px-3 rounded-lg bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#0B1524] dark:text-[#F1F0EB] transition-colors whitespace-nowrap"
                  >
                    {user ? (
                      <>
                        <User size={13} strokeWidth={1.85} aria-hidden="true" className="text-[#779AB8]" />
                        <span>ACCOUNT</span>
                        <ChevronDown size={12} />
                      </>
                    ) : (
                      <>
                        <LogIn size={13} strokeWidth={1.85} aria-hidden="true" className="text-[#779AB8]" />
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
                      <div className="absolute right-0 mt-2 z-50 w-56 rounded-xl bg-white dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] shadow-editorial py-1.5 text-xs">
                        <div className="px-3 py-2 border-b border-[#D5DDE6] dark:border-[#293B50] font-mono text-[10px] text-[#5C6E85] dark:text-[#779AB8] truncate">
                          {user.email}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            handleDrawerNavigate("saved-articles");
                          }}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[#0B1524] dark:text-[#F1F0EB] hover:bg-[#F4F2EC] dark:hover:bg-[#192B40] text-left"
                        >
                          <span className="flex items-center gap-2">
                            <Bookmark size={14} className="text-[#779AB8]" />
                            <span>Saved Articles</span>
                          </span>
                          <span className="font-mono text-[10px] tabular-nums text-[#E6BD72]">{savedIds.length}</span>
                        </button>
                        <Link
                          href="/intelligence?tab=my-feed"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-[#0B1524] dark:text-[#F1F0EB] hover:bg-[#F4F2EC] dark:hover:bg-[#192B40]"
                        >
                          <Sparkles size={14} className="text-[#E6BD72]" />
                          <span>My Personalized Wire</span>
                        </Link>
                        <div className="my-1 border-t border-[#D5DDE6] dark:border-[#293B50]" />
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            handleAuthToggle();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-[#9E762A] dark:text-[#E6BD72] hover:bg-[#F4F2EC] dark:hover:bg-[#192B40] text-left"
                        >
                          <LogOut size={14} />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Champagne Gold PRO / ELITE Primary CTA */}
                <button
                  type="button"
                  onClick={() => setShowProModal(true)}
                  className="h-9 px-3 rounded-lg font-mono text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 border transition-all whitespace-nowrap bg-[#E6BD72] hover:bg-[#F0CA84] text-[#0B1524] border-[#E6BD72] shadow-sm"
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
            <div className="lg:hidden mt-2.5 pt-2.5 border-t border-[#D5DDE6]/80 dark:border-[#293B50]/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 py-0.5">
                <button
                  type="button"
                  onClick={() => setShowSearch((prev) => !prev)}
                  aria-label="Toggle search"
                  aria-expanded={showSearch}
                  className={`shrink-0 h-8 px-2.5 rounded-md border inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                    showSearch
                      ? "bg-[#E6BD72] text-[#0B1524] border-[#E6BD72]"
                      : "bg-[#F4F2EC] dark:bg-[#132238] border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#F1F0EB]"
                  }`}
                >
                  {showSearch ? (
                    <X size={13} strokeWidth={1.85} aria-hidden="true" />
                  ) : (
                    <Search size={13} strokeWidth={1.85} aria-hidden="true" className="text-[#779AB8]" />
                  )}
                  <span>Search</span>
                </button>

                <Link
                  href={
                    selectedCountry !== "ALL"
                      ? `/brief-scroll?country=${encodeURIComponent(selectedCountry)}`
                      : "/brief-scroll"
                  }
                  className="shrink-0 h-8 px-2.5 rounded-md bg-[#132238] dark:bg-[#192B40] border border-[#293B50] hover:border-[#E6BD72] text-[#F1F0EB] font-mono text-[10.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Zap size={12} strokeWidth={2} aria-hidden="true" className="text-[#E6BD72]" />
                  <span>Brief Scroll</span>
                </Link>

                <Link
                  href="/exam-essentials"
                  className="shrink-0 h-8 px-2.5 rounded-md bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] font-mono text-[10.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <GraduationCap size={13} strokeWidth={1.75} aria-hidden="true" className="text-[#3B6282] dark:text-[#779AB8]" />
                  <span>Exams</span>
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    user ? handleDrawerNavigate("saved-articles") : setShowAuthModal(true)
                  }
                  className="shrink-0 h-8 px-2.5 rounded-md bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] font-mono text-[10.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  {user ? (
                    <>
                      <User size={12} strokeWidth={1.85} aria-hidden="true" className="text-[#779AB8]" />
                      <span>Account</span>
                    </>
                  ) : (
                    <>
                      <LogIn size={12} strokeWidth={1.85} aria-hidden="true" className="text-[#779AB8]" />
                      <span>Login</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowProModal(true)}
                className="shrink-0 h-8 px-2.5 sm:px-3 rounded-md font-mono text-[10.5px] font-bold tracking-wider uppercase inline-flex items-center gap-1.5 border transition-all whitespace-nowrap bg-[#E6BD72] hover:bg-[#F0CA84] text-[#0B1524] border-[#E6BD72] shadow-sm"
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
            <div className="px-4 sm:px-6 lg:px-8 py-3.5 bg-[#EBF0F5] dark:bg-[#132238] border-b border-[#D5DDE6] dark:border-[#293B50]">
              <div className="relative max-w-2xl">
                <Search
                  size={15}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#779AB8] pointer-events-none"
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
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg text-xs font-mono bg-white dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] focus:outline-none focus:border-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] placeholder:text-[#779AB8]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search query"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#779AB8] hover:text-[#F1F0EB]"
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
                  ? "bg-[#E6BD72]/15 border-[#E6BD72]/35 text-[#9E762A] dark:text-[#E6BD72]"
                  : "bg-[#EBF0F5] dark:bg-[#132238] border-[#D5DDE6] dark:border-[#293B50] text-[#475A72] dark:text-[#B2BDCA]"
              }`}
            >
              <span>{refreshBanner.text}</span>
              <button
                type="button"
                onClick={() => setRefreshBanner(null)}
                aria-label="Dismiss notification"
                className="text-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
              >
                <X size={13} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          )}

          {/* TIER 3A: THEATERS BAR */}
          <div className="px-4 sm:px-6 lg:px-8 py-2 bg-[#F4F2EC]/80 dark:bg-[#132238]/75 border-b border-[#D5DDE6] dark:border-[#293B50] flex items-center gap-2.5 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase text-[#5C6E85] dark:text-[#779AB8] shrink-0 pr-2.5 border-r border-[#D5DDE6] dark:border-[#293B50]">
              <MapPin size={12} strokeWidth={1.85} aria-hidden="true" className="text-[#9E762A] dark:text-[#E6BD72]" />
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
                    className={`shrink-0 h-7 px-2.5 rounded-md border text-[10px] font-semibold tracking-wider uppercase transition-all whitespace-nowrap ${
                      isSelected
                        ? "bg-[#0B1524] dark:bg-[#E6BD72] text-[#F1F0EB] dark:text-[#0B1524] border-[#0B1524] dark:border-[#E6BD72]"
                        : "bg-white dark:bg-[#192B40]/80 text-[#475A72] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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
            className="relative px-4 sm:px-6 lg:px-8 py-2 bg-white dark:bg-[#0B1524] border-b border-[#D5DDE6] dark:border-[#293B50] flex items-center gap-2.5 font-mono text-[11px]"
          >
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setCountryDirectoryOpen((prev) => !prev)}
                aria-expanded={countryDirectoryOpen}
                className="h-8 px-2.5 rounded-md border border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC] dark:bg-[#132238] hover:border-[#9E762A] dark:hover:border-[#E6BD72] flex items-center gap-1.5 text-[#0B1524] dark:text-[#F1F0EB] font-semibold whitespace-nowrap transition-colors"
              >
                <Globe size={13} strokeWidth={1.75} aria-hidden="true" className="text-[#3B6282] dark:text-[#779AB8]" />
                <span>COUNTRIES</span>
                <ChevronDown
                  size={12}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${
                    countryDirectoryOpen ? "rotate-180 text-[#E6BD72]" : ""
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
                  <div className="absolute left-0 mt-2 z-50 w-72 sm:w-80 rounded-xl bg-white dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] shadow-editorial overflow-hidden">
                    <div className="p-2.5 border-b border-[#D5DDE6] dark:border-[#293B50]">
                      <div className="relative">
                        <Search
                          size={13}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#779AB8]"
                        />
                        <input
                          type="text"
                          value={countryDirectorySearch}
                          onChange={(e) => setCountryDirectorySearch(e.target.value)}
                          placeholder="Find any country or capital..."
                          aria-label="Find any country"
                          className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#F4F2EC] dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] text-xs font-mono text-[#0B1524] dark:text-[#F1F0EB] placeholder:text-[#779AB8] focus:outline-none focus:border-[#E6BD72]"
                        />
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => handleSelectCountry("ALL", { scrollToFeed: true })}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                          selectedCountry === "ALL"
                            ? "bg-[#0B1524] dark:bg-[#E6BD72] text-[#F1F0EB] dark:text-[#0B1524] font-semibold"
                            : "text-[#0B1524] dark:text-[#F1F0EB] hover:bg-[#F4F2EC] dark:hover:bg-[#192B40]"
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
                            className={`flex items-center justify-between gap-1 rounded-lg transition-colors ${
                              isSelected
                                ? "bg-[#0B1524] dark:bg-[#E6BD72] text-[#F1F0EB] dark:text-[#0B1524]"
                                : "hover:bg-[#F4F2EC] dark:hover:bg-[#192B40]"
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
                                  ? "border-white/20 dark:border-[#0B1524]/25 text-[#F1F0EB] dark:text-[#0B1524] font-semibold"
                                  : "border-[#D5DDE6] dark:border-[#293B50] text-[#9E762A] dark:text-[#E6BD72] hover:underline"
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
                className={`shrink-0 h-8 px-2.5 rounded-md border transition-colors whitespace-nowrap ${
                  selectedCountry === "ALL" && selectedRegion === "ALL" && !myWireOnly
                    ? "bg-[#0B1524] dark:bg-[#E6BD72] text-[#F1F0EB] dark:text-[#0B1524] border-[#0B1524] dark:border-[#E6BD72] font-semibold"
                    : "bg-[#F4F2EC] dark:bg-[#132238] text-[#475A72] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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
                    className={`shrink-0 h-8 px-2.5 rounded-md border transition-colors whitespace-nowrap ${
                      isSelected
                        ? "bg-[#0B1524] dark:bg-[#E6BD72] text-[#F1F0EB] dark:text-[#0B1524] border-[#0B1524] dark:border-[#E6BD72] font-semibold"
                        : "bg-[#F4F2EC] dark:bg-[#132238] text-[#475A72] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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

          {/* TIER 3C: REFINED BREAKING NEWS MARQUEE TICKER */}
          {tickerHeadlines.length > 0 && (
            <div className="bg-[#EBF0F5] dark:bg-[#132238] text-[#0B1524] dark:text-[#F1F0EB] border-b border-[#D5DDE6] dark:border-[#293B50] flex items-center overflow-hidden font-mono text-xs">
              <span className="px-3 sm:px-4 py-2 bg-[#0B1524] dark:bg-[#E6BD72] text-[#E6BD72] dark:text-[#0B1524] font-bold text-[10px] tracking-[0.18em] uppercase shrink-0 flex items-center gap-1.5 z-10">
                BREAKING
              </span>
              <div className="flex-1 overflow-hidden py-2">
                <div className="geo-ticker-track">
                  {[...tickerHeadlines, ...tickerHeadlines].map((item, idx) => (
                    <Link
                      key={`${item.id}-${idx}`}
                      href={`/news/${generateArticleSlug(item)}`}
                      className="inline-flex items-center gap-3 px-5 text-[#0B1524] dark:text-[#F1F0EB] hover:text-[#9E762A] dark:hover:text-[#E6BD72] whitespace-nowrap transition-colors"
                    >
                      <span className="text-[#9E762A] dark:text-[#E6BD72] text-[9px]">◆</span>
                      <span className="font-sans text-[12.5px] font-medium">{item.title}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* INTELLIGENCE COMMAND QUICK-LAUNCH & LIVE STATISTICS STRIP (STRICT DOCUMENT FLOW, ZERO OVERLAP) */}
          {!hasActiveFilter && (
            <section className="relative z-10 px-4 sm:px-6 lg:px-8 py-5 border-b border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC]/60 dark:bg-[#132238]/55">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#D5DDE6] dark:border-[#293B50]/75">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-semibold">
                    BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
                  </p>
                  <p className="text-xs sm:text-sm text-[#475A72] dark:text-[#B2BDCA] mt-1.5 max-w-2xl leading-relaxed">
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
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] font-mono text-[11px] font-semibold text-[#0B1524] dark:text-[#F1F0EB] transition-all whitespace-nowrap group"
                    >
                      <tool.Icon size={13} strokeWidth={1.75} className="text-[#3B6282] dark:text-[#779AB8] group-hover:text-[#9E762A] dark:group-hover:text-[#E6BD72]" />
                      <span>{tool.label}</span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Clean Live Intelligence Statistics Bar (100% Real Computed Counts) */}
              <div className="pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C6E85] dark:text-[#779AB8]">
                    Live Dispatches
                  </p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B1524] dark:text-[#F1F0EB] tabular-nums mt-0.5">
                    {liveStats.total}
                  </p>
                </div>
                <div className="sm:border-l sm:border-[#D5DDE6] sm:dark:border-[#293B50] sm:pl-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C6E85] dark:text-[#779AB8]">
                    Nations Tracked
                  </p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B1524] dark:text-[#F1F0EB] tabular-nums mt-0.5">
                    {liveStats.activeCountries}
                  </p>
                </div>
                <div className="sm:border-l sm:border-[#D5DDE6] sm:dark:border-[#293B50] sm:pl-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9E762A] dark:text-[#E6BD72]">
                    Security Signals
                  </p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-[#9E762A] dark:text-[#E6BD72] tabular-nums mt-0.5">
                    {liveStats.securityCount}
                  </p>
                </div>
                <div className="sm:border-l sm:border-[#D5DDE6] sm:dark:border-[#293B50] sm:pl-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C6E85] dark:text-[#779AB8]">
                    Verified Sources
                  </p>
                  <p className="font-mono text-xl sm:text-2xl font-bold text-[#0B1524] dark:text-[#F1F0EB] tabular-nums mt-0.5">
                    {liveStats.sourceCount}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* ACTIVE CONTEXT BANNER (Country / Region / Category / Search / My Wire) */}
          <div ref={feedTopRef} className="scroll-mt-20" />
          {hasActiveFilter && (
            <div className="px-4 sm:px-6 lg:px-8 py-3 bg-[#EBF0F5] dark:bg-[#132238] text-[#0B1524] dark:text-[#F1F0EB] border-b border-[#D5DDE6] dark:border-[#293B50] flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-[#9E762A] dark:text-[#E6BD72] font-bold uppercase tracking-wider">
                  ACTIVE DESK
                </span>
                <span aria-hidden="true" className="text-[#779AB8]">·</span>
                <span className="font-semibold truncate">
                  {activeSectionHeading}
                </span>
                <span aria-hidden="true" className="text-[#779AB8]">·</span>
                <span className="text-[#475A72] dark:text-[#B2BDCA] tabular-nums">
                  {filteredAll.length}{" "}
                  {filteredAll.length === 1 ? "dispatch" : "dispatches"}
                </span>
                {countryLoading && countryLoading === selectedCountry && (
                  <span className="text-[#779AB8] text-[11px]">
                    · Fetching dedicated {countryLoading} reports...
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {myWireOnly && (
                  <Link
                    href="/intelligence?tab=my-feed"
                    className="px-3 py-1.5 rounded-md bg-[#E6BD72] text-[#0B1524] hover:bg-[#F0CA84] text-[11px] font-semibold transition-colors whitespace-nowrap"
                  >
                    Customize My Wire →
                  </Link>
                )}
                {selectedCountry !== "ALL" && (
                  <Link
                    href={`/country/${getCountrySlug(selectedCountry)}`}
                    className="px-3 py-1.5 rounded-md bg-[#E6BD72] text-[#0B1524] hover:bg-[#F0CA84] text-[11px] font-semibold transition-colors whitespace-nowrap"
                  >
                    Open {selectedCountry} Hub →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("global-overview")}
                  className="px-3 py-1.5 rounded-md bg-white dark:bg-[#192B40] hover:border-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] border border-[#D5DDE6] dark:border-[#293B50] text-[11px] font-semibold transition-colors whitespace-nowrap"
                >
                  Reset View
                </button>
              </div>
            </div>
          )}

          {/* MAIN EDITORIAL LAYOUT: 8-COL MAGAZINE HERO & WIRE + 4-COL INTELLIGENCE SIDEBAR */}
          <div className="px-4 sm:px-6 lg:px-8 py-7 lg:py-9 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 border-b border-[#D5DDE6] dark:border-[#293B50]">
            {/* LEFT 8 COLS: LEAD HERO + SPOTLIGHT PAIR + PAGINATED WIRE */}
            <main className="lg:col-span-8 space-y-8 min-w-0">
              {/* TIER 1: MAGAZINE LEAD STORY HERO */}
              {lead ? (() => {
                const leadSlug = generateArticleSlug(lead);
                const leadHref = `/news/${leadSlug}`;
                const leadRecency = getRecencyTier(lead.published_at || lead.created_at);
                const leadTime = formatPublishedTimestamp(lead.published_at || lead.created_at);
                const leadReadMin = estimateReadingMinutes([lead.title, lead.summary, ...(lead.takeaways || [])]);
                const showLeadImg = Boolean(lead.image_url && !failedImages[lead.id]);

                return (
                  <article className="editorial-card relative rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-white dark:bg-[#192B40] overflow-hidden shadow-card">
                    <Link href={leadHref} className="block w-full overflow-hidden group">
                      <EditorialImage
                        src={showLeadImg ? lead.image_url : null}
                        alt={lead.title}
                        variant="hero"
                        aspectClass="aspect-[16/9]"
                        priority
                        fallbackKicker="GEOPOLITIC.IN · LEAD DISPATCH"
                        fallbackRegion={lead.region || "GLOBAL"}
                        fallbackTitle={lead.title}
                      />
                    </Link>

                    <div className="p-5 sm:p-7">
                      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#D5DDE6]/80 dark:border-[#293B50]/80 font-mono text-[10px] tracking-[0.14em] uppercase">
                        <span className="text-[#9E762A] dark:text-[#E6BD72] font-semibold">
                          Lead Intelligence Dispatch
                        </span>
                        <span className="tabular-nums text-[#5C6E85] dark:text-[#779AB8]">
                          {leadReadMin} min read
                        </span>
                      </div>

                      {/* Clean Unboxed Metadata Line */}
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#5C6E85] dark:text-[#B2BDCA] mb-3">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {leadRecency && (
                            <>
                              <span className={`uppercase tracking-wider ${leadRecency.tone}`}>
                                {leadRecency.label}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="text-[#3B6282] dark:text-[#779AB8] font-semibold uppercase tracking-wider">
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
                          aria-label={
                            savedIds.includes(lead.id) ? "Remove bookmark" : "Bookmark article"
                          }
                          className={`p-1.5 rounded-md transition-colors ${
                            savedIds.includes(lead.id)
                              ? "text-[#9E762A] dark:text-[#E6BD72] bg-[#E6BD72]/15"
                              : "text-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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

                      <h2 className="font-serif text-2xl sm:text-3xl lg:text-[34px] font-bold leading-[1.18] tracking-[-0.01em] text-[#0B1524] dark:text-[#F1F0EB] mb-3.5">
                        <Link
                          href={leadHref}
                          className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                        >
                          {lead.title}
                        </Link>
                      </h2>

                      {renderCountryBadges(lead)}

                      <p className="text-[15px] text-[#33465E] dark:text-[#B2BDCA] leading-[1.72] mb-5 max-w-2xl">
                        {lead.summary}
                      </p>

                      {Array.isArray(lead.takeaways) && lead.takeaways.length > 0 && (
                        <div className="bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] rounded-lg p-4 mb-5">
                          <p className="font-mono text-[10px] font-semibold text-[#9E762A] dark:text-[#E6BD72] uppercase tracking-[0.16em] mb-2.5">
                            Executive Takeaways
                          </p>
                          <ol className="space-y-2 text-[13px] text-[#0B1524] dark:text-[#F1F0EB]/90 leading-relaxed">
                            {lead.takeaways.map((t, idx) => (
                              <li key={idx} className="flex items-start gap-2.5">
                                <span className="font-mono text-[11px] font-semibold text-[#9E762A] dark:text-[#E6BD72] shrink-0 mt-0.5 tabular-nums">
                                  0{idx + 1}.
                                </span>
                                <span>{t}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#D5DDE6] dark:border-[#293B50] font-mono text-xs">
                        <Link
                          href={leadHref}
                          className="inline-flex items-center gap-1.5 text-[#9E762A] dark:text-[#E6BD72] font-semibold hover:underline"
                        >
                          <span>Read Full Geopolitic.in Report</span>
                          <span aria-hidden="true">→</span>
                        </Link>

                        <span className="text-[11px] text-[#5C6E85] dark:text-[#779AB8]">
                          GEOPOLITIC.IN Editorial Desk · {leadReadMin} min read
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })() : (
                <div className="p-10 rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC]/70 dark:bg-[#192B40] text-center space-y-3">
                  <p className="font-serif text-xl font-bold text-[#0B1524] dark:text-[#F1F0EB]">
                    {countryLoading
                      ? `Loading verified ${countryLoading} dispatches...`
                      : "No dispatches match this view"}
                  </p>
                  <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] max-w-md mx-auto leading-relaxed">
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
                        className="px-4 py-2 rounded-lg bg-[#E6BD72] text-[#0B1524] font-mono text-xs font-semibold hover:bg-[#F0CA84] transition-colors"
                      >
                        Open {selectedCountry} Hub →
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDrawerNavigate("global-overview")}
                      className="px-4 py-2 rounded-lg bg-[#132238] dark:bg-[#0B1524] text-[#F1F0EB] border border-[#293B50] hover:border-[#E6BD72] font-mono text-xs font-semibold"
                    >
                      Show All Dispatches
                    </button>
                  </div>
                </div>
              )}

              {/* TIER 2: EDITORIAL SPOTLIGHT PAIR (VARIED VISUAL RHYTHM) */}
              {spotlightPair.length > 0 && (
                <section aria-label="Featured geopolitical dispatches" className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {spotlightPair.map((item) => {
                    const itemHref = `/news/${generateArticleSlug(item)}`;
                    const pubTime = formatPublishedTimestamp(item.published_at || item.created_at);
                    const readMin = estimateReadingMinutes([item.title, item.summary]);
                    const isSaved = savedIds.includes(item.id);
                    const showImg = Boolean(item.image_url && !failedImages[item.id]);

                    return (
                      <article
                        key={item.id}
                        className="editorial-card rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-white dark:bg-[#192B40] overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <Link
                            href={itemHref}
                            className="block w-full overflow-hidden"
                          >
                            <EditorialImage
                              src={showImg ? item.image_url : null}
                              alt={item.title}
                              variant="card"
                              aspectClass="aspect-[16/10]"
                              fallbackKicker={`${item.region || "Global"} Desk`}
                              fallbackRegion={item.category || "GEOPOLITICS"}
                            />
                          </Link>

                          <div className="p-5">
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#5C6E85] dark:text-[#B2BDCA] mb-2">
                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                <span className="text-[#9E762A] dark:text-[#E6BD72] font-semibold uppercase">
                                  {item.category || "Geopolitics"}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{readMin} min read</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleSave(item.id)}
                                aria-label={isSaved ? "Remove bookmark" : "Bookmark article"}
                                className={`p-1 rounded transition-colors shrink-0 ${
                                  isSaved
                                    ? "text-[#9E762A] dark:text-[#E6BD72]"
                                    : "text-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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

                            <h3 className="font-serif text-xl font-bold leading-snug text-[#0B1524] dark:text-[#F1F0EB] mb-2.5">
                              <Link
                                href={itemHref}
                                className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                              >
                                {item.title}
                              </Link>
                            </h3>

                            {renderCountryBadges(item)}

                            <p className="text-[13px] text-[#475A72] dark:text-[#B2BDCA] leading-relaxed line-clamp-3">
                              {item.summary}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 py-3 border-t border-[#D5DDE6] dark:border-[#293B50] flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="text-[#5C6E85] dark:text-[#779AB8] tabular-nums truncate">
                            {pubTime || `${item.region || "Global"} Desk`}
                          </span>
                          <Link
                            href={itemHref}
                            className="text-[#9E762A] dark:text-[#E6BD72] font-semibold hover:underline shrink-0"
                          >
                            Read →
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}

              {/* TIER 3: FILTERABLE PAGINATED INTELLIGENCE WIRE */}
              <section ref={latestWireRef} id="latest-wire" className="scroll-mt-20">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#D5DDE6] dark:border-[#293B50]">
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#0B1524] dark:text-[#F1F0EB]">
                    {activeSectionHeading}
                  </h3>
                  <span className="font-mono text-[11px] text-[#5C6E85] dark:text-[#779AB8] tabular-nums">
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
                        className={`px-3 py-1.5 rounded-lg border font-medium shrink-0 transition-colors whitespace-nowrap ${
                          isSelected
                            ? "bg-[#0B1524] dark:bg-[#E6BD72] text-[#F1F0EB] dark:text-[#0B1524] border-[#0B1524] dark:border-[#E6BD72] font-semibold"
                            : "bg-[#F4F2EC] dark:bg-[#132238] text-[#475A72] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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
                    {visibleWire.map((item) => {
                      const locked = item.is_exclusive && !isPro;
                      const itemSlug = generateArticleSlug(item);
                      const itemHref = `/news/${itemSlug}`;
                      const pubTime = formatPublishedTimestamp(
                        item.published_at || item.created_at
                      );
                      const recency = getRecencyTier(
                        item.published_at || item.created_at
                      );
                      const readMin = estimateReadingMinutes([item.title, item.summary]);
                      const isSaved = savedIds.includes(item.id);
                      const showImg = Boolean(item.image_url && !failedImages[item.id]);

                      return (
                        <article
                          key={item.id}
                          className="editorial-card rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-white dark:bg-[#192B40] p-4 sm:p-5"
                        >
                          <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
                            {showImg && (
                              <Link
                                href={itemHref}
                                className="w-full sm:w-48 sm:h-36 shrink-0 block overflow-hidden rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#132238]"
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
                                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#5C6E85] dark:text-[#B2BDCA] mb-2">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                                    {recency && (
                                      <>
                                        <span className={`uppercase tracking-wider ${recency.tone}`}>
                                          {recency.label}
                                        </span>
                                        <span aria-hidden="true">·</span>
                                      </>
                                    )}
                                    <span className="text-[#3B6282] dark:text-[#779AB8] font-semibold uppercase tracking-wider">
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
                                    className={`p-1.5 rounded-md shrink-0 transition-colors ${
                                      isSaved
                                        ? "text-[#9E762A] dark:text-[#E6BD72] bg-[#E6BD72]/15"
                                        : "text-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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

                                <h4 className="font-serif text-lg sm:text-[19px] font-bold leading-snug text-[#0B1524] dark:text-[#F1F0EB] mb-2.5">
                                  <Link
                                    href={itemHref}
                                    className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                                  >
                                    {item.title}
                                  </Link>
                                </h4>

                                {renderCountryBadges(item)}

                                {locked ? (
                                  <div className="bg-[#F4F2EC] dark:bg-[#132238] border border-[#E6BD72]/40 rounded-lg p-3.5 my-2.5">
                                    <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] mb-2.5">
                                      Strategic intelligence dossier reserved for GEOPOLITIC.IN PRO &amp; ELITE subscribers.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => setShowProModal(true)}
                                      disabled={!paymentsEnabled}
                                      className={`font-mono text-[10px] font-bold px-3 py-1.5 rounded-md ${
                                        paymentsEnabled
                                          ? "bg-[#E6BD72] text-[#0B1524] hover:bg-[#F0CA84]"
                                          : "bg-[#EBF0F5] dark:bg-[#0B1524] text-[#779AB8] border border-[#D5DDE6] dark:border-[#293B50] cursor-not-allowed"
                                      }`}
                                    >
                                      {paymentsEnabled
                                        ? "UNLOCK PRO DOSSIER"
                                        : "PRO CHECKOUT UNAVAILABLE"}
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <p className="text-[13.5px] text-[#475A72] dark:text-[#B2BDCA] leading-relaxed mb-3.5">
                                      {item.summary}
                                    </p>

                                    {expandedId === item.id &&
                                      Array.isArray(item.takeaways) &&
                                      item.takeaways.length > 0 && (
                                        <ol className="bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] rounded-lg p-3.5 mb-3.5 space-y-1.5 text-xs text-[#0B1524] dark:text-[#F1F0EB]">
                                          {item.takeaways.map((t, i) => (
                                            <li key={i} className="flex items-start gap-2">
                                              <span className="font-mono font-semibold text-[#9E762A] dark:text-[#E6BD72] shrink-0">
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

                              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] pt-3 border-t border-[#D5DDE6] dark:border-[#293B50]">
                                <span className="text-[#5C6E85] dark:text-[#779AB8]">
                                  {item.region || "Global"} Desk
                                </span>

                                <div className="flex items-center gap-3.5">
                                  <Link
                                    href={itemHref}
                                    className="text-[#9E762A] dark:text-[#E6BD72] font-semibold hover:underline"
                                  >
                                    Read Full Report →
                                  </Link>

                                  <a
                                    href={`${waBase}${encodeURIComponent(
                                      `${item.title} — Read on GEOPOLITIC.IN: https://geopolitic.in${itemHref}`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#5C6E85] dark:text-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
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
                                        className="text-[#3B6282] dark:text-[#B2BDCA] font-semibold hover:text-[#9E762A] dark:hover:text-[#E6BD72]"
                                      >
                                        {expandedId === item.id ? "Close ▲" : "Brief ▼"}
                                      </button>
                                    )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}

                    {/* PAGINATION / LOAD MORE */}
                    {wireList.length > visibleCount && (
                      <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#D5DDE6] dark:border-[#293B50]">
                        <span className="font-mono text-xs text-[#5C6E85] dark:text-[#779AB8] tabular-nums">
                          Showing {visibleWire.length + spotlightPair.length + 1} of {filteredAll.length} dispatches
                        </span>
                        <button
                          type="button"
                          onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                          className="px-5 py-2.5 rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC] dark:bg-[#192B40] hover:border-[#9E762A] dark:hover:border-[#E6BD72] font-mono text-xs font-semibold text-[#0B1524] dark:text-[#F1F0EB] transition-colors"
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
              <div className="p-5 rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC]/60 dark:bg-[#132238]">
                <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-[#D5DDE6] dark:border-[#293B50]">
                  <h3 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#0B1524] dark:text-[#F1F0EB]">
                    Country Intelligence Hubs
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCountryDirectoryOpen(true)}
                    className="font-mono text-[10px] font-semibold text-[#9E762A] dark:text-[#E6BD72] hover:underline"
                  >
                    All {orderedCountries.length}
                  </button>
                </div>

                <div className="space-y-2">
                  {topActiveCountries.map(({ name, profile, count }) => (
                    <Link
                      key={name}
                      href={`/country/${profile?.slug || getCountrySlug(name)}`}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-white dark:bg-[#192B40] hover:border-[#9E762A] dark:hover:border-[#E6BD72] transition-colors group"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base leading-none shrink-0">
                          {profile?.flag || "🌐"}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-[#0B1524] dark:text-[#F1F0EB] group-hover:text-[#9E762A] dark:group-hover:text-[#E6BD72] truncate">
                            {name}
                          </span>
                          <span className="block font-mono text-[10px] text-[#5C6E85] dark:text-[#779AB8] truncate">
                            {profile?.region || "Global"}
                          </span>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#5C6E85] dark:text-[#B2BDCA] tabular-nums shrink-0">
                        {count}
                        <ArrowUpRight size={12} strokeWidth={1.75} aria-hidden="true" className="text-[#779AB8] group-hover:text-[#E6BD72]" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* REGIONAL DESKS & DISPATCH INTENSITY BARS */}
              <div className="p-5 rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC]/60 dark:bg-[#132238]">
                <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-[#D5DDE6] dark:border-[#293B50]">
                  <h3 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#0B1524] dark:text-[#F1F0EB]">
                    Regional Activity
                  </h3>
                  <span className="font-mono text-[10px] text-[#5C6E85] dark:text-[#779AB8]">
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
                        className={`w-full p-2.5 rounded-lg border text-left transition-colors ${
                          isSelected
                            ? "bg-[#0B1524] dark:bg-[#192B40] border-[#9E762A] dark:border-[#E6BD72]"
                            : "bg-white dark:bg-[#192B40]/65 border-[#D5DDE6] dark:border-[#293B50] hover:border-[#779AB8]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] mb-1.5">
                          <span
                            className={`font-semibold ${
                              isSelected
                                ? "text-[#E6BD72]"
                                : "text-[#0B1524] dark:text-[#F1F0EB]"
                            }`}
                          >
                            {region}
                          </span>
                          <span className="tabular-nums text-[10px] text-[#5C6E85] dark:text-[#B2BDCA]">
                            {count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#EBF0F5] dark:bg-[#0B1524] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isSelected ? "bg-[#E6BD72]" : "bg-[#779AB8]"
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
              <div className="p-5 rounded-xl border border-[#293B50] bg-[#132238] text-[#F1F0EB]">
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#E6BD72] uppercase mb-1.5 font-semibold">
                  UPSC · SSC · CDS · NDA · CAPF
                </p>
                <h3 className="font-serif text-xl font-bold text-[#F1F0EB] mb-2">
                  Govt Exam Essentials
                </h3>
                <p className="text-xs text-[#B2BDCA] leading-relaxed mb-4">
                  Structured daily current affairs, bilateral relations notes, international organizations, and interactive MCQ practice quizzes.
                </p>
                <Link
                  href="/exam-essentials"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E6BD72] text-[#0B1524] hover:bg-[#F0CA84] font-mono text-xs font-bold transition-colors"
                >
                  Open Exam Essentials →
                </Link>
              </div>

              {/* EXECUTIVE BRIEF & OPTIONAL PRO */}
              <div className="p-5 rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC]/60 dark:bg-[#192B40]">
                <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#9E762A] dark:text-[#E6BD72] uppercase mb-1.5">
                  GEOPOLITIC.IN BRIEF
                </p>
                <h3 className="font-serif text-xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mb-1.5">
                  Strategic Clarity Daily
                </h3>
                <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] leading-relaxed mb-4">
                  Multi-source geopolitical briefs covering defence, diplomacy, sanctions, and regional flashpoints.
                </p>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowProModal(true)}
                    className="w-full font-mono text-[11px] font-bold px-4 py-2.5 rounded-lg transition-colors bg-[#0B1524] dark:bg-[#E6BD72] hover:bg-[#132238] dark:hover:bg-[#F0CA84] text-[#F1F0EB] dark:text-[#0B1524]"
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
                      className="w-full bg-white dark:bg-[#132238] text-[#0B1524] dark:text-[#F1F0EB] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] font-mono text-[11px] font-semibold px-4 py-2.5 rounded-lg transition-colors"
                    >
                      Subscribe to 06:00 IST Brief
                    </button>
                  ) : (
                    <p className="font-mono text-[11px] text-[#9E762A] dark:text-[#E6BD72] text-center py-1">
                      06:00 IST Brief preference saved.
                    </p>
                  )}
                </div>
              </div>
            </aside>
          </div>

          {/* GLOBAL THEATER COMMAND (RESTRAINED CARTOGRAPHIC INTERACTIVE WORLD MAP) */}
          <section
            ref={mapSectionRef}
            id="theater-command"
            className="px-4 sm:px-6 lg:px-8 py-8 border-b border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC]/60 dark:bg-[#132238]/65 scroll-mt-16"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
              <div>
                <p className="font-mono text-[10px] font-semibold text-[#9E762A] dark:text-[#E6BD72] uppercase tracking-[0.18em] mb-1">
                  GLOBAL THEATER COMMAND
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB]">
                  Interactive World Map &amp; Strategic Flashpoints
                </h3>
              </div>

              <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                {["All", "Countries", "Chokepoints", "Frontlines"].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setHotspotFilter(tab)}
                    className={`px-3 py-1.5 rounded-lg border font-semibold transition-colors ${
                      hotspotFilter === tab
                        ? "bg-[#0B1524] dark:bg-[#E6BD72] text-[#F1F0EB] dark:text-[#0B1524] border-[#0B1524] dark:border-[#E6BD72]"
                        : "bg-white dark:bg-[#192B40] text-[#475A72] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#779AB8]"
                    }`}
                  >
                    {tab === "All"
                      ? "All Layers"
                      : tab === "Countries"
                        ? `Countries (${mapCountryPins.length})`
                        : tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-8 relative w-full h-72 sm:h-80 lg:h-[360px] bg-[#0D1A2D] border border-[#293B50] rounded-xl overflow-hidden shadow-card">
                <div
                  className="absolute inset-0 opacity-30 pointer-events-none"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, #293B50 1px, transparent 1px), linear-gradient(to bottom, #293B50 1px, transparent 1px)",
                    backgroundSize: "28px 28px"
                  }}
                />

                <svg
                  viewBox="0 0 1000 500"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full text-[#1F3552] pointer-events-none"
                >
                  <path fill="currentColor" stroke="#2D4666" strokeWidth="1" d="M75,85 L175,65 L285,80 L300,145 L255,215 L195,245 L170,275 L130,240 L105,175 L70,135 Z" />
                  <path fill="currentColor" stroke="#2D4666" strokeWidth="1" d="M255,275 L325,280 L375,335 L350,415 L305,465 L275,445 L265,365 L240,315 Z" />
                  <path fill="currentColor" stroke="#2D4666" strokeWidth="1" d="M445,105 L535,95 L575,130 L565,185 L515,200 L460,195 L440,155 Z" />
                  <path fill="currentColor" stroke="#2D4666" strokeWidth="1" d="M455,215 L555,215 L605,275 L575,375 L525,420 L485,390 L465,310 L435,260 Z" />
                  <path fill="currentColor" stroke="#2D4666" strokeWidth="1" d="M560,80 L765,75 L885,115 L895,185 L840,245 L775,275 L710,305 L665,280 L635,235 L580,225 L560,170 Z" />
                  <path fill="currentColor" stroke="#2D4666" strokeWidth="1" d="M745,295 L825,305 L845,330 L775,335 L735,315 Z" />
                  <path fill="currentColor" stroke="#2D4666" strokeWidth="1" d="M780,350 L870,345 L895,405 L855,445 L785,430 L765,390 Z" />
                </svg>

                {(hotspotFilter === "All" || hotspotFilter === "Countries") &&
                  mapCountryPins.map((pin) => {
                    const isActiveCountry = selectedCountry === pin.name;
                    return (
                      <button
                        key={pin.code}
                        type="button"
                        onClick={(e) => openCountryPopup(pin.name, e)}
                        style={{
                          left: `${pin.mapPos.x}%`,
                          top: `${pin.mapPos.y}%`
                        }}
                        title={`${pin.name} — Click for Country Intelligence, Latest News, or Profile`}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[9px] font-semibold border transition-all duration-150 hover:scale-105 hover:z-30 cursor-pointer ${
                          isActiveCountry
                            ? "bg-[#E6BD72] text-[#0B1524] border-[#E6BD72] shadow-sm z-20"
                            : "bg-[#132238]/95 text-[#F1F0EB] border-[#293B50] hover:border-[#E6BD72] hover:text-[#E6BD72]"
                        }`}
                      >
                        <span className="leading-none">{pin.flag}</span>
                        <span className="whitespace-nowrap">
                          {hotspotFilter === "Countries" ? pin.name : pin.iso2}
                        </span>
                      </button>
                    );
                  })}

                {hotspotFilter !== "Countries" &&
                  visibleSpots.map((spot) => (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => setActiveSpot(spot)}
                      style={{
                        left: `${spot.x}%`,
                        top: `${spot.y}%`
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-1"
                    >
                      <span
                        className={`w-3 h-3 rounded-full relative border-2 border-[#0B1524] ${
                          activeSpot.id === spot.id ? "bg-[#E6BD72]" : "bg-[#779AB8]"
                        }`}
                      />
                      <span
                        className={`font-mono text-[9px] font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${
                          activeSpot.id === spot.id
                            ? "bg-[#E6BD72] text-[#0B1524] border-[#E6BD72]"
                            : "bg-[#0B1524]/90 text-[#F1F0EB] border-[#293B50]"
                        }`}
                      >
                        {spot.name.split("&")[0]}
                      </span>
                    </button>
                  ))}
              </div>

              <div className="lg:col-span-4 bg-white dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] rounded-xl p-5 flex flex-col justify-between shadow-card">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="font-mono text-[10px] text-[#5C6E85] dark:text-[#779AB8] uppercase tracking-[0.14em]">
                      THEATER REPORT
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#9E762A] dark:text-[#E6BD72] uppercase tracking-wider">
                      {activeSpot.status}
                    </span>
                  </div>

                  <h4 className="font-serif text-xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mb-2">
                    {activeSpot.name}
                  </h4>

                  <p className="text-[13px] text-[#475A72] dark:text-[#B2BDCA] leading-relaxed mb-4">
                    {activeSpot.importance}
                  </p>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {activeSpot.parties.map((party) => (
                      <button
                        key={party.label}
                        type="button"
                        onClick={(e) => openCountryPopup(party.country, e)}
                        className="font-mono text-[10px] bg-[#F4F2EC] dark:bg-[#132238] hover:border-[#E6BD72] hover:text-[#9E762A] dark:hover:text-[#E6BD72] text-[#0B1524] dark:text-[#F1F0EB] border border-[#D5DDE6] dark:border-[#293B50] rounded-md px-2.5 py-1 transition-colors cursor-pointer"
                      >
                        {party.label} ↗
                      </button>
                    ))}
                  </div>

                  <div className="bg-[#F4F2EC] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] rounded-lg p-3.5">
                    <p className="font-mono text-[10px] font-semibold text-[#9E762A] dark:text-[#E6BD72] uppercase tracking-wider mb-1">
                      MONITORED ACTIVITY
                    </p>
                    <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] leading-relaxed">
                      {activeSpot.incident}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => openCountryPopup(activeSpot.country, e)}
                  className="mt-4 pt-3.5 border-t border-[#D5DDE6] dark:border-[#293B50] text-left font-mono text-xs font-semibold text-[#9E762A] dark:text-[#E6BD72] hover:underline"
                >
                  Open {activeSpot.country} Intelligence &amp; News →
                </button>
              </div>
            </div>
          </section>

          {/* EDITORIAL FOOTER (CLICKABLE GLOBAL BUREAUS + PUBLICATION LINKS) */}
          <footer className="px-4 sm:px-6 lg:px-8 py-8 bg-white dark:bg-[#0B1524]">
            <p className="font-mono text-[10px] font-semibold text-[#5C6E85] dark:text-[#779AB8] uppercase tracking-[0.18em] mb-4">
              GEOPOLITIC.IN GLOBAL INTELLIGENCE BUREAUS
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 mb-8">
              {BUREAUS.map((bureau) => (
                <button
                  key={bureau.city}
                  type="button"
                  onClick={(e) => openCountryPopup(bureau.country, e)}
                  className="p-3.5 rounded-xl border border-[#D5DDE6] dark:border-[#293B50] bg-[#F4F2EC]/40 dark:bg-[#132238]/70 text-left hover:border-[#9E762A] dark:hover:border-[#E6BD72] transition-colors cursor-pointer group"
                >
                  <p className="font-mono text-xs font-bold flex items-center justify-between text-[#0B1524] dark:text-[#F1F0EB]">
                    <span>{bureau.city}</span>
                    <span className="text-[11px] text-[#779AB8] group-hover:text-[#E6BD72]">→</span>
                  </p>
                  <p className="text-[11.5px] text-[#5C6E85] dark:text-[#B2BDCA] mt-1">
                    {bureau.desc}
                  </p>
                </button>
              ))}
            </div>

            <div className="pt-6 border-t border-[#D5DDE6] dark:border-[#293B50] flex flex-col sm:flex-row sm:items-end justify-between gap-5">
              <div>
                <GeopoliticBrand as="h2" size="lg" showTagline className="mb-3" />
                <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] leading-relaxed max-w-xl">
                  An independent international geopolitical intelligence platform delivering live global reporting, fast country intelligence hubs, risk monitoring, defence tracking, and competitive exam geopolitics briefs.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] text-[#475A72] dark:text-[#B2BDCA]">
                <Link href="/intelligence" className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors">
                  Intelligence Suite
                </Link>
                <Link href="/pricing" className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors">
                  Plans
                </Link>
                <Link href="/exam-essentials" className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors">
                  Exam Essentials
                </Link>
                <button
                  type="button"
                  onClick={() => setInfoModal("about")}
                  className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  About Us
                </button>
                <button
                  type="button"
                  onClick={() => setInfoModal("contact")}
                  className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Contact
                </button>
                <button
                  type="button"
                  onClick={() => setInfoModal("privacy")}
                  className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Privacy
                </button>
                <button
                  type="button"
                  onClick={() => setInfoModal("terms")}
                  className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Terms
                </button>
                <button
                  type="button"
                  onClick={() => setInfoModal("editorial")}
                  className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                >
                  Editorial Policy
                </button>
              </div>
            </div>

            <p className="font-mono text-[10px] text-[#5C6E85] dark:text-[#779AB8] mt-5 pt-4 border-t border-[#D5DDE6] dark:border-[#293B50]/60">
              © {new Date().getFullYear()} GEOPOLITIC.IN. All rights reserved.
            </p>
          </footer>

          {/* AUTH MODAL */}
          {showAuthModal && (
            <div className="fixed inset-0 z-50 bg-[#050B14]/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#132238] text-[#0B1524] dark:text-[#F1F0EB] border border-[#D5DDE6] dark:border-[#293B50] rounded-xl p-6 max-w-sm w-full shadow-editorial">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-serif text-xl font-bold">GEOPOLITIC.IN Access</h3>
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(false)}
                    className="p-1.5 rounded-md text-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
                    aria-label="Close sign in dialog"
                  >
                    <X size={16} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>

                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full mb-2.5 px-3 py-2.5 rounded-lg text-xs font-mono bg-[#F4F2EC] dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] focus:outline-none focus:border-[#E6BD72]"
                />

                <input
                  type="password"
                  placeholder="Password (min 6 chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full mb-3.5 px-3 py-2.5 rounded-lg text-xs font-mono bg-[#F4F2EC] dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] focus:outline-none focus:border-[#E6BD72]"
                />

                {authMsg && <p className="text-xs text-[#9E762A] dark:text-[#E6BD72] mb-3">{authMsg}</p>}

                <div className="flex gap-2.5 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => handleAuth("login")}
                    className="flex-1 bg-[#E6BD72] hover:bg-[#F0CA84] text-[#0B1524] py-2.5 rounded-lg font-bold"
                  >
                    LOGIN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAuth("signup")}
                    className="flex-1 border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#E6BD72] py-2.5 rounded-lg font-semibold"
                  >
                    SIGN UP
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3-TIER PREMIUM SUBSCRIPTION MODAL */}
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

          {/* PLATFORM INFO MODALS */}
          {infoModal && (
            <div
              onClick={() => setInfoModal(null)}
              className="fixed inset-0 z-50 bg-[#050B14]/75 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-[#132238] text-[#F1F0EB] border border-[#293B50] p-6 max-w-md w-full rounded-xl shadow-editorial"
              >
                <div className="flex items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-[#293B50]">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] text-[#E6BD72] uppercase">
                      GEOPOLITIC.IN · PLATFORM DESK
                    </p>
                    <h3 className="font-serif text-xl font-bold text-[#F1F0EB] mt-0.5">
                      {infoModal === "about"
                        ? "About Geopolitic.in"
                        : infoModal === "contact"
                          ? "Contact Editorial Desk"
                          : infoModal === "terms"
                            ? "Terms & Conditions"
                            : infoModal === "editorial"
                              ? "Editorial Policy"
                              : "Privacy Policy"}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInfoModal(null)}
                    aria-label="Close modal"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B2BDCA] hover:text-[#F1F0EB] hover:bg-[#192B40] border border-[#293B50] transition-colors"
                  >
                    <X size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>

                {infoModal === "about" && (
                  <div className="space-y-3 text-xs text-[#B2BDCA] leading-relaxed">
                    <p>
                      <strong className="text-[#F1F0EB]">GEOPOLITIC.IN</strong> is an independent global geopolitical intelligence publication tracking international relations, conflicts, defence developments, sanctions, elections, and macroeconomic shifts in real time.
                    </p>
                    <p>
                      Every report on GEOPOLITIC.IN opens directly on our own domain with structured factual briefings, geopolitical context, and transparent source references at the bottom of each article.
                    </p>
                    <div className="pt-2.5 border-t border-[#293B50] flex items-center justify-between font-mono text-[10px] text-[#E6BD72]">
                      <span>BEYOND THE HEADLINES. INTO THE INTELLIGENCE.</span>
                      <span>5-MIN WIRE</span>
                    </div>
                  </div>
                )}

                {infoModal === "contact" && (
                  <div className="space-y-3 text-xs text-[#B2BDCA]">
                    <p className="leading-relaxed">
                      Reach our editorial, licensing, or acquisition desk directly at{" "}
                      <a
                        href="mailto:geopolitics.csv.business@gmail.com"
                        className="text-[#E6BD72] underline hover:text-[#F0CA84]"
                      >
                        geopolitics.csv.business@gmail.com
                      </a>{" "}
                      or submit a dispatch note below.
                    </p>

                    {contactSubmitted ? (
                      <div className="p-3 rounded-lg bg-[#192B40] border border-[#E6BD72]/40 text-[#E6BD72] font-mono text-[11px]">
                        Message logged for the editorial desk. Thank you for reaching out.
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setContactSubmitted(true);
                          setContactName("");
                          setContactEmail("");
                          setContactMessage("");
                        }}
                        className="space-y-2.5"
                      >
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Your name or organization"
                          className="w-full px-3 py-2 rounded-lg bg-[#0B1524] border border-[#293B50] focus:border-[#E6BD72] focus:outline-none text-xs text-[#F1F0EB] placeholder:text-[#779AB8]"
                        />
                        <input
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="Email address"
                          className="w-full px-3 py-2 rounded-lg bg-[#0B1524] border border-[#293B50] focus:border-[#E6BD72] focus:outline-none text-xs text-[#F1F0EB] placeholder:text-[#779AB8]"
                        />
                        <textarea
                          required
                          rows={3}
                          value={contactMessage}
                          onChange={(e) => setContactMessage(e.target.value)}
                          placeholder="Editorial feedback, data inquiry, or partnership message..."
                          className="w-full px-3 py-2 rounded-lg bg-[#0B1524] border border-[#293B50] focus:border-[#E6BD72] focus:outline-none text-xs text-[#F1F0EB] placeholder:text-[#779AB8] resize-none"
                        />
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-lg bg-[#E6BD72] hover:bg-[#F0CA84] text-[#0B1524] font-mono text-xs font-bold tracking-wide transition-colors"
                        >
                          SEND MESSAGE
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {infoModal === "privacy" && (
                  <div className="space-y-3 text-xs text-[#B2BDCA] leading-relaxed">
                    <p>
                      <strong className="text-[#F1F0EB]">Data Minimization:</strong> GEOPOLITIC.IN collects only the email address you choose to provide when creating an optional account. Bookmarks and exam quiz scores are stored locally in your browser.
                    </p>
                    <p>
                      <strong className="text-[#F1F0EB]">Reference Links:</strong> Every GEOPOLITIC.IN article includes transparent source references at the bottom of the report. Opening an external reference is governed by that publisher&apos;s privacy policy.
                    </p>
                    <p>
                      <strong className="text-[#F1F0EB]">Payment Security:</strong> Optional PRO subscriptions are processed exclusively through the site owner&apos;s configured payment gateway; card or UPI credentials are never stored on GEOPOLITIC.IN servers.
                    </p>
                  </div>
                )}

                {infoModal === "terms" && (
                  <div className="space-y-3 text-xs text-[#B2BDCA] leading-relaxed">
                    <p>
                      <strong className="text-[#F1F0EB]">Informational Purpose:</strong> Reports, timelines, and country intelligence briefs published on GEOPOLITIC.IN are provided for informational, educational, and strategic analysis purposes only.
                    </p>
                    <p>
                      <strong className="text-[#F1F0EB]">Intellectual Property:</strong> Original summaries, structure, and analytical synthesis on GEOPOLITIC.IN belong to GEOPOLITIC.IN. Third-party reference sources remain the intellectual property of their respective publishers.
                    </p>
                  </div>
                )}

                {infoModal === "editorial" && (
                  <div className="space-y-3 text-xs text-[#B2BDCA] leading-relaxed">
                    <p>
                      <strong className="text-[#F1F0EB]">Fact-First Synthesis:</strong> GEOPOLITIC.IN produces original summaries grounded strictly in verified international reporting without copying copyrighted third-party full text or fabricating quotes or statistics.
                    </p>
                    <p>
                      <strong className="text-[#F1F0EB]">Reporting vs. Analysis:</strong> Every article clearly separates verified factual reporting from AI-assisted geopolitical analysis and includes transparent source references at the bottom of each page.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SLIDE-OUT INTELLIGENCE NAVIGATION DRAWER */}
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
          />

          {/* COMPACT COUNTRY ACTION POPUP */}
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

          {/* COUNTRY PROFILE OVERVIEW MODAL */}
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
        </div>
      </div>
    </div>
  );
}
