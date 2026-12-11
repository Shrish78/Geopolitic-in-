"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Home,
  Search,
  Sun,
  Moon,
  Bookmark,
  Share2,
  Check,
  Clock,
  MapPin,
  Menu,
  X,
  ExternalLink,
  Layers,
  BookOpen,
  RefreshCw,
  AlertCircle,
  ChevronRight
} from "lucide-react";
import { getCountryProfile } from "../lib/countries";
import { estimateReadingMinutes } from "../lib/articles";
import GeopoliticBrand from "./GeopoliticBrand";
import EditorialImage from "./EditorialImage";

const CountryActionPopup = dynamic(() => import("./CountryActionPopup"), { ssr: false });

const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "World", href: "/?region=ALL" },
  { label: "India", href: "/country/india" },
  { label: "Defence", href: "/?category=DEFENSE" },
  { label: "Economy", href: "/?category=ECONOMY" },
  { label: "Govt Exam Essentials", href: "/exam-essentials" }
];

function formatEditorialDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (!Number.isFinite(date.getTime())) return "";
  return (
    date.toLocaleString("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }) + " IST"
  );
}

function formatCompactDate(isoString, nowMs = null) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (!Number.isFinite(date.getTime())) return "";
  if (typeof nowMs === "number") {
    const diffMs = nowMs - date.getTime();
    if (diffMs >= 0 && diffMs < 60 * 60 * 1000) {
      return `${Math.max(1, Math.floor(diffMs / 60000))}m ago`;
    }
    if (diffMs >= 60 * 60 * 1000 && diffMs < 24 * 60 * 60 * 1000) {
      return `${Math.floor(diffMs / 3600000)}h ago`;
    }
  }
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short"
  });
}

