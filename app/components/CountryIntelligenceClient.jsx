"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Home,
  RefreshCw,
  Sun,
  Moon,
  Search,
  Bookmark,
  Landmark,
  Shield,
  TrendingUp,
  Globe,
  Crosshair,
  Layers,
  Radar,
  Compass,
  Clock,
  ChevronDown,
  AlertCircle,
  MapPin,
  Cpu,
  Users,
  Zap,
  Sparkles,
  Scale
} from "lucide-react";
import {
  INTEL_CATEGORIES,
  getCountryProfile,
  getArticleCountries
} from "../lib/countries";
import {
  generateArticleSlug,
  estimateReadingMinutes,
  isDuplicateHeadlineText
} from "../lib/articles";
import { isLowValueImageUrl } from "../lib/imageQuality";
import CountryActionPopup from "./CountryActionPopup";
import GeopoliticBrand from "./GeopoliticBrand";
import EditorialImage from "./EditorialImage";
import { dispatchCountryTransition } from "./CinematicTransitionProvider";

const CATEGORY_ICONS = {
  All: Layers,
  Politics: Landmark,
  Defence: Shield,
  Economy: TrendingUp,
  Diplomacy: Globe,
  Security: Crosshair,
  Technology: Cpu,
  Society: Users
};

const PAGE_SIZE = 12;

function getRecencyTier(isoString, nowMs = null) {
  if (!isoString || typeof nowMs !== "number") return null;
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return null;
  const ageMs = nowMs - ts;
  if (ageMs >= 0 && ageMs < 2 * 60 * 60 * 1000) {
    return { label: "Breaking", tone: "text-[#C81E1E] dark:text-[#E99A38] font-semibold" };
  }
  if (ageMs >= 0 && ageMs < 8 * 60 * 60 * 1000) {
    return { label: "Developing", tone: "text-[#111111] dark:text-[#247C83] font-semibold" };
  }
  return { label: "Report", tone: "text-[#525252] dark:text-[#AAB6C0]" };
}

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

