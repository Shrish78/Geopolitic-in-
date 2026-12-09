"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  RefreshCw,
  Sun,
  Moon,
  Search,
  ExternalLink,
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
  MapPin
} from "lucide-react";
import {
  INTEL_CATEGORIES,
  getCountryProfile,
  getArticleCountries
} from "../lib/countries";
import CountryActionPopup from "./CountryActionPopup";

const CATEGORY_ICONS = {
  All: Layers,
  Politics: Landmark,
  Defence: Shield,
  Economy: TrendingUp,
  Diplomacy: Globe,
  Security: Crosshair
};

function getSafeExternalUrl(rawUrl) {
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

export default function CountryIntelligenceClient({
  profile,
  initialArticles = [],
  initialCategoryCounts = {},
  initialPublishers = [],
  initialDevelopments = [],
  initialRelatedCountries = [],
  countryDirectory = [],
  allCountryCounts = {},
  initialLastUpdated = null,
  initialTab = "intelligence"
}) {
  const router = useRouter();

  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherSearch, setSwitcherSearch] = useState("");
  const [savedIds, setSavedIds] = useState([]);

  const [articles, setArticles] = useState(initialArticles);
  const [categoryCounts, setCategoryCounts] = useState(initialCategoryCounts);
  const [publishers, setPublishers] = useState(initialPublishers);
  const [developments, setDevelopments] = useState(initialDevelopments);
  const [relatedCountries, setRelatedCountries] = useState(initialRelatedCountries);
  const [lastUpdated, setLastUpdated] = useState(initialLastUpdated);

  const [aiState, setAiState] = useState({
    status: initialArticles.length > 0 ? "loading" : "no_articles",
    briefing: null,
    error: null,
    generatedAt: null,
    articleCountUsed: 0
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Country Action Popup state for related countries & article tags
  const [popupTarget, setPopupTarget] = useState(null);

  // Sync saved article bookmarks with main portal localStorage
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("geopolitic_saved") || "[]");
      if (Array.isArray(saved)) setSavedIds(saved);
    } catch {
      // ignore
    }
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

  // Fetch AI briefing + freshest country dispatches from /api/country-intelligence
  const fetchCountryIntelligence = useCallback(
    async ({ forceRefresh = false } = {}) => {
      setIsRefreshing(true);
      if (forceRefresh || aiState.status !== "ready") {
        setAiState((prev) => ({ ...prev, status: "loading", error: null }));
      }

      try {
        const query = new URLSearchParams({
          country: profile.slug,
          ai: "1",
          ...(forceRefresh ? { refresh: "1" } : {})
        });
        const res = await fetch(`/api/country-intelligence?${query.toString()}`, {
          cache: "no-store"
        });
        const payload = await res.json();

        if (!res.ok) {
          setAiState({
            status: "unavailable",
            briefing: null,
            error: payload?.error || "Unable to refresh Country Intelligence right now.",
            generatedAt: null,
            articleCountUsed: 0
          });
          return;
        }

        if (Array.isArray(payload.articles)) setArticles(payload.articles);
        if (payload.categoryCounts) setCategoryCounts(payload.categoryCounts);
        if (Array.isArray(payload.publishers)) setPublishers(payload.publishers);
        if (Array.isArray(payload.importantDevelopments)) {
          setDevelopments(payload.importantDevelopments);
        }
        if (Array.isArray(payload.relatedCountries)) {
          setRelatedCountries(payload.relatedCountries);
        }
        if (payload.lastUpdated) setLastUpdated(payload.lastUpdated);
        if (payload.ai) setAiState(payload.ai);
      } catch {
        setAiState({
          status: "unavailable",
          briefing: null,
          error: "Network error while fetching live AI briefing. Verified dispatches remain below.",
          generatedAt: null,
          articleCountUsed: 0
        });
      } finally {
        setIsRefreshing(false);
      }
    },
    [profile.slug]
  );

  useEffect(() => {
    fetchCountryIntelligence({ forceRefresh: false });
  }, [fetchCountryIntelligence]);

  // Filtered country articles by category & search query
  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((article) => {
      const cats = Array.isArray(article.intelCategories)
        ? article.intelCategories
        : [];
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

  const lastUpdatedLabel = formatPublishedTimestamp(lastUpdated);

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen overflow-x-hidden bg-[#F6F5F0] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 transition-colors">
        <div className="max-w-5xl mx-auto bg-white dark:bg-zinc-900 border-x border-zinc-200 dark:border-zinc-800 min-h-screen shadow-sm">
          {/* STICKY TOP NAVIGATION BAR */}
          <header className="px-4 sm:px-6 py-3 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md">
            <div className="flex items-center justify-between gap-3">
              {/* Zone 1: Back + Brand */}
              <div className="flex items-center gap-2.5 min-w-0">
                <Link
                  href="/"
                  aria-label="Back to GEOPOLITIC.IN portal"
                  className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-md flex items-center justify-center bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-red-600 dark:hover:border-red-600 transition-colors"
                >
                  <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                </Link>

                <Link
                  href="/"
                  className="text-base sm:text-xl font-black tracking-tighter whitespace-nowrap shrink-0"
                >
                  GEOPOLITIC<span className="text-red-600">.IN</span>
                </Link>

                <span className="hidden sm:inline text-zinc-300 dark:text-zinc-700">/</span>

                <span className="hidden sm:inline font-mono text-xs text-zinc-500 dark:text-zinc-400 truncate">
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
                    className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-red-600 dark:hover:border-red-600 flex items-center gap-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 transition-colors whitespace-nowrap"
                  >
                    <span className="text-sm leading-none">{profile.flag}</span>
                    <span className="max-w-[96px] sm:max-w-[140px] truncate">
                      {profile.name}
                    </span>
                    <ChevronDown
                      size={13}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className={`text-zinc-500 transition-transform duration-150 ${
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
                      <div className="absolute right-0 mt-1.5 z-50 w-64 rounded-lg bg-white dark:bg-[#111318] border border-zinc-200 dark:border-white/[0.12] shadow-2xl overflow-hidden">
                        <div className="p-2 border-b border-zinc-200 dark:border-white/[0.08]">
                          <div className="relative">
                            <Search
                              size={13}
                              strokeWidth={1.75}
                              aria-hidden="true"
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400"
                            />
                            <input
                              type="text"
                              value={switcherSearch}
                              onChange={(e) => setSwitcherSearch(e.target.value)}
                              placeholder="Switch country..."
                              aria-label="Switch country"
                              className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200 dark:border-white/[0.1] text-xs font-mono focus:outline-none focus:border-red-600"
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
                                  setSwitcherOpen(false);
                                  setSwitcherSearch("");
                                }}
                                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs transition-colors ${
                                  isCurrent
                                    ? "bg-zinc-950 dark:bg-white/[0.1] text-white font-semibold"
                                    : "text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.05]"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span>{c.flag}</span>
                                  <span className="truncate">{c.name}</span>
                                </span>
                                <span className="font-mono text-[10px] opacity-65 tabular-nums shrink-0">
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

                <button
                  type="button"
                  onClick={() => fetchCountryIntelligence({ forceRefresh: true })}
                  disabled={isRefreshing}
                  aria-label="Refresh country intelligence"
                  title="Refresh live wire and AI briefing"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-red-600 dark:hover:border-red-600 transition-colors disabled:opacity-50"
                >
                  <RefreshCw
                    size={14}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className={isRefreshing ? "animate-spin" : ""}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setDarkMode((prev) => !prev)}
                  aria-label="Toggle dark mode"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-red-600 dark:hover:border-red-600 transition-colors"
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
          <section className="px-4 sm:px-6 py-6 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60">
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
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="text-red-600 dark:text-red-500 font-semibold uppercase tracking-wide">
                      Country Intelligence Hub
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{profile.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{profile.region}</span>
                  </div>

                  <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white mt-1 leading-tight">
                    {profile.name}
                  </h1>

                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                    {profile.officialName} · Capital: {profile.capital}
                  </p>
                </div>
              </div>

              {/* View Switcher + Direct Portal News Link */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex items-center p-1 rounded-md bg-zinc-200/70 dark:bg-zinc-800/80">
                  <button
                    type="button"
                    onClick={() => setActiveTab("intelligence")}
                    className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      activeTab === "intelligence"
                        ? "bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm"
                        : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                    }`}
                  >
                    Intelligence Hub
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("profile")}
                    className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      activeTab === "profile"
                        ? "bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm"
                        : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                    }`}
                  >
                    Country Profile
                  </button>
                </div>

                <Link
                  href={`/?country=${encodeURIComponent(profile.name)}`}
                  className="px-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-red-600 text-xs font-mono font-semibold text-zinc-800 dark:text-zinc-200 transition-colors whitespace-nowrap"
                >
                  Portal Feed →
                </Link>
              </div>
            </div>

            {/* Clean Unboxed Live Telemetry Row */}
            <div className="mt-4 pt-3 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong className="text-zinc-950 dark:text-zinc-100">
                    {articles.length}
                  </strong>{" "}
                  verified {articles.length === 1 ? "dispatch" : "dispatches"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-zinc-950 dark:text-zinc-100">
                    {publishers.length}
                  </strong>{" "}
                  international {publishers.length === 1 ? "source" : "sources"}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-zinc-950 dark:text-zinc-100">
                    {relatedCountries.length}
                  </strong>{" "}
                  related nations
                </span>
              </div>

              {lastUpdatedLabel && (
                <span className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                  <Clock size={12} strokeWidth={1.75} aria-hidden="true" />
                  Last updated {lastUpdatedLabel}
                </span>
              )}
            </div>
          </section>

          {activeTab === "profile" ? (
            /* DEDICATED COUNTRY PROFILE VIEW */
            <section className="px-4 sm:px-6 py-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50">
                  <p className="font-mono text-[10px] text-zinc-500 uppercase flex items-center gap-1.5">
                    <MapPin size={12} strokeWidth={1.75} aria-hidden="true" />
                    Capital &amp; Geography
                  </p>
                  <p className="text-base font-semibold text-zinc-950 dark:text-white mt-1.5">
                    {profile.capital}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                    {profile.subregion} ({profile.region})
                  </p>
                </div>

                <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50">
                  <p className="font-mono text-[10px] text-zinc-500 uppercase flex items-center gap-1.5">
                    <Compass size={12} strokeWidth={1.75} aria-hidden="true" />
                    Strategic Theater
                  </p>
                  <p className="text-base font-semibold text-zinc-950 dark:text-white mt-1.5">
                    {profile.theater}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                    ISO {profile.iso2} / {profile.code}
                  </p>
                </div>

                <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50">
                  <p className="font-mono text-[10px] text-zinc-500 uppercase flex items-center gap-1.5">
                    <Radar size={12} strokeWidth={1.75} aria-hidden="true" />
                    Live Wire Coverage
                  </p>
                  <p className="font-mono text-base font-bold text-red-600 mt-1.5 tabular-nums">
                    {articles.length} Dispatches
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 tabular-nums">
                    Across {publishers.length} verified publishers
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-6">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-zinc-950 dark:text-white mb-2">
                      Geopolitical Overview
                    </h2>
                    <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {profile.overview}
                    </p>
                  </div>

                  {profile.strategicDomains.length > 0 && (
                    <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800">
                      <h3 className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
                        Primary Strategic Domains
                      </h3>
                      <ul className="space-y-2 text-sm text-zinc-800 dark:text-zinc-200">
                        {profile.strategicDomains.map((domain) => (
                          <li key={domain} className="flex items-start gap-2.5">
                            <span className="text-red-600 font-mono text-xs mt-0.5">—</span>
                            <span>{domain}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {profile.blocs.length > 0 && (
                    <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800">
                      <h3 className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2.5">
                        Multilateral Blocs &amp; Institutions
                      </h3>
                      <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                        {profile.blocs.join("  ·  ")}
                      </p>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 space-y-6">
                  <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50">
                    <h3 className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
                      Coverage by Category
                    </h3>
                    <div className="space-y-2 font-mono text-xs tabular-nums">
                      {INTEL_CATEGORIES.map((cat) => (
                        <div
                          key={cat}
                          className="flex items-center justify-between py-1 border-b border-zinc-200/70 dark:border-zinc-800/70 last:border-b-0"
                        >
                          <span className="text-zinc-700 dark:text-zinc-300">{cat}</span>
                          <span className="font-semibold text-zinc-950 dark:text-white">
                            {categoryCounts[cat] || 0}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {publishers.length > 0 && (
                    <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/50">
                      <h3 className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
                        Active International Publishers
                      </h3>
                      <div className="space-y-1.5 font-mono text-xs tabular-nums">
                        {publishers.map((pub) => (
                          <div
                            key={pub.name}
                            className="flex items-center justify-between py-1 border-b border-zinc-200/70 dark:border-zinc-800/70 last:border-b-0"
                          >
                            <span className="text-zinc-700 dark:text-zinc-300 truncate pr-2">
                              {pub.name}
                            </span>
                            <span className="font-semibold text-zinc-950 dark:text-white shrink-0">
                              {pub.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : (
            /* FULL COUNTRY INTELLIGENCE HUB VIEW */
            <>
              {/* AI COUNTRY INTELLIGENCE BRIEFING + WHY THIS MATTERS */}
              <section className="px-4 sm:px-6 py-6 border-b border-zinc-200 dark:border-zinc-800">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Left: AI-Generated Country Intelligence Briefing */}
                  <div className="lg:col-span-7 p-5 rounded-md bg-[#111318] text-zinc-100 border border-white/[0.1] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/[0.08]">
                        <div className="flex items-center gap-2">
                          <Radar
                            size={15}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="text-sky-300"
                          />
                          <h2 className="font-mono text-[11px] tracking-[0.14em] text-zinc-200 uppercase font-semibold">
                            AI Country Intelligence Briefing
                          </h2>
                        </div>

                        {aiState.status === "ready" && aiState.articleCountUsed > 0 && (
                          <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                            Grounded in {aiState.articleCountUsed} dispatches
                          </span>
                        )}
                      </div>

                      {aiState.status === "loading" && (
                        <div className="space-y-2.5 animate-pulse py-1" aria-label="Generating intelligence briefing">
                          <div className="h-3.5 bg-white/[0.08] rounded w-full" />
                          <div className="h-3.5 bg-white/[0.08] rounded w-11/12" />
                          <div className="h-3.5 bg-white/[0.08] rounded w-4/5" />
                          <div className="pt-3 space-y-2">
                            <div className="h-3 bg-white/[0.06] rounded w-2/3" />
                            <div className="h-3 bg-white/[0.06] rounded w-3/4" />
                          </div>
                        </div>
                      )}

                      {aiState.status === "ready" && aiState.briefing && (
                        <div className="space-y-4">
                          <p className="text-[14px] leading-relaxed text-zinc-100">
                            {aiState.briefing.executiveBriefing}
                          </p>

                          {aiState.briefing.watchpoints?.length > 0 && (
                            <div className="pt-3 border-t border-white/[0.08]">
                              <p className="font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase mb-2">
                                Key Watchpoints
                              </p>
                              <ul className="space-y-1.5 text-xs text-zinc-300 leading-relaxed">
                                {aiState.briefing.watchpoints.map((point, idx) => (
                                  <li key={idx} className="flex items-start gap-2">
                                    <span className="font-mono text-sky-300 shrink-0">
                                      0{idx + 1}.
                                    </span>
                                    <span>{point}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}

                      {(aiState.status === "unavailable" || aiState.status === "no_articles") && (
                        <div className="space-y-3 py-1">
                          <div className="flex items-start gap-2.5 text-xs text-zinc-300 leading-relaxed">
                            <AlertCircle
                              size={15}
                              strokeWidth={1.75}
                              aria-hidden="true"
                              className="text-sky-300 shrink-0 mt-0.5"
                            />
                            <p>{aiState.error}</p>
                          </div>

                          {developments.length > 0 && (
                            <div className="pt-3 border-t border-white/[0.08]">
                              <p className="font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase mb-2">
                                Latest Verified Wire Headlines
                              </p>
                              <ul className="space-y-1.5 text-xs text-zinc-200">
                                {developments.slice(0, 3).map((dev) => (
                                  <li key={dev.id} className="flex items-start gap-2">
                                    <span className="text-red-500 font-mono shrink-0">—</span>
                                    <span>
                                      {dev.title}{" "}
                                      <span className="text-zinc-400 font-mono text-[10px]">
                                        ({dev.source_name || "Wire"})
                                      </span>
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2 font-mono text-[10px] text-zinc-500">
                      <span>Source-grounded synthesis · Zero fabricated statistics</span>
                      <button
                        type="button"
                        onClick={() => fetchCountryIntelligence({ forceRefresh: true })}
                        disabled={isRefreshing}
                        className="text-sky-300 hover:text-sky-200 disabled:opacity-50 transition-colors"
                      >
                        {isRefreshing ? "Updating..." : "Refresh brief"}
                      </button>
                    </div>
                  </div>

                  {/* Right: "Why This Matters" Geopolitical Analysis */}
                  <div className="lg:col-span-5 p-5 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-zinc-200 dark:border-zinc-800">
                        <h2 className="font-mono text-[11px] tracking-[0.14em] text-red-600 dark:text-red-500 uppercase font-semibold">
                          Why This Matters
                        </h2>
                        <span className="font-mono text-[10px] text-zinc-500">
                          Geopolitical Analysis
                        </span>
                      </div>

                      {aiState.status === "loading" && (
                        <div className="space-y-2.5 animate-pulse py-1">
                          <div className="h-3.5 bg-zinc-200 dark:bg-zinc-800 rounded w-full" />
                          <div className="h-3.5 bg-zinc-200 dark:bg-zinc-800 rounded w-10/12" />
                          <div className="h-3.5 bg-zinc-200 dark:bg-zinc-800 rounded w-9/12" />
                        </div>
                      )}

                      {aiState.status === "ready" && aiState.briefing?.whyThisMatters ? (
                        <p className="text-[14px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                          {aiState.briefing.whyThisMatters}
                        </p>
                      ) : aiState.status !== "loading" ? (
                        <div className="space-y-2.5">
                          <p className="text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                            {profile.overview}
                          </p>
                          {profile.strategicDomains.length > 0 && (
                            <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              Strategic focus: {profile.strategicDomains.join(" · ")}
                            </p>
                          )}
                        </div>
                      ) : null}
                    </div>

                    {profile.blocs.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                        <span className="uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mr-1.5">
                          Blocs:
                        </span>
                        <span className="text-zinc-700 dark:text-zinc-300">
                          {profile.blocs.join(" · ")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* CATEGORY FILTER BAR: Politics, Defence, Economy, Diplomacy, Security */}
              <section className="px-4 sm:px-6 py-3.5 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Filter country news by intelligence category"
                    className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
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
                              ? "bg-zinc-950 dark:bg-red-600 text-white border-zinc-950 dark:border-red-600 font-semibold"
                              : "bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-900 dark:hover:border-zinc-600"
                          }`}
                        >
                          <Icon size={13} strokeWidth={1.75} aria-hidden="true" />
                          <span>{cat}</span>
                          <span
                            className={`text-[10px] tabular-nums ${
                              isSelected ? "text-white/80" : "text-zinc-400"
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
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search ${profile.name} news...`}
                      aria-label={`Search ${profile.name} news`}
                      className="w-full h-[38px] pl-8 pr-3 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:border-red-600 focus:outline-none font-mono text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                    />
                  </div>
                </div>
              </section>

              {/* MAIN CONTENT GRID: Multi-Source News Wire + Important Developments & Related Countries */}
              <div className="px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* LEFT 8 COLS: Filtered Country News Feed */}
                <main className="lg:col-span-8 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                    <h2 className="font-mono text-xs font-bold tracking-wider uppercase text-zinc-900 dark:text-zinc-100">
                      <span className="text-red-600 mr-1.5">■</span>
                      {profile.name} ·{" "}
                      {activeCategory === "All"
                        ? "Latest Verified Dispatches"
                        : `${activeCategory} Dispatches`}
                    </h2>
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                      {filteredArticles.length}{" "}
                      {filteredArticles.length === 1 ? "article" : "articles"}
                    </span>
                  </div>

                  {filteredArticles.length === 0 ? (
                    <div className="p-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/60 text-center space-y-3">
                      <p className="font-serif text-lg font-bold text-zinc-900 dark:text-zinc-100">
                        No live dispatches in this view
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                        {articles.length === 0
                          ? `No articles currently in the live 3-minute wire mention ${profile.name}. GEOPOLITIC.IN never fabricates news — fresh coverage appears automatically when international publishers report on ${profile.name}.`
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
                          className="px-4 py-2 rounded-md bg-zinc-950 dark:bg-red-600 text-white font-mono text-xs font-semibold"
                        >
                          Show All {profile.name} Dispatches
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredArticles.map((item) => {
                        const safeUrl = getSafeExternalUrl(
                          item.source_url || item.canonical_url
                        );
                        const pubTime = formatPublishedTimestamp(
                          item.published_at || item.created_at
                        );
                        const itemCountries = getArticleCountries(item);
                        const intelCats = Array.isArray(item.intelCategories)
                          ? item.intelCategories
                          : [];
                        const isSaved = savedIds.includes(item.id);

                        return (
                          <article
                            key={item.id}
                            className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950"
                          >
                            {/* Unboxed Metadata Row */}
                            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400 mb-2">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                                <span className="text-red-600 dark:text-red-500 font-semibold uppercase">
                                  {item.source_name || "International Wire"}
                                </span>
                                {pubTime && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">{pubTime}</span>
                                  </>
                                )}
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
                                    ? "text-red-600 bg-red-50 dark:bg-red-950/40"
                                    : "text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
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

                            {/* Headline */}
                            <h3 className="font-serif text-lg sm:text-xl font-bold leading-snug text-zinc-950 dark:text-white mb-2">
                              {safeUrl ? (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                >
                                  {item.title}
                                </a>
                              ) : (
                                item.title
                              )}
                            </h3>

                            {/* Summary */}
                            {item.summary && (
                              <p className="text-[13px] text-zinc-600 dark:text-zinc-400 leading-relaxed mb-3">
                                {item.summary}
                              </p>
                            )}

                            {/* Footer: Related Countries + Original Source Link */}
                            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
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
                                          ? "bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 font-semibold"
                                          : "bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:border-red-600 hover:text-red-600"
                                      }`}
                                    >
                                      {countryName}
                                    </button>
                                  );
                                })}
                              </div>

                              {safeUrl && (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline whitespace-nowrap"
                                >
                                  <span>
                                    Read Original at {item.source_name || "Publisher"}
                                  </span>
                                  <ExternalLink size={12} strokeWidth={1.75} aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </main>

                {/* RIGHT 4 COLS: Important Developments, Related Countries & Source Breakdown */}
                <aside className="lg:col-span-4 space-y-6">
                  {/* IMPORTANT DEVELOPMENTS */}
                  <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/60">
                    <h2 className="font-mono text-[11px] font-bold tracking-wider uppercase text-zinc-900 dark:text-zinc-100 pb-2.5 mb-3 border-b border-zinc-200 dark:border-zinc-800">
                      <span className="text-red-600 mr-1.5">■</span>
                      Important Developments
                    </h2>

                    {aiState.status === "ready" &&
                    aiState.briefing?.keyDevelopments?.length > 0 ? (
                      <ol className="space-y-3">
                        {aiState.briefing.keyDevelopments.map((dev, idx) => (
                          <li
                            key={idx}
                            className="pb-3 border-b border-zinc-200/70 dark:border-zinc-800/70 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-zinc-500 mb-1">
                              <span className="text-red-600 font-semibold">
                                0{idx + 1} · {dev.category}
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 leading-snug">
                              {dev.headline}
                            </p>
                            {dev.impact && (
                              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1 leading-relaxed">
                                {dev.impact}
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    ) : developments.length > 0 ? (
                      <ol className="space-y-3">
                        {developments.map((dev, idx) => {
                          const safeUrl = getSafeExternalUrl(
                            dev.source_url || dev.canonical_url
                          );
                          return (
                            <li
                              key={dev.id}
                              className="pb-3 border-b border-zinc-200/70 dark:border-zinc-800/70 last:border-b-0 last:pb-0"
                            >
                              <div className="font-mono text-[10px] text-zinc-500 mb-1 tabular-nums">
                                <span className="text-red-600 font-semibold mr-1.5">
                                  0{idx + 1}.
                                </span>
                                {dev.source_name || "Wire"} ·{" "}
                                {formatPublishedTimestamp(dev.published_at || dev.created_at)}
                              </div>
                              {safeUrl ? (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 hover:text-red-600 transition-colors leading-snug block"
                                >
                                  {dev.title}
                                </a>
                              ) : (
                                <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 leading-snug">
                                  {dev.title}
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    ) : (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Developments appear automatically as live dispatches arrive for{" "}
                        {profile.name}.
                      </p>
                    )}
                  </div>

                  {/* RELATED COUNTRIES (Dynamically Derived from Live Co-Mentions) */}
                  <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/60">
                    <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-zinc-200 dark:border-zinc-800">
                      <h2 className="font-mono text-[11px] font-bold tracking-wider uppercase text-zinc-900 dark:text-zinc-100">
                        <span className="text-red-600 mr-1.5">■</span>
                        Related Countries
                      </h2>
                      <span className="font-mono text-[10px] text-zinc-500">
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
                            className="w-full min-h-[40px] px-2.5 py-2 rounded-md border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-red-600 dark:hover:border-red-500 flex items-center justify-between gap-2 text-left transition-colors"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="text-base leading-none shrink-0">
                                {rel.flag}
                              </span>
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                                  {rel.name}
                                </span>
                                <span className="block font-mono text-[10px] text-zinc-500 truncate">
                                  {rel.region}
                                </span>
                              </span>
                            </span>
                            <span className="font-mono text-[10px] text-zinc-500 tabular-nums shrink-0">
                              {rel.sharedArticles} shared
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Related nations are detected automatically from shared international
                        coverage.
                      </p>
                    )}
                  </div>

                  {/* SOURCE BREAKDOWN */}
                  {publishers.length > 0 && (
                    <div className="p-4 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/60">
                      <h2 className="font-mono text-[11px] font-bold tracking-wider uppercase text-zinc-900 dark:text-zinc-100 pb-2.5 mb-3 border-b border-zinc-200 dark:border-zinc-800">
                        <span className="text-red-600 mr-1.5">■</span>
                        Verified Publishers
                      </h2>
                      <div className="space-y-1.5 font-mono text-xs tabular-nums">
                        {publishers.map((pub) => (
                          <div
                            key={pub.name}
                            className="flex items-center justify-between py-1 border-b border-zinc-200/70 dark:border-zinc-800/70 last:border-b-0"
                          >
                            <span className="text-zinc-700 dark:text-zinc-300 truncate pr-2">
                              {pub.name}
                            </span>
                            <span className="font-semibold text-zinc-950 dark:text-white shrink-0">
                              {pub.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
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
            popupTarget?.profile
              ? allCountryCounts[popupTarget.profile.name] || 0
              : 0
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