export default function ArticlePageClient({
  article,
  initialDossier,
  aiAvailable = false,
  relatedArticles = [],
  trendingArticles = [],
  latestUpdates = [],
  searchIndex = [],
  countryCounts = {},
  siteLastUpdated = null
}) {
  const router = useRouter();
  const [clientNowMs, setClientNowMs] = useState(null);

  useEffect(() => {
    setClientNowMs(Date.now());
  }, []);

  const [darkMode, setDarkMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const progressBarRef = useRef(null);
  const reportAbortRef = useRef(null);
  const requestSeqRef = useRef(0);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [footerModal, setFooterModal] = useState(null);
  const [popupTarget, setPopupTarget] = useState(null);

  const [dossier, setDossier] = useState(initialDossier);
  const [aiStatus, setAiStatus] = useState(aiAvailable ? "loading" : "ready");
  const [aiError, setAiError] = useState(null);
  const [aiGeneratedAt, setAiGeneratedAt] = useState(null);

  // Keep dossier cleanly synchronized when navigating directly between article routes
  useEffect(() => {
    setDossier(initialDossier);
    setAiStatus(aiAvailable ? "loading" : "ready");
    setAiError(null);
    setAiGeneratedAt(null);
  }, [article.slug, initialDossier, aiAvailable]);

  // Sync Midnight Navy / Daytime Ivory theme preference
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("geopolitic_theme_v2");
      if (savedTheme === "light") setDarkMode(false);
      else if (savedTheme === "dark") setDarkMode(true);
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

  // Sync bookmark state with portal localStorage
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("geopolitic_saved") || "[]");
      if (Array.isArray(saved)) {
        setIsBookmarked(saved.includes(article.id));
      }
    } catch {
      // ignore
    }
  }, [article.id]);

  // Smooth reading progress bar tracking via RAF ref (zero React re-renders while scrolling)
  useEffect(() => {
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const el = progressBarRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      const progress = maxScroll <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / maxScroll));
      el.style.transform = `scaleX(${progress})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Load original AI-synthesized GEOPOLITIC.IN report & geopolitical analysis asynchronously
  const loadEditorialReport = useCallback(
    async ({ forceRefresh = false } = {}) => {
      if (reportAbortRef.current) {
        try {
          reportAbortRef.current.abort();
        } catch {
          // ignore
        }
      }
      const seq = ++requestSeqRef.current;
      setAiStatus("loading");
      setAiError(null);
      const controller = new AbortController();
      reportAbortRef.current = controller;
      let didTimeout = false;
      const timeoutId = setTimeout(() => {
        didTimeout = true;
        controller.abort();
      }, 15000);

      try {
        const params = new URLSearchParams({
          slug: article.slug,
          ...(forceRefresh ? { refresh: "1" } : {})
        });
        const res = await fetch(`/api/article-report?${params.toString()}`, {
          cache: forceRefresh ? "no-store" : "default",
          signal: controller.signal
        });
        const data = await res.json();

        if (controller.signal.aborted || seq !== requestSeqRef.current) return;

        if (!res.ok) {
          setAiStatus("unavailable");
          setAiError(data?.error || "Extended analysis could not be loaded.");
          return;
        }

        if (data.report) {
          setDossier(data.report);
        }
        setAiStatus(data.status || "ready");
        setAiError(data.error || null);
        setAiGeneratedAt(data.generatedAt || null);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const isUserCancel = err?.name === "AbortError" && !didTimeout;
        if (!isUserCancel) {
          setAiStatus("unavailable");
          setAiError(
            didTimeout
              ? "Extended AI analysis timed out. Core verified dossier remains visible below."
              : "Extended AI analysis is temporarily unavailable. Core verified dossier remains visible below."
          );
        }
      } finally {
        clearTimeout(timeoutId);
      }
    },
    [article.slug]
  );

  useEffect(() => {
    if (!aiAvailable) {
      setAiStatus("ready");
      return;
    }
    loadEditorialReport({ forceRefresh: false });
    return () => {
      requestSeqRef.current += 1;
      if (reportAbortRef.current) {
        try {
          reportAbortRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [aiAvailable, loadEditorialReport]);

  const toggleBookmark = useCallback(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("geopolitic_saved") || "[]");
      const list = Array.isArray(saved) ? saved : [];
      const next = list.includes(article.id)
        ? list.filter((id) => id !== article.id)
        : [...list, article.id];
      localStorage.setItem("geopolitic_saved", JSON.stringify(next));
      setIsBookmarked(next.includes(article.id));
    } catch {
      setIsBookmarked((prev) => !prev);
    }
  }, [article.id]);

  const handleShare = useCallback(async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${article.title} — GEOPOLITIC.IN`,
          text: dossier?.subheadline || article.summary || article.title,
          url: shareUrl
        });
        return;
      } catch {
        // fall through to copy
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard && shareUrl) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2200);
      } catch {
        // ignore
      }
    }
  }, [article.title, article.summary, dossier?.subheadline]);

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }, [router]);

  const openCountryPopup = useCallback((countryName, event) => {
    const profile = getCountryProfile(countryName);
    if (!profile) return;
    const anchorRect = event?.currentTarget?.getBoundingClientRect
      ? event.currentTarget.getBoundingClientRect()
      : null;
    setPopupTarget({ profile, anchorRect });
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchIndex
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.region.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchIndex, searchQuery]);

  const readingMinutes = useMemo(() => {
    const parts = [
      article.title,
      dossier?.subheadline,
      dossier?.introduction,
      ...(dossier?.whatHappened || []),
      dossier?.backgroundContext,
      dossier?.geopoliticalSignificance,
      dossier?.impactIndiaAndWorld?.indiaImpact,
      dossier?.impactIndiaAndWorld?.globalImpact,
      ...(dossier?.futureImplications || []),
      ...(dossier?.keyTakeaways || [])
    ];
    return estimateReadingMinutes(parts);
  }, [article.title, dossier]);

  const publishedFormatted = formatEditorialDate(article.published_at || article.created_at);
  const updatedFormatted = formatEditorialDate(
    aiGeneratedAt || siteLastUpdated || article.published_at || article.created_at
  );

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen overflow-x-clip bg-[#F8F8F7] dark:bg-[#080E15] text-[#111111] dark:text-[#F3F2ED] transition-colors">
        {/* CHAMPAGNE GOLD READING PROGRESS INDICATOR */}
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[2.5px] z-50 bg-transparent pointer-events-none"
        >
          <div
            ref={progressBarRef}
            className="h-full bg-[#C81E1E] dark:bg-[#E99A38] origin-left transition-transform duration-100 ease-out"
            style={{ transform: "scaleX(0)" }}
          />
        </div>

        {/* EDITORIAL PUBLICATION HEADER */}
        <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#080E15]/95 backdrop-blur-md border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            {/* Brand + Mobile Menu */}
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                className="lg:hidden w-8 h-8 rounded-md flex items-center justify-center bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] text-[#111111] dark:text-[#F3F2ED] hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors"
              >
                {mobileMenuOpen ? (
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Menu size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>

              <Link
                href="/"
                className="shrink-0 focus-visible:outline-none"
              >
                <GeopoliticBrand size="sm" />
              </Link>
            </div>

            {/* Desktop Primary Navigation */}
            <nav
              aria-label="Publication sections"
              className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#525252] dark:text-[#AAB6C0]"
            >
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors whitespace-nowrap shrink-0"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            {/* Utility Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label="Search articles"
                className="w-8 h-8 rounded-md flex items-center justify-center bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] text-[#111111] dark:text-[#F3F2ED] hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors"
              >
                <Search size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="w-8 h-8 rounded-md flex items-center justify-center bg-[#F8F8F7] dark:bg-[#101923] border border-[#E5E7EB] dark:border-[#1E2E3B] text-[#111111] dark:text-[#E99A38] hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors"
              >
                {darkMode ? (
                  <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Moon size={15} strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Search Drawer */}
          {searchOpen && (
            <div className="border-t border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#101923]">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
                <div className="relative">
                  <Search
                    size={14}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#525252] dark:text-[#247C83]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search GEOPOLITIC.IN reports by headline, country, or category..."
                    aria-label="Search GEOPOLITIC.IN articles"
                    autoFocus
                    className="w-full h-10 pl-9 pr-4 rounded-md bg-[#F8F8F7] dark:bg-[#080E15] border border-[#E5E7EB] dark:border-[#1E2E3B] focus:border-[#111111] dark:focus:border-[#E99A38] focus:outline-none text-xs font-mono text-[#111111] dark:text-[#F3F2ED] placeholder:text-[#525252] dark:placeholder:text-[#AAB6C0]"
                  />
                </div>

                {searchQuery.trim().length > 0 && (
                  <div className="mt-2 divide-y divide-[#E5E7EB] dark:divide-[#1E2E3B] border border-[#E5E7EB] dark:border-[#1E2E3B] rounded-md bg-white dark:bg-[#101923] overflow-hidden">
                    {searchResults.length > 0 ? (
                      searchResults.map((hit) => (
                        <Link
                          key={hit.id}
                          href={`/news/${hit.slug}`}
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery("");
                          }}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#F8F8F7] dark:hover:bg-[#12313A] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111111] dark:text-[#F3F2ED] truncate">
                              {hit.title}
                            </p>
                            <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] mt-0.5">
                              {hit.category} · {hit.region}
                            </p>
                          </div>
                          <ChevronRight size={14} className="text-[#525252] dark:text-[#247C83] shrink-0" />
                        </Link>
                      ))
                    ) : (
                      <p className="px-3.5 py-3 text-xs text-[#525252] dark:text-[#AAB6C0] font-mono">
                        No articles matched &ldquo;{searchQuery}&rdquo;.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile Responsive Navigation */}
          {mobileMenuOpen && (
            <nav
              aria-label="Mobile publication sections"
              className="lg:hidden border-t border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#101923] px-4 py-3 grid grid-cols-2 gap-1.5"
            >
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[40px] px-3 py-2 rounded-md text-xs font-medium text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#12313A] flex items-center"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </header>

        {/* SUB-BAR: BACK, HOME & BREADCRUMB */}
        <div className="bg-[#F8F8F7]/80 dark:bg-[#101923] border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 font-mono text-[11px]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-[#111111] dark:text-[#AAB6C0] hover:text-[#C81E1E] dark:hover:text-[#F2A64A] font-semibold transition-colors whitespace-nowrap"
              >
                <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Back to News</span>
              </button>

              <span aria-hidden="true" className="text-[#D1D5DB] dark:text-[#1E2E3B]">|</span>

              <Link
                href="/"
                aria-label="Go to GEOPOLITIC.IN Home"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#080E15] text-[#111111] dark:text-[#F3F2ED] hover:border-[#111111] dark:hover:border-[#E99A38] hover:text-[#C81E1E] dark:hover:text-[#F2A64A] font-semibold transition-colors whitespace-nowrap"
              >
                <Home size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>Home</span>
              </Link>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-[#525252] dark:text-[#247C83] truncate">
              <Link href="/" className="hover:text-[#111111] dark:hover:text-[#F3F2ED] transition-colors">
                GEOPOLITIC.IN
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-[#C81E1E] dark:text-[#E99A38] font-semibold">
                {article.category || article.deskLabel || "Geopolitics"}
              </span>
            </div>
          </div>
        </div>

        {/* MAIN EDITORIAL CANVAS */}
        <div className="max-w-6xl mx-auto bg-white dark:bg-[#080E15] border-x border-[#E5E7EB] dark:border-[#1E2E3B]">
          <div className="px-4 sm:px-8 py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
            {/* LEFT 8 COLUMNS: ARTICLE CONTENT */}
            <article className="lg:col-span-8 min-w-0">
              {/* Unboxed Editorial Kicker */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] text-[#525252] dark:text-[#247C83] mb-3.5">
                <span className="text-[#C81E1E] dark:text-[#E99A38] font-bold uppercase tracking-[0.14em]">
                  {article.category || "Geopolitics"}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={11} strokeWidth={1.75} aria-hidden="true" />
                  {article.locationLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock size={11} strokeWidth={1.75} aria-hidden="true" />
                  {readingMinutes} min read
                </span>
              </div>

              {/* Large Broadsheet Headline */}
              <h1
                className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.14] text-[#111111] dark:text-[#F3F2ED] mb-4"
                style={{ textWrap: "balance" }}
              >
                {article.title}
              </h1>

              {/* Subheadline */}
              {dossier?.subheadline && (
                <p className="text-base sm:text-lg text-[#525252] dark:text-[#AAB6C0] leading-relaxed mb-5 max-w-2xl">
                  {dossier.subheadline}
                </p>
              )}

              {/* Byline, Publication & Updated Dates + Share/Bookmark Controls */}
              <div className="py-3.5 border-y border-[#E5E7EB] dark:border-[#1E2E3B] flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#111111] dark:text-[#F3F2ED]">
                    GEOPOLITIC.IN Intelligence Desk
                    <span className="font-normal text-[#525252] dark:text-[#AAB6C0]">
                      {" "}
                      · Synthesized from verified international reporting
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-[#525252] dark:text-[#247C83] tabular-nums">
                    {publishedFormatted && <span>Published: {publishedFormatted}</span>}
                    {updatedFormatted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Updated: {updatedFormatted}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="h-9 px-3 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7] dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] text-xs font-medium text-[#111111] dark:text-[#F3F2ED] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {copiedLink ? (
                      <>
                        <Check size={14} strokeWidth={1.75} className="text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Share2 size={14} strokeWidth={1.75} />
                        <span>Share</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={toggleBookmark}
                    className={`h-9 px-3 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      isBookmarked
                        ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-semibold"
                        : "border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7] dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] text-[#111111] dark:text-[#F3F2ED]"
                    }`}
                  >
                    <Bookmark
                      size={14}
                      strokeWidth={1.75}
                      fill={isBookmarked ? "currentColor" : "none"}
                    />
                    <span>{isBookmarked ? "Saved" : "Bookmark"}</span>
                  </button>
                </div>
              </div>

              {/* Large High-Resolution Cover Image with Smart Anti-Stretch Framing */}
              <figure className="mb-8">
                <div className="w-full rounded-lg overflow-hidden border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#101923]">
                  <EditorialImage
                    src={article.image_url}
                    alt={article.title}
                    variant="article"
                    aspectClass="aspect-[16/9]"
                    priority
                    fallbackKicker="GEOPOLITIC.IN · VISUAL BRIEFING"
                    fallbackRegion={article.region || article.theater || "GLOBAL"}
                    fallbackTitle={article.title}
                  />
                </div>
                <figcaption className="mt-2 font-mono text-[11px] text-[#525252] dark:text-[#247C83] flex items-center justify-between gap-2">
                  <span>GEOPOLITIC.IN Editorial Dispatch · {article.locationLabel}</span>
                  <span className="uppercase">{article.region || "Global"}</span>
                </figcaption>
              </figure>

              {/* SECTION 1: FACTUAL REPORTING — INTRODUCTION & WHAT HAPPENED */}
              <div className="max-w-2xl space-y-7">
                <section aria-labelledby="factual-report-heading">
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <h2
                      id="factual-report-heading"
                      className="font-mono text-[11px] font-bold tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] uppercase"
                    >
                      Factual Reporting · What Happened
                    </h2>
                    {aiStatus === "loading" && (
                      <span className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] inline-flex items-center gap-1.5">
                        <RefreshCw size={11} className="animate-spin text-[#E99A38]" />
                        Compiling full dossier...
                      </span>
                    )}
                  </div>

                  {dossier?.introduction && (
                    <p className="text-[16px] sm:text-[17.5px] leading-[1.8] text-[#111111] dark:text-[#F3F2ED] font-normal mb-5">
                      {dossier.introduction}
                    </p>
                  )}

                  <div className="space-y-4">
                    {(dossier?.whatHappened || []).map((para, idx) => (
                      <p
                        key={idx}
                        className="text-[15.5px] leading-[1.8] text-[#374151] dark:text-[#AAB6C0]"
                      >
                        {para}
                      </p>
                    ))}
                  </div>
                </section>

                {/* SECTION 2: IMPORTANT FACTS & KEY TAKEAWAYS */}
                {Array.isArray(dossier?.keyTakeaways) && dossier.keyTakeaways.length > 0 && (
                  <section className="p-5 sm:p-6 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/70 dark:bg-[#101923]">
                    <h2 className="font-mono text-[11px] font-bold tracking-[0.14em] text-[#111111] dark:text-[#F3F2ED] uppercase mb-3.5 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                      Key Facts &amp; Takeaways
                    </h2>
                    <ol className="space-y-2.5 text-[14.5px] leading-relaxed text-[#374151] dark:text-[#AAB6C0]">
                      {dossier.keyTakeaways.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="font-mono text-xs font-bold text-[#C81E1E] dark:text-[#E99A38] shrink-0 mt-0.5 tabular-nums">
                            0{idx + 1}.
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                {/* SECTION 3: IMPORTANT DEVELOPMENTS & TIMELINE */}
                {Array.isArray(dossier?.timeline) && dossier.timeline.length > 0 && (
                  <section className="pt-6 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
                    <h2 className="font-serif text-2xl font-bold text-[#111111] dark:text-[#F3F2ED] mb-4">
                      Important Developments &amp; Timeline
                    </h2>
                    <div className="space-y-4 border-l-2 border-[#E5E7EB] dark:border-[#1E2E3B] pl-4 ml-1">
                      {dossier.timeline.map((step, idx) => (
                        <div key={idx} className="relative pb-3 last:pb-0">
                          <span className="absolute -left-[21px] top-1.5 w-2 h-2 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                          <p className="font-mono text-[11px] font-semibold text-[#C81E1E] dark:text-[#E99A38] uppercase tracking-wide mb-1">
                            0{idx + 1} · {step.stage}
                          </p>
                          <p className="text-[14.5px] leading-relaxed text-[#374151] dark:text-[#AAB6C0]">
                            {step.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* SECTION 4: COUNTRIES & ORGANIZATIONS INVOLVED */}
                {((dossier?.countriesInvolved?.length || 0) > 0 ||
                  (dossier?.organizationsInvolved?.length || 0) > 0) && (
                  <section className="pt-6 border-t border-[#E5E7EB] dark:border-[#1E2E3B] space-y-4">
                    <h2 className="font-serif text-2xl font-bold text-[#111111] dark:text-[#F3F2ED]">
                      Countries &amp; Organizations Involved
                    </h2>

                    {dossier?.countriesInvolved?.length > 0 && (
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-2.5">
                          Nations in Focus (Click for Country Intelligence)
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {dossier.countriesInvolved.map((c) => (
                            <button
                              key={c.name}
                              type="button"
                              onClick={(e) => openCountryPopup(c.name, e)}
                              className="min-h-[36px] px-3 py-1.5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7] dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] text-xs font-medium text-[#111111] dark:text-[#F3F2ED] inline-flex items-center gap-1.5 transition-colors"
                            >
                              <span>{c.flag}</span>
                              <span>{c.name}</span>
                              <span className="font-mono text-[10px] text-[#525252] dark:text-[#247C83]">
                                {c.region}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {dossier?.organizationsInvolved?.length > 0 && (
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-1.5">
                          Institutions &amp; Alliances Referenced
                        </p>
                        <p className="text-sm text-[#374151] dark:text-[#AAB6C0] leading-relaxed">
                          {dossier.organizationsInvolved.join("  ·  ")}
                        </p>
                      </div>
                    )}
                  </section>
                )}

                {/* SECTION 5: CLEARLY DISTINGUISHED AI-ASSISTED GEOPOLITICAL ANALYSIS */}
                <section className="pt-6 border-t border-[#E5E7EB] dark:border-[#1E2E3B] space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers
                        size={15}
                        strokeWidth={1.75}
                        className="text-[#C81E1E] dark:text-[#E99A38]"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#F3F2ED]">
                        {dossier?.mode === "ai-synthesized"
                          ? "GEOPOLITIC.IN AI-Assisted Strategic Analysis"
                          : "GEOPOLITIC.IN Strategic Context"}
                      </span>
                    </div>

                    <span className="font-mono text-[10px] text-[#525252] dark:text-[#247C83]">
                      Analysis separated from factual reporting
                    </span>
                  </div>

                  {aiStatus === "unavailable" && aiError && (
                    <div className="p-3.5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7] dark:bg-[#101923] flex items-start gap-2.5 text-xs text-[#525252] dark:text-[#AAB6C0]">
                      <AlertCircle size={15} className="shrink-0 mt-0.5 text-[#247C83]" />
                      <div className="space-y-1">
                        <p>{aiError}</p>
                        <button
                          type="button"
                          onClick={() => loadEditorialReport({ forceRefresh: true })}
                          className="font-mono text-[11px] font-semibold text-[#C81E1E] dark:text-[#E99A38] hover:underline"
                        >
                          Retry AI analysis
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Background & Historical Context */}
                  {dossier?.backgroundContext && (
                    <div>
                      <h3 className="font-serif text-xl font-bold text-[#111111] dark:text-[#F3F2ED] mb-2">
                        Background &amp; Historical Context
                      </h3>
                      <p className="text-[15px] leading-[1.8] text-[#374151] dark:text-[#AAB6C0]">
                        {dossier.backgroundContext}
                      </p>
                    </div>
                  )}

                  {/* Geopolitical Significance */}
                  {dossier?.geopoliticalSignificance && (
                    <div>
                      <h3 className="font-serif text-xl font-bold text-[#111111] dark:text-[#F3F2ED] mb-2">
                        Geopolitical Significance
                      </h3>
                      <p className="text-[15px] leading-[1.8] text-[#374151] dark:text-[#AAB6C0]">
                        {dossier.geopoliticalSignificance}
                      </p>
                    </div>
                  )}

                  {/* Impact on India and the World */}
                  {dossier?.impactIndiaAndWorld && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                        <h3 className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#C81E1E] dark:text-[#E99A38] mb-2">
                          Impact on India
                        </h3>
                        <p className="text-[13.5px] leading-relaxed text-[#374151] dark:text-[#AAB6C0]">
                          {dossier.impactIndiaAndWorld.indiaImpact}
                        </p>
                      </div>

                      <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923]">
                        <h3 className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#111111] dark:text-[#247C83] mb-2">
                          Global Implications
                        </h3>
                        <p className="text-[13.5px] leading-relaxed text-[#374151] dark:text-[#AAB6C0]">
                          {dossier.impactIndiaAndWorld.globalImpact}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Future Implications */}
                  {Array.isArray(dossier?.futureImplications) &&
                    dossier.futureImplications.length > 0 && (
                      <div>
                        <h3 className="font-serif text-xl font-bold text-[#111111] dark:text-[#F3F2ED] mb-2.5">
                          Future Implications &amp; What to Watch
                        </h3>
                        <ul className="space-y-2 text-[14.5px] leading-relaxed text-[#374151] dark:text-[#AAB6C0]">
                          {dossier.futureImplications.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span className="font-mono text-xs text-[#C81E1E] dark:text-[#E99A38] mt-1">
                                —
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                </section>

                {/* DISCREET SOURCES & REFERENCES (TRANSPARENT ATTRIBUTION) */}
                {Array.isArray(dossier?.sources) && dossier.sources.length > 0 && (
                  <section className="pt-6 mt-6 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
                    <h2 className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#525252] dark:text-[#247C83] uppercase mb-2">
                      Sources &amp; References
                    </h2>
                    <p className="text-[11.5px] text-[#525252] dark:text-[#AAB6C0] leading-relaxed mb-3">
                      This GEOPOLITIC.IN report is an original synthesis compiled from verified
                      international reporting listed below. Analytical commentary is editorial
                      context prepared separately from factual source reports.
                    </p>
                    <ul className="space-y-2 text-xs">
                      {dossier.sources.map((src, idx) => (
                        <li
                          key={idx}
                          className="flex flex-wrap items-baseline justify-between gap-2 py-1.5 border-b border-[#E5E7EB]/70 dark:border-[#1E2E3B]/70 last:border-b-0"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[10px] text-[#247C83] mr-2">
                              [{idx + 1}]
                            </span>
                            <span className="font-medium text-[#111111] dark:text-[#F3F2ED]">
                              {src.publisher}
                            </span>
                            {src.publishedAt && (
                              <span className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] ml-2 tabular-nums">
                                {formatCompactDate(src.publishedAt, clientNowMs)}
                              </span>
                            )}
                          </div>
                          {src.url && (
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#111111] dark:text-[#247C83] hover:text-[#C81E1E] dark:hover:text-[#F2A64A] underline underline-offset-2 shrink-0"
                            >
                              <span>Reference link</span>
                              <ExternalLink size={11} strokeWidth={1.75} aria-hidden="true" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              {/* RELATED NEWS ARTICLES (ALL INTERNAL TO GEOPOLITIC.IN) */}
              {relatedArticles.length > 0 && (
                <section className="mt-10 pt-8 border-t border-[#E5E7EB] dark:border-[#1E2E3B]">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="font-serif text-2xl font-bold text-[#111111] dark:text-[#F3F2ED]">
                      Related Geopolitical Reports
                    </h2>
                    <Link
                      href="/"
                      className="font-mono text-[11px] font-semibold text-[#C81E1E] dark:text-[#E99A38] hover:underline"
                    >
                      All Reports →
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {relatedArticles.map((rel) => (
                      <Link
                        key={rel.id}
                        href={`/news/${rel.slug}`}
                        prefetch={false}
                        className="editorial-card group p-4 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/60 dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38]/60 flex flex-col justify-between"
                      >
                        <div>
                          <div className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] mb-1.5 flex items-center gap-1.5">
                            <span className="text-[#C81E1E] dark:text-[#E99A38] font-semibold uppercase">
                              {rel.category || "Geopolitics"}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{rel.region || rel.theater || "Global"}</span>
                          </div>
                          <h3 className="font-serif text-base font-bold leading-snug text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38] transition-colors mb-2">
                            {rel.title}
                          </h3>
                        </div>
                        <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] tabular-nums">
                          GEOPOLITIC.IN · {formatCompactDate(rel.published_at || rel.created_at, clientNowMs)} ·{" "}
                          {estimateReadingMinutes([rel.title, rel.summary])}m read
                        </p>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </article>

            {/* RIGHT 4 COLUMNS: EDITORIAL SIDEBAR */}
            <aside className="lg:col-span-4 space-y-6">
              {/* IMPORTANT FACTS DOSSIER BOX */}
              <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/70 dark:bg-[#101923]">
                <h2 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#F3F2ED] pb-2.5 mb-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                  Important Facts
                </h2>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#E5E7EB]/70 dark:border-[#1E2E3B]/70">
                    <dt className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase">
                      Desk
                    </dt>
                    <dd className="font-semibold text-[#111111] dark:text-[#F3F2ED] text-right">
                      {article.category || "Geopolitics"}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#E5E7EB]/70 dark:border-[#1E2E3B]/70">
                    <dt className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase">
                      Region
                    </dt>
                    <dd className="font-semibold text-[#111111] dark:text-[#F3F2ED] text-right">
                      {article.region || article.theater || "Global"}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#E5E7EB]/70 dark:border-[#1E2E3B]/70">
                    <dt className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase">
                      Location
                    </dt>
                    <dd className="font-semibold text-[#111111] dark:text-[#F3F2ED] text-right">
                      {article.locationLabel}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#E5E7EB]/70 dark:border-[#1E2E3B]/70">
                    <dt className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase">
                      Read Time
                    </dt>
                    <dd className="font-mono font-semibold text-[#111111] dark:text-[#F3F2ED] tabular-nums">
                      {readingMinutes} min
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] uppercase">
                      References
                    </dt>
                    <dd className="font-mono font-semibold text-[#C81E1E] dark:text-[#E99A38] tabular-nums">
                      {dossier?.sources?.length || 1} verified
                    </dd>
                  </div>
                </dl>
              </div>

              {/* TRENDING NEWS */}
              {trendingArticles.length > 0 && (
                <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#101923]">
                  <h2 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#F3F2ED] pb-2.5 mb-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                    Trending News
                  </h2>
                  <ol className="space-y-3">
                    {trendingArticles.map((item, idx) => (
                      <li
                        key={item.id}
                        className="pb-3 border-b border-[#E5E7EB]/60 dark:border-[#1E2E3B]/70 last:border-b-0 last:pb-0"
                      >
                        <Link href={`/news/${item.slug}`} prefetch={false} className="group flex items-start gap-2.5">
                          <span className="font-mono text-xs font-bold text-[#C81E1E] dark:text-[#E99A38] shrink-0 mt-0.5 tabular-nums">
                            0{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold leading-snug text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38] transition-colors">
                              {item.title}
                            </p>
                            <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] mt-1 tabular-nums">
                              {item.category || "Geopolitics"} ·{" "}
                              {formatCompactDate(item.published_at || item.created_at, clientNowMs)}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* RELATED STORIES */}
              {relatedArticles.length > 0 && (
                <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-white dark:bg-[#101923]">
                  <h2 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#F3F2ED] pb-2.5 mb-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#525252] dark:bg-[#247C83]" />
                    Related Stories
                  </h2>
                  <div className="space-y-3">
                    {relatedArticles.map((rel) => (
                      <Link
                        key={rel.id}
                        href={`/news/${rel.slug}`}
                        prefetch={false}
                        className="block pb-3 border-b border-[#E5E7EB]/60 dark:border-[#1E2E3B]/70 last:border-b-0 last:pb-0 group"
                      >
                        <p className="text-xs font-semibold leading-snug text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38] transition-colors">
                          {rel.title}
                        </p>
                        <p className="font-mono text-[10px] text-[#525252] dark:text-[#247C83] mt-1 tabular-nums">
                          {rel.region || "Global"} ·{" "}
                          {formatCompactDate(rel.published_at || rel.created_at, clientNowMs)}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* LATEST UPDATES */}
              {latestUpdates.length > 0 && (
                <div className="p-4 sm:p-5 rounded-md border border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/70 dark:bg-[#101923]">
                  <h2 className="font-mono text-[11px] font-bold tracking-[0.14em] uppercase text-[#111111] dark:text-[#F3F2ED] pb-2.5 mb-3 border-b border-[#E5E7EB] dark:border-[#1E2E3B] flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E] dark:bg-[#E99A38]" />
                    Latest Updates
                  </h2>
                  <ul className="space-y-2.5">
                    {latestUpdates.map((item) => (
                      <li
                        key={item.id}
                        className="pb-2.5 border-b border-[#E5E7EB]/60 dark:border-[#1E2E3B]/70 last:border-b-0 last:pb-0"
                      >
                        <Link href={`/news/${item.slug}`} prefetch={false} className="group block">
                          <span className="font-mono text-[10px] text-[#C81E1E] dark:text-[#E99A38] tabular-nums">
                            {formatCompactDate(item.published_at || item.created_at, clientNowMs)}
                          </span>
                          <p className="text-xs font-medium text-[#111111] dark:text-[#F3F2ED] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38] transition-colors leading-snug mt-0.5">
                            {item.title}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* GOVT EXAM ESSENTIALS CALLOUT */}
              <div className="p-5 rounded-md bg-[#101923] text-[#F3F2ED] border border-[#1E2E3B]">
                <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-[#E99A38] uppercase mb-1.5">
                  <BookOpen size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>UPSC &amp; Exam Prep</span>
                </div>
                <p className="font-serif text-base font-bold text-[#F3F2ED] mb-1.5">
                  Govt Exam Essentials &amp; Daily Quiz
                </p>
                <p className="text-xs text-[#AAB6C0] leading-relaxed mb-3.5">
                  Study structured international relations notes and test yourself with today&apos;s
                  geopolitics quiz.
                </p>
                <Link
                  href="/exam-essentials"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E99A38] text-[#111111] hover:bg-[#F2A64A] font-mono text-[11px] font-bold transition-colors"
                >
                  <span>Open Exam Essentials</span>
                  <ChevronRight size={13} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>

          {/* PUBLICATION FOOTER (100% GEOPOLITIC.IN BRANDED) */}
          <footer className="px-4 sm:px-8 py-8 border-t border-[#E5E7EB] dark:border-[#1E2E3B] bg-[#F8F8F7]/70 dark:bg-[#101923]">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-[#E5E7EB] dark:border-[#1E2E3B]">
              <div className="max-w-md">
                <Link href="/" className="text-xl font-black tracking-tight text-[#111111] dark:text-[#F3F2ED]">
                  GEOPOLITIC<span className="text-[#C81E1E] dark:text-[#E99A38]">.IN</span>
                </Link>
                <p className="font-mono text-[10px] tracking-[0.14em] text-[#525252] dark:text-[#247C83] mt-1 uppercase">
                  BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
                </p>
                <p className="text-xs text-[#525252] dark:text-[#AAB6C0] leading-relaxed mt-2">
                  Independent geopolitical news, defence analysis, country intelligence, and
                  competitive exam briefings published on GEOPOLITIC.IN.
                </p>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#525252] dark:text-[#AAB6C0]">
                <button
                  type="button"
                  onClick={() => setFooterModal("about")}
                  className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                >
                  About Us
                </button>
                <button
                  type="button"
                  onClick={() => setFooterModal("contact")}
                  className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                >
                  Contact Us
                </button>
                <button
                  type="button"
                  onClick={() => setFooterModal("privacy")}
                  className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setFooterModal("terms")}
                  className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                >
                  Terms and Conditions
                </button>
                <button
                  type="button"
                  onClick={() => setFooterModal("editorial")}
                  className="hover:text-[#C81E1E] dark:hover:text-[#F2A64A] transition-colors"
                >
                  Editorial Policy
                </button>
              </div>
            </div>

            <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-[11px] text-[#525252] dark:text-[#247C83]">
              <span>© {new Date().getFullYear()} GEOPOLITIC.IN. All rights reserved.</span>
              <span>Global Geopolitical Intelligence Publication</span>
            </div>
          </footer>
        </div>

        {/* FOOTER POLICY & EDITORIAL MODALS */}
        {footerModal && (
          <div
            onClick={() => setFooterModal(null)}
            className="fixed inset-0 z-50 bg-black/60 dark:bg-[#080E15]/80 backdrop-blur-[3px] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#101923] text-[#F3F2ED] border border-[#1E2E3B] rounded-lg p-5 max-w-md w-full shadow-editorial"
            >
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#1E2E3B]">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.14em] text-[#E99A38] uppercase">
                    GEOPOLITIC.IN
                  </p>
                  <h3 className="font-serif text-xl font-bold text-[#F3F2ED] mt-0.5">
                    {footerModal === "about" && "About GEOPOLITIC.IN"}
                    {footerModal === "contact" && "Contact Us"}
                    {footerModal === "privacy" && "Privacy Policy"}
                    {footerModal === "terms" && "Terms and Conditions"}
                    {footerModal === "editorial" && "Editorial Policy"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFooterModal(null)}
                  aria-label="Close modal"
                  className="w-8 h-8 rounded-md flex items-center justify-center text-[#AAB6C0] hover:text-[#F3F2ED] hover:bg-[#12313A]"
                >
                  <X size={15} strokeWidth={1.75} />
                </button>
              </div>

              <div className="space-y-3 text-xs text-[#AAB6C0] leading-relaxed">
                {footerModal === "about" && (
                  <>
                    <p>
                      GEOPOLITIC.IN is an international geopolitical intelligence publication
                      providing structured coverage of global diplomacy, defence, conflicts,
                      macroeconomics, and India&apos;s strategic affairs.
                    </p>
                    <p>
                      Our news desk updates every 5 minutes, combining multi-source factual
                      synthesis with dedicated Country Intelligence hubs and exam study briefs.
                    </p>
                  </>
                )}
                {footerModal === "contact" && (
                  <p>
                    For editorial inquiries, corrections, licensing, or partnerships, contact our
                    desk at{" "}
                    <a
                      href="mailto:geopolitics.csv.business@gmail.com"
                      className="text-[#E99A38] underline"
                    >
                      geopolitics.csv.business@gmail.com
                    </a>
                    .
                  </p>
                )}
                {footerModal === "privacy" && (
                  <p>
                    GEOPOLITIC.IN collects only the email address you voluntarily provide for
                    optional sign-in. Saved bookmarks and quiz progress remain stored locally in
                    your browser.
                  </p>
                )}
                {footerModal === "terms" && (
                  <p>
                    Content on GEOPOLITIC.IN is provided for informational, analytical, and
                    educational purposes. Original editorial synthesis and platform presentation
                    belong to GEOPOLITIC.IN, while underlying referenced publications retain
                    rights to their original reporting.
                  </p>
                )}
                {footerModal === "editorial" && (
                  <>
                    <p>
                      GEOPOLITIC.IN distinguishes strictly between verified factual reporting and
                      AI-assisted geopolitical analysis. We never copy copyrighted full articles,
                      never fabricate quotes or statistics, and never claim direct on-the-ground
                      reporting for third-party wire information.
                    </p>
                    <p>
                      Every article transparently lists its underlying source references in the
                      Sources &amp; References section.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* COUNTRY ACTION POPUP FOR CLICKABLE COUNTRIES INSIDE ARTICLE */}
        <CountryActionPopup
          profile={popupTarget?.profile || null}
          anchorRect={popupTarget?.anchorRect || null}
          articleCount={
            popupTarget?.profile ? countryCounts[popupTarget.profile.name] || 0 : 0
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