export default function CountryIntelligenceClient({
  profile,
  initialArticles = [],
  initialCategoryCounts = {},
  initialPublishers = [],
  initialDevelopments = [],
  initialRelatedCountries = [],
  initialInstantOverview = null,
  initialCachedBriefing = null,
  aiAvailable = false,
  countryDirectory = [],
  allCountryCounts = {},
  initialLatestPublishedAt = null,
  initialLastUpdated = null,
  initialTab = "intelligence"
}) {
  const router = useRouter();
  const [clientNowMs, setClientNowMs] = useState(null);

  useEffect(() => {
    setClientNowMs(Date.now());
  }, []);

  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherSearch, setSwitcherSearch] = useState("");
  const [savedIds, setSavedIds] = useState([]);

  const [articles, setArticles] = useState(initialArticles);
  const [categoryCounts, setCategoryCounts] = useState(initialCategoryCounts);
  const [publishers, setPublishers] = useState(initialPublishers);
  const [developments, setDevelopments] = useState(initialDevelopments);
  const [relatedCountries, setRelatedCountries] = useState(initialRelatedCountries);
  const [instantOverview, setInstantOverview] = useState(initialInstantOverview);
  const [latestPublishedAt, setLatestPublishedAt] = useState(initialLatestPublishedAt);
  const [lastUpdated, setLastUpdated] = useState(initialLastUpdated);
  const [refreshError, setRefreshError] = useState("");

  const hasBaselineReady = Boolean(initialInstantOverview?.briefing) && !aiAvailable;
  const [depthMode, setDepthMode] = useState("essential");
  const depthModeRef = useRef("essential");
  const [streamStage, setStreamStage] = useState(
    initialCachedBriefing || hasBaselineReady
      ? "ready"
      : initialArticles.length > 0
        ? "streaming"
        : "idle"
  );
  const [streamMessage, setStreamMessage] = useState("");
  const [streamedText, setStreamedText] = useState("");

  const [aiState, setAiState] = useState(() => {
    if (initialCachedBriefing) {
      return { ...initialCachedBriefing, fromCache: true };
    }
    return {
      status: hasBaselineReady
        ? "ready"
        : initialArticles.length > 0
          ? "loading"
          : "no_articles",
      briefing: initialInstantOverview?.briefing || null,
      error: null,
      generatedAt: null,
      articleCountUsed: initialArticles.length,
      isBaseline: true
    };
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isFetchingRef = useRef(false);
  const abortControllerRef = useRef(null);
  const requestSeqRef = useRef(0);
  const lastSyncRef = useRef(Date.now());

  // Country Action Popup state for related countries & article tags
  const [popupTarget, setPopupTarget] = useState(null);

  // Sync theme and saved bookmarks with main portal localStorage
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("geopolitic_theme_v2");
      if (savedTheme === "light") setDarkMode(false);
      else if (savedTheme === "dark") setDarkMode(true);

      const saved = JSON.parse(localStorage.getItem("geopolitic_saved") || "[]");
      if (Array.isArray(saved)) setSavedIds(saved);
    } catch {
      // ignore
    }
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

  const toggleSave = useCallback((id) => {
    setSavedIds((prev) => {
      const updated = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        localStorage.setItem("geopolitic_saved", JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  // Fast progressive SSE intelligence stream from /api/country-intelligence/stream
  const fetchCountryIntelligence = useCallback(
    async ({ forceRefresh = false, silent = false, depth = "essential" } = {}) => {
      if (isFetchingRef.current && !forceRefresh && depth === depthModeRef.current) return;
      if (abortControllerRef.current) {
        try {
          abortControllerRef.current.abort();
        } catch {
          // ignore
        }
      }

      const seq = ++requestSeqRef.current;
      isFetchingRef.current = true;
      depthModeRef.current = depth;
      setIsRefreshing(true);
      setDepthMode(depth);

      if (!silent) {
        setStreamStage("streaming");
        setStreamMessage(
          depth === "deep"
            ? "Preparing deep strategic analysis..."
            : "Loading instant baseline & live AI synthesis..."
        );
        setStreamedText("");
        setRefreshError("");
        setAiState((prev) => ({
          ...prev,
          status: prev.briefing ? "streaming" : "loading",
          error: null
        }));
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      let didTimeout = false;
      const timeoutId = setTimeout(() => {
        didTimeout = true;
        controller.abort();
      }, 16000);

      try {
        const query = new URLSearchParams({
          country: profile.slug,
          depth,
          ...(forceRefresh ? { refresh: "1" } : {})
        });

        const res = await fetch(`/api/country-intelligence/stream?${query.toString()}`, {
          cache: "no-store",
          signal: controller.signal
        });

        if (seq !== requestSeqRef.current) return;

        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let receivedTerminalEvent = false;

        const handleSseBlock = (block) => {
          if (seq !== requestSeqRef.current || !block.trim()) return;
          let eventName = "message";
          const dataLines = [];
          for (const line of block.split("\n")) {
            if (line.startsWith("event:")) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith("data:")) {
              dataLines.push(line.slice(5).trim());
            }
          }
          if (dataLines.length === 0) return;

          let payload;
          try {
            payload = JSON.parse(dataLines.join("\n"));
          } catch {
            return;
          }

          if (eventName === "overview") {
            setRefreshError("");
            if (Array.isArray(payload.articles)) setArticles(payload.articles);
            if (payload.categoryCounts) setCategoryCounts(payload.categoryCounts);
            if (Array.isArray(payload.publishers)) setPublishers(payload.publishers);
            if (Array.isArray(payload.importantDevelopments)) {
              setDevelopments(payload.importantDevelopments);
            }
            if (Array.isArray(payload.relatedCountries)) {
              setRelatedCountries(payload.relatedCountries);
            }
            if (payload.instantOverview) {
              setInstantOverview(payload.instantOverview);
              setAiState((prev) =>
                prev.status === "ready" && !forceRefresh
                  ? prev
                  : {
                      ...prev,
                      status: "streaming",
                      briefing: payload.instantOverview.briefing,
                      articleCountUsed: payload.totalArticles || 0,
                      isBaseline: true
                    }
              );
            }
            if (payload.latestPublishedAt) setLatestPublishedAt(payload.latestPublishedAt);
            if (payload.lastUpdated) setLastUpdated(payload.lastUpdated);
            lastSyncRef.current = Date.now();
          } else if (eventName === "progress") {
            setStreamStage(payload.stage || "synthesizing");
            setStreamMessage(payload.message || "Synthesizing live intelligence...");
          } else if (eventName === "delta") {
            setStreamStage("synthesizing");
            if (typeof payload.accumulated === "string") {
              setStreamedText(payload.accumulated);
            }
          } else if (eventName === "complete") {
            receivedTerminalEvent = true;
            setStreamStage("ready");
            setStreamMessage("");
            if (payload.ai) {
              setAiState({
                ...payload.ai,
                isBaseline: Boolean(payload.ai.fallbackMode)
              });
            } else {
              setAiState((prev) => ({ ...prev, status: prev.briefing ? "ready" : "unavailable" }));
            }
            setStreamedText("");
            lastSyncRef.current = Date.now();
          } else if (eventName === "error") {
            receivedTerminalEvent = true;
            setStreamStage("fallback");
            setStreamMessage("");
            setRefreshError(
              payload.message || "Live stream interrupted — instant intelligence overview remains active."
            );
            setAiState((prev) => ({
              ...prev,
              status: prev.briefing ? "ready" : "unavailable",
              isBaseline: true
            }));
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done || seq !== requestSeqRef.current) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() || "";
          for (const block of blocks) {
            handleSseBlock(block);
          }
        }
        if (buffer.trim() && seq === requestSeqRef.current) {
          handleSseBlock(buffer);
        }

        // Guard against streams that close without a terminal complete/error event
        if (!receivedTerminalEvent && seq === requestSeqRef.current) {
          setStreamStage("ready");
          setStreamMessage("");
          setAiState((prev) => ({
            ...prev,
            status: prev.briefing ? "ready" : "unavailable"
          }));
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const isUserCancel = err?.name === "AbortError" && !didTimeout;
        if (!isUserCancel) {
          setStreamStage("fallback");
          setStreamMessage("");
          setRefreshError(
            didTimeout
              ? "Live AI synthesis timed out. Instant country overview and verified dispatches remain ready."
              : "Temporary latency on live AI synthesis. Instant country overview and verified dispatches remain ready."
          );
          setAiState((prev) => ({
            ...prev,
            status: prev.briefing ? "ready" : "unavailable",
            isBaseline: true,
            error: prev.briefing
              ? null
              : "Live AI synthesis temporarily timed out. Verified dispatches remain below."
          }));
        }
      } finally {
        clearTimeout(timeoutId);
        if (seq === requestSeqRef.current) {
          isFetchingRef.current = false;
          setIsRefreshing(false);
        }
      }
    },
    [profile.slug]
  );

  // Initial load (only when AI synthesis is enabled and not already cached) + gentle 5-min active-tab refresh
  useEffect(() => {
    const AUTO_REFRESH_MS = 5 * 60 * 1000;
    if (!initialCachedBriefing && aiAvailable) {
      fetchCountryIntelligence({ forceRefresh: false, silent: false, depth: "essential" });
    }

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchCountryIntelligence({ forceRefresh: false, silent: true, depth: depthModeRef.current });
    }, AUTO_REFRESH_MS);

    const onVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastSyncRef.current >= AUTO_REFRESH_MS
      ) {
        fetchCountryIntelligence({ forceRefresh: false, silent: true, depth: depthModeRef.current });
      }
    };

    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      requestSeqRef.current += 1;
      if (abortControllerRef.current) {
        try {
          abortControllerRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [fetchCountryIntelligence, initialCachedBriefing, aiAvailable]);

  // Filtered country articles by category & search query
  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((article) => {
      const cats = Array.isArray(article.intelCategories) ? article.intelCategories : [];
      const catMatch = activeCategory === "All" || cats.includes(activeCategory);
      const searchMatch =
        !q ||
        `${article.title || ""} ${article.summary || ""} ${article.source_name || ""}`
          .toLowerCase()
          .includes(q);
      return catMatch && searchMatch;
    });
  }, [articles, activeCategory, searchQuery]);

  const filteredDirectory = useMemo(() => {
    const q = switcherSearch.trim().toLowerCase();
    if (!q) return countryDirectory;
    return countryDirectory.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.iso2.toLowerCase().includes(q)
    );
  }, [countryDirectory, switcherSearch]);

  const openCountryPopup = useCallback((countryName, event) => {
    const targetProfile = getCountryProfile(countryName);
    if (!targetProfile) return;
    const rect = event?.currentTarget?.getBoundingClientRect
      ? event.currentTarget.getBoundingClientRect()
      : null;
    setPopupTarget({ profile: targetProfile, anchorRect: rect });
  }, []);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeCategory, searchQuery, profile.slug]);

  const visibleArticles = useMemo(
    () => filteredArticles.slice(0, visibleCount),
    [filteredArticles, visibleCount]
  );

  const maxCategoryCount = useMemo(() => {
    const vals = INTEL_CATEGORIES.map((cat) => categoryCounts[cat] || 0);
    return Math.max(1, ...vals);
  }, [categoryCounts]);

  const lastUpdatedLabel = formatPublishedTimestamp(lastUpdated, clientNowMs);
  const latestPublishedLabel = formatPublishedTimestamp(
    latestPublishedAt || articles[0]?.published_at || articles[0]?.created_at,
    clientNowMs
  );

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen overflow-x-clip bg-[#F8F8F7] dark:bg-[#080E15] text-[#111111] dark:text-[#F3F2ED] transition-colors">
        <div className="max-w-6xl mx-auto bg-white dark:bg-[#080E15] border-x border-[#E5E7EB] dark:border-[#1E2E3B] min-h-screen shadow-sm">
          {/* STICKY TOP NAVIGATION BAR */}
          <header className="px-4 sm:px-6 py-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B] sticky top-0 z-40 bg-white/95 dark:bg-[#080E15]/95 backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              {/* Zone 1: Home + Brand */}
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <Link
                  href="/"
                  aria-label="Go to GEOPOLITIC.IN Home"
                  className="h-8 sm:h-9 px-2.5 shrink-0 rounded-md inline-flex items-center justify-center gap-1.5 bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] text-[#111111] dark:text-[#F3F2ED] hover:border-[#111111] dark:hover:border-[#E99A38] font-mono text-[11px] font-semibold transition-colors whitespace-nowrap"
                >
                  <Home size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Home</span>
                </Link>

                <Link
                  href="/"
                  className="shrink-0 focus-visible:outline-none"
                >
                  <GeopoliticBrand size="sm" />
                </Link>

                <span className="hidden md:inline text-[#E5E7EB] dark:text-[#1E2E3B]">/</span>

                <span className="hidden md:inline font-mono text-xs text-[#525252] dark:text-[#247C83] truncate">
                  Country Intelligence
                </span>
              </div>

              {/* Zone 2 & 3: Country Switcher + Controls */}
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Country Switcher Trigger */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSwitcherOpen((prev) => !prev)}
                    aria-expanded={switcherOpen}
                    className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-md bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] hover:border-[#111111] dark:hover:border-[#E99A38] flex items-center gap-1.5 text-xs font-medium text-[#111111] dark:text-[#F3F2ED] transition-colors whitespace-nowrap"
                  >
                    <span className="text-sm leading-none">{profile.flag}</span>
                    <span className="max-w-[96px] sm:max-w-[140px] truncate">{profile.name}</span>
                    <ChevronDown
                      size={13}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className={`text-[#525252] dark:text-[#247C83] transition-transform duration-150 ${
                        switcherOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {switcherOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setSwitcherOpen(false)}
                        aria-hidden="true"
                      />
                      <div className="geo-modal-enter absolute right-0 mt-1.5 z-50 w-64 rounded-lg bg-white dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] shadow-editorial overflow-hidden">
                        <div className="p-2 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
                          <div className="relative">
                            <Search
                              size={13}
                              strokeWidth={1.75}
                              aria-hidden="true"
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#525252] dark:text-[#247C83]"
                            />
                            <input
                              type="text"
                              value={switcherSearch}
                              onChange={(e) => setSwitcherSearch(e.target.value)}
                              placeholder="Switch country..."
                              aria-label="Switch country"
                              className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#F8F8F7] dark:bg-[#080E15] border border-[#E5E7EB] dark:border-[#1E2E3B] text-xs font-mono text-[#111111] dark:text-[#F3F2ED] placeholder:text-[#525252] dark:placeholder:text-[#AAB6C0] focus:outline-none focus:border-[#111111] dark:focus:border-[#E99A38]"
                            />
                          </div>
                        </div>

                        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
                          {filteredDirectory.map((c) => {
                            const isCurrent = c.slug === profile.slug;
                            return (
                              <Link
                                key={c.slug}
                                href={`/country/${c.slug}`}
                                onClick={() => {
                                  if (!isCurrent) dispatchCountryTransition(c);
                                  setSwitcherOpen(false);
                                  setSwitcherSearch("");
                                }}
                                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs transition-colors ${
                                  isCurrent
                                    ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] font-semibold"
                                    : "text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#12313A]"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span>{c.flag}</span>
                                  <span className="truncate">{c.name}</span>
                                </span>
                                <span className="font-mono text-[10px] opacity-75 tabular-nums shrink-0">
                                  {c.count}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <Link
                  href={`/intelligence?tab=compare&a=${encodeURIComponent(profile.slug)}`}
                  className="hidden md:inline-flex h-8 sm:h-9 px-2.5 rounded-md bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] hover:border-[#111111] dark:hover:border-[#E99A38] items-center gap-1.5 text-[11px] font-mono font-semibold text-[#111111] dark:text-[#F3F2ED] transition-colors whitespace-nowrap"
                >
                  <Scale size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Compare</span>
                </Link>

                <button
                  type="button"
                  onClick={() => fetchCountryIntelligence({ forceRefresh: true, depth: depthMode })}
                  disabled={isRefreshing}
                  aria-label="Refresh country intelligence"
                  title="Refresh live wire and AI briefing"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] text-[#111111] dark:text-[#F3F2ED] hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors disabled:opacity-50"
                >
                  <RefreshCw
                    size={14}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className={isRefreshing ? "animate-spin text-[#E99A38]" : ""}
                  />
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] text-[#111111] dark:text-[#E99A38] hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors"
                >
                  {darkMode ? (
                    <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Moon size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* COUNTRY HERO IDENTITY BAND */}
          <section className="px-4 sm:px-6 py-6 sm:py-7 border-b border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className="text-4xl sm:text-5xl leading-none select-none shrink-0 mt-0.5"
                  role="img"
                  aria-label={`${profile.name} flag`}
                >
                  {profile.flag}
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#525252] dark:text-[#247C83]">
                    <span className="text-[#C81E1E] dark:text-[#E99A38] font-semibold uppercase tracking-[0.12em]">
                      Country Intelligence Hub
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{profile.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{profile.region}</span>
                  </div>

                  <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#111111] dark:text-[#F3F2ED] mt-1 leading-tight">
                    {profile.name}
                  </h1>

                  <p className="text-xs sm:text-sm text-[#525252] dark:text-[#AAB6C0] mt-1">
                    {profile.officialName} · Capital: {profile.capital}
                  </p>
                </div>
              </div>

              {/* View Switcher + Direct Portal News Link */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex items-center p-1 rounded-md bg-[#E5E7EB]/70 dark:bg-[#080E15] border border-[#E5E7EB] dark:border-[#1E2E3B]">
                  <button
                    type="button"
                    onClick={() => setActiveTab("intelligence")}
                    className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                      activeTab === "intelligence"
                        ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] shadow-sm"
                        : "text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                    }`}
                  >
                    Intelligence Hub
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                      activeTab === "profile"
                        ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] shadow-sm"
                        : "text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                    }`}
                  >
                    Country Profile
                  </button>
                </div>

                <Link
                  href={`/?country=${encodeURIComponent(profile.name)}`}
                  className="px-3 py-2 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] text-xs font-mono font-semibold text-[#111111] dark:text-[#F3F2ED] transition-colors whitespace-nowrap"
                >
                  Portal Feed →
                </Link>
              </div>
            </div>

            {/* Clean Unboxed Live Telemetry Row */}
            <div className="mt-4 pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E3B] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#525252] dark:text-[#AAB6C0] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong className="text-[#111111] dark:text-[#E99A38]">{articles.length}</strong>{" "}
                  verified {articles.length === 1 ? "dispatch" : "dispatches"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">{publishers.length}</strong>{" "}
                  international {publishers.length === 1 ? "source" : "sources"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">
                    {relatedCountries.length}
                  </strong>{" "}
                  related nations
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#525252] dark:text-[#247C83]">
                {latestPublishedLabel && <span>Latest story {latestPublishedLabel}</span>}
                {lastUpdatedLabel && (
                  <>
                    {latestPublishedLabel && <span aria-hidden="true">·</span>}
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={12} strokeWidth={1.75} aria-hidden="true" />
                      Refreshed {lastUpdatedLabel}
                    </span>
                  </>
                )}
              </div>
            </div>

            {refreshError && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#C81E1E] dark:text-[#E99A38]">
                <span>{refreshError}</span>
                <button
                  type="button"
                  onClick={() => fetchCountryIntelligence({ forceRefresh: true, depth: depthModeRef.current })}
                  disabled={isRefreshing}
                  className="px-2.5 py-1 rounded border border-[#C81E1E]/40 dark:border-[#E99A38]/50 hover:bg-[#C81E1E] hover:text-white dark:hover:bg-[#E99A38] dark:hover:text-[#080E15] font-semibold transition-colors disabled:opacity-50"
                >
                  Retry
                </button>
              </div>
            )}
          </section>

          {activeTab === "profile" ? (
            /* DEDICATED COUNTRY PROFILE VIEW */
            <section className="px-4 sm:px-6 py-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-6 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
                <div className="p-4 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                  <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase flex items-center gap-1.5">
                    <MapPin size={12} strokeWidth={1.75} aria-hidden="true" />
                    Capital &amp; Geography
                  </p>
                  <p className="text-base font-semibold text-[#111111] dark:text-[#F3F2ED] mt-1.5">
                    {profile.capital}
                  </p>
                  <p className="text-xs text-[#525252] dark:text-[#AAB6C0] mt-1">
                    {profile.subregion} ({profile.region})
                  </p>
                </div>

                <div className="p-4 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                  <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase flex items-center gap-1.5">
                    <Compass size={12} strokeWidth={1.75} aria-hidden="true" />
                    Strategic Theater
                  </p>
                  <p className="text-base font-semibold text-[#111111] dark:text-[#F3F2ED] mt-1.5">
                    {profile.theater}
                  </p>
                  <p className="text-xs text-[#525252] dark:text-[#AAB6C0] mt-1">
                    ISO {profile.iso2} / {profile.code}
                  </p>
                </div>

                <div className="p-4 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                  <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase flex items-center gap-1.5">
                    <Radar size={12} strokeWidth={1.75} aria-hidden="true" />
                    Live Wire Coverage
                  </p>
                  <p className="font-mono text-base font-bold text-[#C81E1E] dark:text-[#E99A38] mt-1.5 tabular-nums">
                    {articles.length} Dispatches
                  </p>
                  <p className="text-xs text-[#525252] dark:text-[#AAB6C0] mt-1 tabular-nums">
                    Across {publishers.length} verified publishers
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-6">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[#111111] dark:text-[#F3F2ED] mb-2">
                      Geopolitical Overview
                    </h2>
                    <p className="text-sm text-[#374151] dark:text-[#AAB6C0] leading-relaxed">
                      {profile.overview}
                    </p>
                  </div>

                  {profile.strategicDomains.length > 0 && (
                    <div className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
                      <h3 className="font-mono text-[11px] font-semibold text-[#525252] dark:text-[#247C83] uppercase tracking-wider mb-3">
                        Primary Strategic Domains
                      </h3>
                      <ul className="space-y-2 text-sm text-[#111111] dark:text-[#F3F2ED]">
                        {profile.strategicDomains.map((domain) => (
                          <li key={domain} className="flex items-start gap-2.5">
                            <span className="text-[#C81E1E] dark:text-[#E99A38] font-mono text-xs mt-0.5">
                              —
                            </span>
                            <span>{domain}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {profile.blocs.length > 0 && (
                    <div className="pt-5 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
                      <h3 className="font-mono text-[11px] font-semibold text-[#525252] dark:text-[#247C83] uppercase tracking-wider mb-2.5">
                        Multilateral Blocs &amp; Institutions
                      </h3>
                      <p className="text-sm text-[#111111] dark:text-[#F3F2ED] leading-relaxed">
                        {profile.blocs.join("  ·  ")}
                      </p>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 space-y-6">
                  <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                    <h3 className="font-mono text-[11px] font-semibold text-[#525252] dark:text-[#247C83] uppercase tracking-wider mb-3.5">
                      Coverage by Category
                    </h3>
                    <div className="space-y-2.5 font-mono text-xs tabular-nums">
                      {INTEL_CATEGORIES.map((cat) => {
                        const val = categoryCounts[cat] || 0;
                        const pct = Math.round((val / maxCategoryCount) * 100);
                        return (
                          <div key={cat} className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[#374151] dark:text-[#AAB6C0]">{cat}</span>
                              <span className="font-semibold text-[#111111] dark:text-[#F3F2ED]">
                                {val}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#080E15] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#C81E1E] dark:bg-[#E99A38]"
                                style={{ width: `${Math.max(val > 0 ? 8 : 0, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            /* FULL COUNTRY INTELLIGENCE HUB VIEW */
            <>
              {/* AI COUNTRY INTELLIGENCE BRIEFING + WHY THIS MATTERS */}
              <section className="px-4 sm:px-6 py-6 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Left: AI-Generated Country Intelligence Briefing */}
                  <div className="lg:col-span-7 p-5 sm:p-6 rounded-md bg-[#101923] text-[#F3F2ED] border border-[#1E2E3B] flex flex-col justify-between shadow-card">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3.5 border-b border-[#1E2E3B]">
                        <div className="flex items-center gap-2">
                          <Radar
                            size={15}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="text-[#E99A38]"
                          />
                          <h2 className="font-mono text-[11px] tracking-[0.14em] text-[#F3F2ED] uppercase font-semibold">
                            AI Country Intelligence Briefing
                          </h2>
                          {aiState.fromCache && (
                            <span className="font-mono text-[10px] text-[#247C83]">
                              · Instant Cache
                            </span>
                          )}
                          {aiState.isBaseline && streamStage !== "ready" && (
                            <span className="font-mono text-[10px] text-[#E99A38] animate-pulse">
                              · Live Streaming
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {depthMode !== "deep" ? (
                            <button
                              type="button"
                              onClick={() =>
                                fetchCountryIntelligence({ forceRefresh: false, depth: "deep" })
                              }
                              disabled={isRefreshing}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#12313A] hover:bg-[#173E49] border border-[#1E2E3B] hover:border-[#E99A38]/60 font-mono text-[10px] text-[#F3F2ED] transition-colors disabled:opacity-50"
                            >
                              <Sparkles size={11} aria-hidden="true" className="text-[#E99A38]" />
                              <span>Deep Analysis</span>
                            </button>
                          ) : (
                            <span className="font-mono text-[10px] text-[#E99A38] uppercase tracking-wider">
                              Deep Mode
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Progressive streaming status bar */}
                      {(streamStage === "streaming" ||
                        streamStage === "enriching" ||
                        streamStage === "synthesizing") && (
                        <div className="mb-3.5 p-2.5 rounded bg-[#080E15]/70 border border-[#247C83]/30">
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#E99A38]">
                            <span className="inline-flex items-center gap-1.5">
                              <Zap size={11} className="animate-pulse" aria-hidden="true" />
                              {streamMessage || "Streaming live intelligence synthesis..."}
                            </span>
                            <span className="text-[#247C83]">Fast Stream</span>
                          </div>
                          <div className="mt-1.5 h-1 w-full bg-[#12313A] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#E99A38] transition-all duration-500"
                              style={{
                                width:
                                  streamStage === "synthesizing"
                                    ? "78%"
                                    : streamStage === "enriching"
                                      ? "45%"
                                      : "25%"
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Briefing body */}
                      {aiState.briefing || instantOverview?.briefing ? (
                        <div className="space-y-4">
                          <p className="text-[14.5px] leading-[1.72] text-[#F3F2ED]">
                            {(aiState.briefing || instantOverview.briefing).executiveBriefing}
                          </p>

                          {streamedText && streamStage === "synthesizing" && (
                            <div className="p-2.5 rounded bg-[#080E15]/70 border border-[#1E2E3B] font-mono text-[11px] text-[#AAB6C0] leading-relaxed max-h-24 overflow-hidden">
                              <span className="text-[9px] uppercase tracking-wider text-[#E99A38] block mb-1">
                                Incoming AI Dispatch Synthesis…
                              </span>
                              {streamedText.replace(/[{}"[\]]/g, " ").slice(0, 260)}
                            </div>
                          )}

                          {(aiState.briefing || instantOverview.briefing).watchpoints?.length > 0 && (
                            <div className="pt-3.5 border-t border-[#1E2E3B]">
                              <p className="font-mono text-[10px] tracking-[0.14em] text-[#247C83] uppercase mb-2">
                                Key Watchpoints
                              </p>
                              <ul className="space-y-1.5 text-xs text-[#AAB6C0] leading-relaxed">
                                {(aiState.briefing || instantOverview.briefing).watchpoints.map(
                                  (point, idx) => (
                                    <li key={idx} className="flex items-start gap-2">
                                      <span className="font-mono text-[#E99A38] shrink-0">
                                        0{idx + 1}.
                                      </span>
                                      <span>{point}</span>
                                    </li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}
                        </div>
                      ) : aiState.status === "loading" ? (
                        <div
                          className="space-y-2.5 animate-pulse py-1"
                          aria-label="Generating intelligence briefing"
                        >
                          <div className="h-3.5 bg-[#12313A] rounded w-full" />
                          <div className="h-3.5 bg-[#12313A] rounded w-11/12" />
                          <div className="h-3.5 bg-[#12313A] rounded w-4/5" />
                        </div>
                      ) : (
                        <div className="space-y-3 py-1">
                          <div className="flex items-start gap-2.5 text-xs text-[#AAB6C0] leading-relaxed">
                            <AlertCircle
                              size={15}
                              strokeWidth={1.75}
                              aria-hidden="true"
                              className="text-[#E99A38] shrink-0 mt-0.5"
                            />
                            <p>
                              {aiState.error || `No live dispatches currently mention ${profile.name}.`}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#1E2E3B] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#247C83]">
                      <span>
                        BEYOND THE HEADLINES. INTO THE INTELLIGENCE. ·{" "}
                        {aiState.articleCountUsed || articles.length} dispatches
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          fetchCountryIntelligence({ forceRefresh: true, depth: depthMode })
                        }
                        disabled={isRefreshing}
                        className="text-[#E99A38] hover:text-[#F2A64A] disabled:opacity-50 transition-colors"
                      >
                        {isRefreshing ? "Streaming..." : "Refresh brief"}
                      </button>
                    </div>
                  </div>

                  {/* Right: "Why This Matters" Geopolitical Analysis */}
                  <div className="lg:col-span-5 p-5 sm:p-6 rounded-md bg-[#F8F8F7]/70 dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
                        <h2 className="font-mono text-[11px] tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] uppercase font-semibold">
                          Why This Matters
                        </h2>
                        <span className="font-mono text-[10px] text-[#525252] dark:text-[#247C83]">
                          Geopolitical Analysis
                        </span>
                      </div>

                      {aiState.briefing?.whyThisMatters ||
                      instantOverview?.briefing?.whyThisMatters ? (
                        <p className="text-[14px] leading-[1.74] text-[#374151] dark:text-[#AAB6C0]">
                          {aiState.briefing?.whyThisMatters ||
                            instantOverview.briefing.whyThisMatters}
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          <p className="text-[13.5px] leading-relaxed text-[#374151] dark:text-[#AAB6C0]">
                            {profile.overview}
                          </p>
                          {profile.strategicDomains.length > 0 && (
                            <p className="font-mono text-[11px] text-[#525252] dark:text-[#247C83]">
                              Strategic focus: {profile.strategicDomains.join(" · ")}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {profile.blocs.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-[#E5E7EB] dark:border-[#1E2E3B] font-mono text-[10px] text-[#525252] dark:text-[#247C83]">
                        <span className="uppercase tracking-wider mr-1.5">Blocs:</span>
                        <span className="text-[#111111] dark:text-[#F3F2ED]">
                          {profile.blocs.join(" · ")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* CATEGORY FILTER BAR: Politics, Defence, Economy, Diplomacy, Security */}
              <section className="px-4 sm:px-6 py-3.5 border-b border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#080E15]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Filter country news by intelligence category"
                    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0"
                  >
                    {["All", ...INTEL_CATEGORIES].map((cat) => {
                      const Icon = CATEGORY_ICONS[cat] || Layers;
                      const isSelected = activeCategory === cat;
                      const count = categoryCounts[cat] ?? 0;

                      return (
                        <button
                          key={cat}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => setActiveCategory(cat)}
                          className={`shrink-0 min-h-[38px] px-3 py-1.5 rounded-md border font-mono text-[11px] flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                            isSelected
                              ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-semibold"
                              : "bg-[#F8F8F7] dark:bg-[#101923] text-[#111111] dark:text-[#AAB6C0] border-[#E5E7EB] dark:border-[#1E2E3B] hover:border-[#111111] dark:hover:border-[#E99A38]/60"
                          }`}
                        >
                          <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
                          <span>{cat}</span>
                          <span
                            className={`text-[10px] tabular-nums ${
                              isSelected ? "opacity-80" : "text-[#525252] dark:text-[#247C83]"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Inline country feed search */}
                  <div className="relative w-full sm:w-56 shrink-0">
                    <Search
                      size={13}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#525252] dark:text-[#247C83] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search ${profile.name} news...`}
                      aria-label={`Search ${profile.name} news`}
                      className="w-full h-[38px] pl-8 pr-3 rounded-md bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] focus:border-[#111111] dark:focus:border-[#E99A38] focus:outline-none font-mono text-xs text-[#111111] dark:text-[#F3F2ED] placeholder:text-[#525252] dark:placeholder:text-[#AAB6C0]"
                    />
                  </div>
                </div>
              </section>

              {/* MAIN CONTENT GRID */}
              <div className="px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT 8 COLS: Filtered Country News Feed */}
                <main className="lg:col-span-8 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
                    <h2 className="font-mono text-xs font-bold tracking-wider uppercase text-[#111111] dark:text-[#F3F2ED] flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                      {profile.name} ·{" "}
                      {activeCategory === "All"
                        ? "Latest Verified Dispatches"
                        : `${activeCategory} Dispatches`}
                    </h2>
                    <span className="font-mono text-[11px] text-[#525252] dark:text-[#247C83] tabular-nums">
                      {filteredArticles.length}{" "}
                      {filteredArticles.length === 1 ? "article" : "articles"}
                    </span>
                  </div>

                  {filteredArticles.length === 0 ? (
                    <div className="p-8 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923] text-center space-y-3">
                      <p className="font-serif text-lg font-bold text-[#111111] dark:text-[#F3F2ED]">
                        No live dispatches in this view
                      </p>
                      <p className="text-xs text-[#525252] dark:text-[#AAB6C0] max-w-md mx-auto leading-relaxed">
                        {articles.length === 0
                          ? `No articles currently in the live 5-minute wire mention ${profile.name}. GEOPOLITIC.IN never fabricates news — fresh coverage appears automatically when international publishers report on ${profile.name}.`
                          : `No ${profile.name} dispatches currently match the "${activeCategory}" filter${
                              searchQuery ? ` and "${searchQuery}"` : ""
                            }.`}
                      </p>
                      {(activeCategory !== "All" || searchQuery) && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCategory("All");
                            setSearchQuery("");
                          }}
                          className="px-4 py-2 rounded-md bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] font-mono text-xs font-semibold"
                        >
                          Show All {profile.name} Dispatches
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {visibleArticles.map((item) => {
                        const articleHref = `/news/${generateArticleSlug(item)}`;
                        const pubTime = formatPublishedTimestamp(
                          item.published_at || item.created_at,
                          clientNowMs
                        );
                        const recency = getRecencyTier(
                          item.published_at || item.created_at,
                          clientNowMs
                        );
                        const itemCountries = getArticleCountries(item);
                        const intelCats = Array.isArray(item.intelCategories)
                          ? item.intelCategories
                          : [];
                        const isSaved = savedIds.includes(item.id);
                        const readMins = estimateReadingMinutes([item.title, item.summary]);

                        return (
                          <article
                            key={item.id}
                            className="editorial-card p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38]/50"
                          >
                            {/* Unboxed Metadata Row */}
                            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#525252] dark:text-[#247C83] mb-2">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                                {recency && (
                                  <>
                                    <span className={`uppercase ${recency.tone}`}>
                                      {recency.label}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span className="text-[#C81E1E] dark:text-[#E99A38] font-semibold uppercase">
                                  GEOPOLITIC.IN · {profile.name} Desk
                                </span>
                                {pubTime && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">{pubTime}</span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{readMins}m read</span>
                                {intelCats.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{intelCats.join(" / ")}</span>
                                  </>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleSave(item.id)}
                                aria-label={isSaved ? "Remove bookmark" : "Bookmark article"}
                                className={`w-7 h-7 rounded flex items-center justify-center shrink-0 transition-colors ${
                                  isSaved
                                    ? "text-[#C81E1E] dark:text-[#E99A38] bg-[#C81E1E]/10 dark:bg-[#E99A38]/15"
                                    : "text-[#525252] dark:text-[#247C83] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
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

                            {/* Headline, Summary & Verified Article Photograph */}
                            <div className="flex flex-col sm:flex-row gap-3.5 sm:gap-4 items-start mb-3.5">
                              {item.image_url && !isLowValueImageUrl(item.image_url) && (
                                <Link
                                  href={articleHref}
                                  prefetch={false}
                                  className="w-full sm:w-40 sm:h-28 shrink-0 block rounded overflow-hidden border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7] dark:bg-[#080E15]"
                                >
                                  <EditorialImage
                                    src={item.image_url}
                                    alt={item.title}
                                    variant="thumbnail"
                                    aspectClass="aspect-[16/10] sm:aspect-auto sm:h-full"
                                    fallbackKicker={profile.name}
                                    fallbackRegion={item.category || "DISPATCH"}
                                  />
                                </Link>
                              )}

                              <div className="min-w-0 flex-1">
                                <h3 className="font-serif text-lg sm:text-xl font-bold leading-snug text-[#111111] dark:text-[#F3F2ED] mb-2">
                                  <Link
                                    href={articleHref}
                                    prefetch={false}
                                    className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                                  >
                                    {item.title}
                                  </Link>
                                </h3>

                                {item.summary && !isDuplicateHeadlineText(item.title, item.summary) && (
                                  <p className="text-[13.5px] text-[#525252] dark:text-[#AAB6C0] leading-relaxed">
                                    {item.summary}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Footer */}
                            <div className="pt-3 border-t border-[#E5E7EB]/70 dark:border-[#1E2E3B] flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {itemCountries.map((countryName) => {
                                  const isCurrent = countryName === profile.name;
                                  return (
                                    <button
                                      key={countryName}
                                      type="button"
                                      onClick={(e) => openCountryPopup(countryName, e)}
                                      className={`px-2 py-0.5 rounded font-mono text-[10px] border transition-colors ${
                                        isCurrent
                                          ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-semibold"
                                          : "bg-[#F8F8F7] dark:bg-[#101923] text-[#374151] dark:text-[#AAB6C0] border-[#E5E7EB] dark:border-[#1E2E3B] hover:border-[#111111] dark:hover:border-[#E99A38]"
                                      }`}
                                    >
                                      {countryName}
                                    </button>
                                  );
                                })}
                              </div>

                              <Link
                                href={articleHref}
                                prefetch={false}
                                className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#C81E1E] dark:text-[#E99A38] hover:underline whitespace-nowrap"
                              >
                                <span>Read Full Report →</span>
                              </Link>
                            </div>
                          </article>
                        );
                      })}

                      {filteredArticles.length > visibleCount && (
                        <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
                          <span className="font-mono text-xs text-[#525252] dark:text-[#247C83] tabular-nums">
                            Showing {visibleArticles.length} of {filteredArticles.length} dispatches
                          </span>
                          <button
                            type="button"
                            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                            className="px-4 py-2 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7] dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] font-mono text-xs font-semibold text-[#111111] dark:text-[#F3F2ED] transition-colors"
                          >
                            Load More Dispatches ({filteredArticles.length - visibleCount} remaining)
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </main>

                {/* RIGHT 4 COLS: Important Developments, Related Countries & Source Breakdown */}
                <aside className="lg:col-span-4 space-y-6">
                  {/* IMPORTANT DEVELOPMENTS */}
                  <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                    <h2 className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#111111] dark:text-[#F3F2ED] pb-2.5 mb-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B] flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                      Important Developments
                    </h2>

                    {aiState.status === "ready" &&
                    aiState.briefing?.keyDevelopments?.length > 0 ? (
                      <ol className="space-y-3">
                        {aiState.briefing.keyDevelopments.map((dev, idx) => (
                          <li
                            key={idx}
                            className="pb-3 border-b border-[#E5E7EB]/70 dark:border-[#1E2E3B]/70 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#525252] dark:text-[#247C83] mb-1">
                              <span className="text-[#C81E1E] dark:text-[#E99A38] font-semibold">
                                0{idx + 1} · {dev.category}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-[#111111] dark:text-[#F3F2ED] leading-snug">
                              {dev.headline}
                            </p>
                            {dev.impact && (
                              <p className="text-[11px] text-[#525252] dark:text-[#AAB6C0] mt-1 leading-relaxed">
                                {dev.impact}
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    ) : developments.length > 0 ? (
                      <ol className="space-y-3">
                        {developments.map((dev, idx) => (
                          <li
                            key={dev.id}
                            className="pb-3 border-b border-[#E5E7EB]/70 dark:border-[#1E2E3B]/70 last:border-b-0 last:pb-0"
                          >
                            <div className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] mb-1 tabular-nums">
                              <span className="text-[#C81E1E] dark:text-[#E99A38] font-semibold mr-1.5">
                                0{idx + 1}.
                              </span>
                              GEOPOLITIC.IN ·{" "}
                              {formatPublishedTimestamp(dev.published_at || dev.created_at, clientNowMs)}
                            </div>
                            <Link
                              href={`/news/${generateArticleSlug(dev)}`}
                              prefetch={false}
                              className="text-xs font-semibold text-[#111111] dark:text-[#F3F2ED] hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors leading-snug block"
                            >
                              {dev.title}
                            </Link>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-xs text-[#525252] dark:text-[#AAB6C0]">
                        Developments appear automatically as live dispatches arrive for{" "}
                        {profile.name}.
                      </p>
                    )}
                  </div>

                  {/* RELATED COUNTRIES */}
                  <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
                      <h2 className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#111111] dark:text-[#F3F2ED] flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#525252] dark:bg-[#247C83]" />
                        Related Countries
                      </h2>
                      <span className="font-mono text-[10px] text-[#525252] dark:text-[#247C83]">
                        Co-mentioned
                      </span>
                    </div>

                    {relatedCountries.length > 0 ? (
                      <div className="space-y-1.5">
                        {relatedCountries.map((rel) => (
                          <button
                            key={rel.name}
                            type="button"
                            onClick={(e) => openCountryPopup(rel.name, e)}
                            className="w-full min-h-[40px] px-2.5 py-2 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] flex items-center justify-between gap-2 text-left transition-colors"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="text-base leading-none shrink-0">{rel.flag}</span>
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold text-[#111111] dark:text-[#F3F2ED] truncate">
                                  {rel.name}
                                </span>
                                <span className="block font-mono text-[10px] text-[#525252] dark:text-[#247C83] truncate">
                                  {rel.region}
                                </span>
                              </span>
                            </span>
                            <span className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] tabular-nums shrink-0">
                              {rel.sharedArticles} shared
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#525252] dark:text-[#AAB6C0]">
                        Related nations are detected automatically from shared international
                        coverage.
                      </p>
                    )}
                  </div>

                  {/* DESK COVERAGE BREAKDOWN WITH VISUAL BARS */}
                  <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                    <h2 className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#111111] dark:text-[#F3F2ED] pb-2.5 mb-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B] flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                      Desk Coverage Breakdown
                    </h2>
                    <div className="space-y-2.5 font-mono text-xs tabular-nums">
                      {INTEL_CATEGORIES.map((cat) => {
                        const count = categoryCounts[cat] || 0;
                        const pct = Math.round((count / maxCategoryCount) * 100);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setActiveCategory(cat)}
                            className="w-full space-y-1 group text-left"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[#374151] dark:text-[#AAB6C0] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38] transition-colors truncate pr-2">
                                {cat}
                              </span>
                              <span className="font-semibold text-[#111111] dark:text-[#F3F2ED] shrink-0">
                                {count}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#E5E7EB] dark:bg-[#080E15] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  activeCategory === cat
                                    ? "bg-[#111111] dark:bg-[#E99A38]"
                                    : "bg-[#525252] dark:bg-[#247C83]"
                                }`}
                                style={{ width: `${Math.max(count > 0 ? 8 : 0, pct)}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </aside>
              </div>
            </>
          )}
        </div>

        {/* COMPACT COUNTRY ACTION POPUP FOR RELATED COUNTRIES & ARTICLE TAGS */}
        <CountryActionPopup
          profile={popupTarget?.profile || null}
          anchorRect={popupTarget?.anchorRect || null}
          articleCount={
            popupTarget?.profile ? allCountryCounts[popupTarget.profile.name] || 0 : 0
          }
          onClose={() => setPopupTarget(null)}
          onViewLatestNews={(target) => {
            router.push(`/?country=${encodeURIComponent(target.name)}`);
          }}
          onExploreProfile={(target) => {
            router.push(`/country/${target.slug}?tab=profile`);
          }}
        />
      </div>
    </div>
  );
}
