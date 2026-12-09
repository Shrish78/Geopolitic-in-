"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Radar,
  ShieldAlert,
  FileText,
  Scale,
  History,
  Bookmark,
  Sparkles,
  Brain,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Plus,
  Check,
  Clock,
  Sun,
  Moon
} from "lucide-react";
import { generateArticleSlug, estimateReadingMinutes } from "../lib/articles";
import {
  INTEL_CATEGORIES,
  getArticleCountries,
  mapArticleToIntelCategories
} from "../lib/countries";
import {
  computeLiveRiskMonitor,
  buildDailyIntelligenceBriefing,
  buildCountryComparison,
  HISTORICAL_GEOPOLITICAL_TIMELINE,
  DAILY_GEOPOLITICAL_QUIZ
} from "../lib/intelligenceTools";

const TABS = [
  { id: "briefing", label: "Daily Briefing", icon: FileText },
  { id: "risk", label: "Risk Monitor", icon: Radar },
  { id: "conflicts", label: "Conflict Tracker", icon: ShieldAlert },
  { id: "compare", label: "Compare Countries", icon: Scale },
  { id: "timeline", label: "Timeline", icon: History },
  { id: "my-feed", label: "My Feed & Bookmarks", icon: Bookmark },
  { id: "quiz", label: "Daily Quiz", icon: Brain }
];

const POPULAR_FOLLOW_COUNTRIES = [
  "India",
  "United States",
  "China",
  "Russia",
  "Ukraine",
  "Israel",
  "Iran",
  "Nepal",
  "Pakistan",
  "Japan",
  "United Kingdom",
  "France",
  "Germany",
  "Saudi Arabia",
  "Taiwan",
  "Australia"
];

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return (
    d.toLocaleString("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }) + " IST"
  );
}

export default function IntelligenceSuiteClient({
  articles = [],
  countryOptions = [],
  initialTab = "briefing",
  initialCompareA = "india",
  initialCompareB = "china"
}) {
  const validInitialTab = TABS.some((t) => t.id === initialTab) ? initialTab : "briefing";
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState(validInitialTab);

  // Compare countries state
  const [compareA, setCompareA] = useState(initialCompareA || "india");
  const [compareB, setCompareB] = useState(initialCompareB || "china");

  // Timeline mode
  const [timelineMode, setTimelineMode] = useState("combined");

  // Personalized Feed & Bookmarks state
  const [followedCountries, setFollowedCountries] = useState(["India", "United States", "China"]);
  const [followedTopics, setFollowedTopics] = useState(["Defence", "Diplomacy", "Economy"]);
  const [savedIds, setSavedIds] = useState([]);

  // Daily Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [bestScore, setBestScore] = useState(0);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("geopolitic_theme_v2");
      if (savedTheme === "dark") setDarkMode(true);
      else if (savedTheme === "light") setDarkMode(false);
      const fc = JSON.parse(localStorage.getItem("geopolitic_followed_countries") || "null");
      if (Array.isArray(fc) && fc.length > 0) setFollowedCountries(fc);
      const ft = JSON.parse(localStorage.getItem("geopolitic_followed_topics") || "null");
      if (Array.isArray(ft) && ft.length > 0) setFollowedTopics(ft);
      const saved = JSON.parse(localStorage.getItem("geopolitic_saved") || "[]");
      if (Array.isArray(saved)) setSavedIds(saved);
      const best = parseInt(localStorage.getItem("geopolitic_quiz_best") || "0", 10);
      if (Number.isFinite(best)) setBestScore(best);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("geopolitic_theme_v2", next ? "dark" : "light");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleFollowCountry = (countryName) => {
    setFollowedCountries((prev) => {
      const next = prev.includes(countryName)
        ? prev.filter((c) => c !== countryName)
        : [...prev, countryName];
      try {
        localStorage.setItem("geopolitic_followed_countries", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleFollowTopic = (topic) => {
    setFollowedTopics((prev) => {
      const next = prev.includes(topic)
        ? prev.filter((t) => t !== topic)
        : [...prev, topic];
      try {
        localStorage.setItem("geopolitic_followed_topics", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const riskMonitor = useMemo(() => computeLiveRiskMonitor(articles), [articles]);
  const dailyBriefing = useMemo(() => buildDailyIntelligenceBriefing(articles), [articles]);
  const comparison = useMemo(
    () => buildCountryComparison(compareA, compareB, articles),
    [compareA, compareB, articles]
  );

  const conflictArticles = useMemo(() => {
    const pattern =
      /\b(war|conflict|strike|missile|drone|border|clash|ceasefire|sanction|troop|military|naval|nuclear|attack|combat|security|defence|defense)\b/i;
    return articles.filter((a) => {
      const cats = mapArticleToIntelCategories(a);
      return (
        pattern.test(`${a.title || ""} ${a.summary || ""}`) ||
        cats.includes("Defence") ||
        cats.includes("Security")
      );
    });
  }, [articles]);

  const personalizedFeed = useMemo(() => {
    return articles.filter((a) => {
      const cs = getArticleCountries(a);
      const cats = mapArticleToIntelCategories(a);
      const countryMatch =
        followedCountries.length > 0 && cs.some((c) => followedCountries.includes(c));
      const topicMatch =
        followedTopics.length > 0 && cats.some((cat) => followedTopics.includes(cat));
      return countryMatch || topicMatch;
    });
  }, [articles, followedCountries, followedTopics]);

  const savedArticles = useMemo(
    () => articles.filter((a) => savedIds.includes(a.id)),
    [articles, savedIds]
  );

  const currentQuestion = DAILY_GEOPOLITICAL_QUIZ[quizIndex];

  const handleAnswerQuiz = (optionIdx) => {
    if (selectedOption !== null) return;
    setSelectedOption(optionIdx);
    if (optionIdx === currentQuestion.correctIndex) {
      const nextScore = quizScore + 1;
      setQuizScore(nextScore);
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        try {
          localStorage.setItem("geopolitic_quiz_best", String(nextScore));
        } catch {
          // ignore
        }
      }
    }
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 < DAILY_GEOPOLITICAL_QUIZ.length) {
      setQuizIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
    }
  };

  const resetQuiz = () => {
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
  };

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen bg-[#F4F2EC] dark:bg-[#0B1524] text-[#0B1524] dark:text-[#F1F0EB] transition-colors">
        <div className="max-w-7xl mx-auto bg-[#FFFFFF] dark:bg-[#0B1524] border-x border-[#D5DDE6] dark:border-[#293B50] min-h-screen shadow-sm">
          {/* Top Command Header */}
          <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 dark:bg-[#0B1524]/95 backdrop-blur-md border-b border-[#D5DDE6] dark:border-[#293B50]">
            <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Link
                  href="/"
                  aria-label="Back to GEOPOLITIC.IN Portal"
                  className="w-9 h-9 rounded-md bg-[#EBF0F5] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] flex items-center justify-center text-[#0B1524] dark:text-[#F1F0EB] transition-colors shrink-0"
                >
                  <ArrowLeft size={16} />
                </Link>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link
                      href="/"
                      className="text-lg sm:text-xl font-black tracking-tight text-[#0B1524] dark:text-[#F1F0EB]"
                    >
                      GEOPOLITIC<span className="text-[#9E762A] dark:text-[#E6BD72]">.IN</span>
                    </Link>
                    <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded bg-[#EBF0F5] dark:bg-[#132238] text-[#3B6282] dark:text-[#779AB8] border border-[#D5DDE6] dark:border-[#293B50]">
                      Intelligence Suite
                    </span>
                  </div>
                  <p className="font-mono text-[10px] tracking-[0.14em] text-[#475A72] dark:text-[#779AB8] uppercase truncate">
                    BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/exam-essentials"
                  className="px-3 py-1.5 rounded-md bg-[#EBF0F5] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] font-mono text-[11px] font-semibold text-[#0B1524] dark:text-[#F1F0EB] transition-colors"
                >
                  Exam Essentials
                </Link>
                <Link
                  href="/pricing"
                  className="px-3 py-1.5 rounded-md bg-[#9E762A] dark:bg-[#E6BD72] hover:bg-[#8A6522] dark:hover:bg-[#F1D293] font-mono text-[11px] font-bold text-[#FFFFFF] dark:text-[#0B1524] transition-colors"
                >
                  Pro / Elite
                </Link>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="w-8 h-8 rounded-md flex items-center justify-center bg-[#EBF0F5] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#E6BD72] hover:border-[#9E762A] dark:hover:border-[#E6BD72] transition-colors"
                >
                  {darkMode ? <Sun size={15} /> : <Moon size={15} />}
                </button>
              </div>
            </div>

            {/* Interactive Module Navigation Tabs */}
            <div className="px-4 sm:px-6 pb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 px-3.5 py-2 rounded-md font-mono text-xs flex items-center gap-2 border transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] border-[#9E762A] dark:border-[#E6BD72] font-semibold"
                        : "bg-[#EBF0F5] dark:bg-[#132238] text-[#0B1524] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72]/60"
                    }`}
                  >
                    <Icon size={14} strokeWidth={1.8} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </header>

          {/* Main Suite Body */}
          <main className="px-4 sm:px-6 py-7 space-y-6">
            {/* TAB 1: DAILY INTELLIGENCE BRIEFING */}
            {activeTab === "briefing" && (
              <section className="space-y-6">
                <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-6">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-bold">
                        EXECUTIVE MULTI-THEATER SYNTHESIS
                      </p>
                      <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mt-1">
                        Daily Intelligence Briefing
                      </h1>
                      <p className="text-sm text-[#475A72] dark:text-[#B2BDCA] mt-1.5 max-w-2xl">
                        Compiled directly from {dailyBriefing.totalWireDispatches} live verified
                        dispatches across {dailyBriefing.sourceCount} international sources.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums">
                      <div className="px-3.5 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50]">
                        <span className="block text-[10px] text-[#475A72] dark:text-[#779AB8] uppercase">
                          Wire Volume
                        </span>
                        <strong className="text-lg text-[#0B1524] dark:text-[#F1F0EB]">
                          {dailyBriefing.totalWireDispatches}
                        </strong>
                      </div>
                      <div className="px-3.5 py-2 rounded-md bg-[#FFFFFF] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50]">
                        <span className="block text-[10px] text-[#9E762A] dark:text-[#E6BD72] uppercase">
                          Security Signals
                        </span>
                        <strong className="text-lg text-[#9E762A] dark:text-[#E6BD72]">
                          {dailyBriefing.conflictSignalCount}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {dailyBriefing.sections.map((sec) => (
                    <div
                      key={sec.id}
                      className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#FFFFFF] dark:bg-[#192B40] p-5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#D5DDE6] dark:border-[#293B50]">
                          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0B1524] dark:text-[#F1F0EB] flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#9E762A] dark:bg-[#E6BD72]" />
                            {sec.title}
                          </h2>
                          <span className="font-mono text-[11px] text-[#475A72] dark:text-[#779AB8] tabular-nums">
                            {sec.count} dispatches
                          </span>
                        </div>

                        {sec.topDispatches.length === 0 ? (
                          <p className="text-xs text-[#475A72] dark:text-[#B2BDCA]">
                            Monitoring live sources for new regional developments.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {sec.topDispatches.map((item) => (
                              <li
                                key={item.id}
                                className="pb-3 border-b border-[#D5DDE6]/60 dark:border-[#293B50]/70 last:border-b-0 last:pb-0"
                              >
                                <div className="font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mb-1 tabular-nums">
                                  <span className="text-[#9E762A] dark:text-[#E6BD72] uppercase font-semibold">
                                    GEOPOLITIC.IN
                                  </span>{" "}
                                  · {formatTime(item.published_at || item.created_at)} ·{" "}
                                  {estimateReadingMinutes([item.title, item.summary])}m read
                                </div>
                                <Link
                                  href={`/news/${generateArticleSlug(item)}`}
                                  className="text-sm font-semibold text-[#0B1524] dark:text-[#F1F0EB] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors leading-snug block"
                                >
                                  {item.title}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* TAB 2: LIVE GEOPOLITICAL RISK MONITOR */}
            {activeTab === "risk" && (
              <section className="space-y-5">
                <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-bold">
                      LIVE WIRE SIGNAL RADAR
                    </p>
                    <h1 className="font-serif text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mt-1">
                      Geopolitical Risk Monitor
                    </h1>
                    <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] mt-1.5 max-w-3xl leading-relaxed">
                      {riskMonitor.methodology}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs shrink-0 tabular-nums">
                    <div className="px-3.5 py-2 rounded-md bg-[#9E762A]/10 dark:bg-[#E6BD72]/15 border border-[#9E762A]/35 dark:border-[#E6BD72]/40">
                      <span className="block text-[10px] text-[#9E762A] dark:text-[#E6BD72] uppercase">
                        Elevated Wire
                      </span>
                      <strong className="text-xl text-[#9E762A] dark:text-[#E6BD72]">
                        {riskMonitor.elevatedCount}
                      </strong>
                    </div>
                    <div className="px-3.5 py-2 rounded-md bg-[#3B6282]/10 dark:bg-[#779AB8]/15 border border-[#3B6282]/30 dark:border-[#779AB8]/40">
                      <span className="block text-[10px] text-[#3B6282] dark:text-[#779AB8] uppercase">
                        Active Watch
                      </span>
                      <strong className="text-xl text-[#3B6282] dark:text-[#779AB8]">
                        {riskMonitor.activeCount}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {riskMonitor.countries.map((item) => {
                    const badgeStyle =
                      item.signalTier === "ELEVATED"
                        ? "bg-[#9E762A]/12 dark:bg-[#E6BD72]/15 text-[#9E762A] dark:text-[#E6BD72] border-[#9E762A]/40 dark:border-[#E6BD72]/45"
                        : item.signalTier === "ACTIVE"
                          ? "bg-[#3B6282]/12 dark:bg-[#779AB8]/15 text-[#3B6282] dark:text-[#779AB8] border-[#3B6282]/35 dark:border-[#779AB8]/40"
                          : "bg-[#EBF0F5] dark:bg-[#132238] text-[#475A72] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50]";

                    return (
                      <div
                        key={item.slug}
                        className="editorial-card rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#FFFFFF] dark:bg-[#192B40] hover:border-[#9E762A] dark:hover:border-[#E6BD72]/55 p-4 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <Link
                              href={`/country/${item.slug}`}
                              className="flex items-center gap-2 min-w-0 group"
                            >
                              <span className="text-2xl leading-none">{item.flag}</span>
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold text-[#0B1524] dark:text-[#F1F0EB] group-hover:text-[#9E762A] dark:group-hover:text-[#E6BD72] transition-colors truncate">
                                  {item.name}
                                </h3>
                                <p className="font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] truncate">
                                  {item.region}
                                </p>
                              </div>
                            </Link>
                            <span
                              className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${badgeStyle}`}
                            >
                              {item.signalTier}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 font-mono text-[10px] tabular-nums mb-3">
                            <div className="p-2 rounded bg-[#EBF0F5]/70 dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50]">
                              <span className="block text-[#475A72] dark:text-[#779AB8]">Total</span>
                              <strong className="text-sm text-[#0B1524] dark:text-[#F1F0EB]">
                                {item.totalDispatches}
                              </strong>
                            </div>
                            <div className="p-2 rounded bg-[#EBF0F5]/70 dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50]">
                              <span className="block text-[#475A72] dark:text-[#779AB8]">
                                Security
                              </span>
                              <strong className="text-sm text-[#9E762A] dark:text-[#E6BD72]">
                                {item.securityDispatches}
                              </strong>
                            </div>
                            <div className="p-2 rounded bg-[#EBF0F5]/70 dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50]">
                              <span className="block text-[#475A72] dark:text-[#779AB8]">Share</span>
                              <strong className="text-sm text-[#0B1524] dark:text-[#F1F0EB]">
                                {item.securityRatio}%
                              </strong>
                            </div>
                          </div>

                          {item.latestHeadline && (
                            <Link
                              href={`/news/${generateArticleSlug(item.latestHeadline)}`}
                              className="text-xs text-[#24364B] dark:text-[#B2BDCA] hover:text-[#9E762A] dark:hover:text-[#F1F0EB] line-clamp-2 leading-relaxed block"
                            >
                              {item.latestHeadline.title}
                            </Link>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#D5DDE6]/70 dark:border-[#293B50] flex items-center justify-between font-mono text-[10px]">
                          <Link
                            href={`/country/${item.slug}`}
                            className="text-[#9E762A] dark:text-[#E6BD72] hover:underline font-semibold"
                          >
                            Open Intelligence Hub →
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setCompareA(item.slug);
                              setActiveTab("compare");
                            }}
                            className="text-[#475A72] dark:text-[#779AB8] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
                          >
                            Compare
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* TAB 3: GLOBAL CONFLICT TRACKER */}
            {activeTab === "conflicts" && (
              <section className="space-y-5">
                <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-bold">
                      LIVE DEFENCE, SECURITY &amp; FLASHPOINTS
                    </p>
                    <h1 className="font-serif text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mt-1">
                      Global Conflict Tracker
                    </h1>
                    <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] mt-1">
                      Real-time verified defence, border, maritime, and security dispatches across
                      all active theaters.
                    </p>
                  </div>
                  <span className="font-mono text-xs px-3 py-1.5 rounded-md bg-[#FFFFFF] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#E6BD72] tabular-nums">
                    {conflictArticles.length} active security dispatches
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {conflictArticles.slice(0, 20).map((item) => {
                    const countries = getArticleCountries(item);
                    return (
                      <article
                        key={item.id}
                        className="editorial-card rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#FFFFFF] dark:bg-[#192B40] hover:border-[#9E762A] dark:hover:border-[#E6BD72]/55 p-5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mb-2">
                            <span className="text-[#9E762A] dark:text-[#E6BD72] font-semibold uppercase">
                              DEFENCE &amp; SECURITY WIRE
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock size={11} />
                              {formatTime(item.published_at || item.created_at)}
                            </span>
                          </div>
                          <h3 className="font-serif text-lg font-bold text-[#0B1524] dark:text-[#F1F0EB] leading-snug mb-2">
                            <Link
                              href={`/news/${generateArticleSlug(item)}`}
                              className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                            >
                              {item.title}
                            </Link>
                          </h3>
                          {item.summary && (
                            <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] leading-relaxed line-clamp-3">
                              {item.summary}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-[#D5DDE6]/70 dark:border-[#293B50] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {countries.slice(0, 3).map((c) => (
                              <Link
                                key={c}
                                href={`/country/${c.toLowerCase().replace(/\s+/g, "-")}`}
                                className="px-2 py-0.5 rounded bg-[#EBF0F5] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] font-mono text-[10px] text-[#24364B] dark:text-[#B2BDCA]"
                              >
                                {c}
                              </Link>
                            ))}
                          </div>
                          <Link
                            href={`/news/${generateArticleSlug(item)}`}
                            className="font-mono text-[11px] font-semibold text-[#9E762A] dark:text-[#E6BD72] hover:underline"
                          >
                            Read Full Report →
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* TAB 4: COMPARE COUNTRIES */}
            {activeTab === "compare" && (
              <section className="space-y-6">
                <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-6">
                  <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-bold">
                    STRATEGIC COMPARISON MATRIX
                  </p>
                  <h1 className="font-serif text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mt-1">
                    Compare Any Two Countries
                  </h1>
                  <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] mt-1">
                    Side-by-side comparison of geopolitical profiles, multilateral blocs, live
                    dispatch density, and shared bilateral coverage.
                  </p>

                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-[#9E762A] dark:text-[#E6BD72] mb-1.5">
                        Country A
                      </label>
                      <select
                        value={compareA}
                        onChange={(e) => setCompareA(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-md bg-[#FFFFFF] dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] text-sm text-[#0B1524] dark:text-[#F1F0EB] focus:outline-none focus:border-[#9E762A] dark:focus:border-[#E6BD72]"
                      >
                        {countryOptions.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.flag} {c.name} ({c.region})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-[#3B6282] dark:text-[#779AB8] mb-1.5">
                        Country B
                      </label>
                      <select
                        value={compareB}
                        onChange={(e) => setCompareB(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-md bg-[#FFFFFF] dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] text-sm text-[#0B1524] dark:text-[#F1F0EB] focus:outline-none focus:border-[#3B6282] dark:focus:border-[#779AB8]"
                      >
                        {countryOptions.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.flag} {c.name} ({c.region})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Side-by-Side Profile Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {[
                    { side: comparison.a, barTone: "bg-[#9E762A] dark:bg-[#E6BD72]" },
                    { side: comparison.b, barTone: "bg-[#3B6282] dark:bg-[#779AB8]" }
                  ].map(({ side, barTone }) => (
                    <div
                      key={side.profile.slug}
                      className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#FFFFFF] dark:bg-[#192B40] p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="text-4xl leading-none">{side.profile.flag}</span>
                          <div>
                            <h2 className="font-serif text-2xl font-bold text-[#0B1524] dark:text-[#F1F0EB]">
                              {side.profile.name}
                            </h2>
                            <p className="font-mono text-[11px] text-[#475A72] dark:text-[#779AB8]">
                              {side.profile.officialName}
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/country/${side.profile.slug}`}
                          className="font-mono text-[11px] font-semibold text-[#9E762A] dark:text-[#E6BD72] hover:underline shrink-0"
                        >
                          Full Hub →
                        </Link>
                      </div>

                      <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                        <div className="p-2.5 rounded-md bg-[#EBF0F5]/70 dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50]">
                          <span className="block text-[10px] text-[#475A72] dark:text-[#779AB8]">
                            Capital
                          </span>
                          <strong className="text-[#0B1524] dark:text-[#F1F0EB]">
                            {side.profile.capital}
                          </strong>
                        </div>
                        <div className="p-2.5 rounded-md bg-[#EBF0F5]/70 dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50]">
                          <span className="block text-[10px] text-[#475A72] dark:text-[#779AB8]">
                            Live Wire
                          </span>
                          <strong className="text-[#0B1524] dark:text-[#F1F0EB]">
                            {side.totalDispatches}
                          </strong>
                        </div>
                        <div className="p-2.5 rounded-md bg-[#EBF0F5]/70 dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50]">
                          <span className="block text-[10px] text-[#475A72] dark:text-[#779AB8]">
                            Security
                          </span>
                          <strong className="text-[#9E762A] dark:text-[#E6BD72]">
                            {side.securityDispatches}
                          </strong>
                        </div>
                      </div>

                      <p className="text-xs text-[#24364B] dark:text-[#D5DEE8] leading-relaxed">
                        {side.profile.overview}
                      </p>

                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#475A72] dark:text-[#779AB8] mb-2">
                          Live Category Activity
                        </p>
                        <div className="space-y-1.5 font-mono text-[11px]">
                          {INTEL_CATEGORIES.map((cat) => {
                            const val = side.categoryCounts[cat] || 0;
                            const pct = Math.min(100, val * 14);
                            return (
                              <div key={cat} className="flex items-center gap-2">
                                <span className="w-24 text-[#475A72] dark:text-[#B2BDCA]">
                                  {cat}
                                </span>
                                <div className="flex-1 h-1.5 rounded-full bg-[#D5DDE6] dark:bg-[#0B1524] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${barTone}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="w-6 text-right text-[#0B1524] dark:text-[#F1F0EB] tabular-nums">
                                  {val}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {side.profile.blocs?.length > 0 && (
                        <div className="pt-3 border-t border-[#D5DDE6] dark:border-[#293B50] font-mono text-[11px] text-[#475A72] dark:text-[#779AB8]">
                          <span className="uppercase mr-1.5">Blocs:</span>
                          <span className="text-[#0B1524] dark:text-[#F1F0EB]">
                            {side.profile.blocs.join(" · ")}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Shared Blocs & Bilateral Wire Dispatches */}
                <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0B1524] dark:text-[#F1F0EB]">
                      Shared Bilateral Dispatches ({comparison.a.profile.name} ×{" "}
                      {comparison.b.profile.name})
                    </h3>
                    {comparison.sharedBlocs.length > 0 && (
                      <span className="font-mono text-[11px] text-[#9E762A] dark:text-[#E6BD72]">
                        Shared Blocs: {comparison.sharedBlocs.join(" · ")}
                      </span>
                    )}
                  </div>

                  {comparison.sharedDispatches.length === 0 ? (
                    <p className="text-xs text-[#475A72] dark:text-[#B2BDCA]">
                      No single article in the current live window mentions both{" "}
                      {comparison.a.profile.name} and {comparison.b.profile.name} together.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {comparison.sharedDispatches.map((item) => (
                        <Link
                          key={item.id}
                          href={`/news/${generateArticleSlug(item)}`}
                          className="p-3.5 rounded-md bg-[#FFFFFF] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] transition-colors"
                        >
                          <p className="font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mb-1">
                            {formatTime(item.published_at || item.created_at)}
                          </p>
                          <p className="text-sm font-semibold text-[#0B1524] dark:text-[#F1F0EB] leading-snug">
                            {item.title}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 5: GEOPOLITICAL TIMELINE */}
            {activeTab === "timeline" && (
              <section className="space-y-5">
                <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-bold">
                      HISTORICAL MILESTONES &amp; LIVE WIRE CHRONOLOGY
                    </p>
                    <h1 className="font-serif text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mt-1">
                      Geopolitical Timeline
                    </h1>
                  </div>

                  <div className="inline-flex p-1 rounded-md bg-[#D5DDE6]/70 dark:bg-[#0B1524] border border-[#D5DDE6] dark:border-[#293B50] font-mono text-xs">
                    {[
                      { id: "combined", label: "Combined" },
                      { id: "live", label: "Live Wire" },
                      { id: "history", label: "Landmark History" }
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setTimelineMode(m.id)}
                        className={`px-3 py-1.5 rounded transition-colors ${
                          timelineMode === m.id
                            ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] font-semibold shadow-sm"
                            : "text-[#475A72] dark:text-[#B2BDCA] hover:text-[#0B1524] dark:hover:text-[#F1F0EB]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative pl-6 border-l border-[#D5DDE6] dark:border-[#293B50] space-y-4">
                  {(timelineMode === "combined" || timelineMode === "live") &&
                    articles.slice(0, 8).map((item) => (
                      <div
                        key={`live-${item.id}`}
                        className="relative rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#FFFFFF] dark:bg-[#192B40] p-4"
                      >
                        <span className="absolute -left-[31px] top-5 w-3 h-3 rounded-full bg-[#9E762A] dark:bg-[#E6BD72] ring-4 ring-[#FFFFFF] dark:ring-[#0B1524]" />
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mb-1">
                          <span className="text-[#9E762A] dark:text-[#E6BD72] font-bold uppercase">
                            LIVE WIRE
                          </span>
                          <span>·</span>
                          <span>{formatTime(item.published_at || item.created_at)}</span>
                        </div>
                        <Link
                          href={`/news/${generateArticleSlug(item)}`}
                          className="font-serif text-lg font-bold text-[#0B1524] dark:text-[#F1F0EB] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors block"
                        >
                          {item.title}
                        </Link>
                        {item.summary && (
                          <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] mt-1 line-clamp-2">
                            {item.summary}
                          </p>
                        )}
                      </div>
                    ))}

                  {(timelineMode === "combined" || timelineMode === "history") &&
                    HISTORICAL_GEOPOLITICAL_TIMELINE.map((ev) => (
                      <div
                        key={ev.id}
                        className="relative rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/60 dark:bg-[#132238] p-4"
                      >
                        <span className="absolute -left-[31px] top-5 w-3 h-3 rounded-full bg-[#3B6282] dark:bg-[#779AB8] ring-4 ring-[#FFFFFF] dark:ring-[#0B1524]" />
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mb-1">
                          <span className="text-[#0B1524] dark:text-[#E6BD72] font-bold">
                            {ev.year}
                          </span>
                          <span>·</span>
                          <span className="uppercase">{ev.era}</span>
                          <span>·</span>
                          <span>{ev.region}</span>
                        </div>
                        <h3 className="font-serif text-lg font-bold text-[#0B1524] dark:text-[#F1F0EB]">
                          {ev.title}
                        </h3>
                        <p className="text-xs text-[#24364B] dark:text-[#D5DEE8] mt-1 leading-relaxed">
                          {ev.summary}
                        </p>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* TAB 6: PERSONALIZED FEED & BOOKMARKS */}
            {activeTab === "my-feed" && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-4 space-y-5">
                  <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-5 space-y-4">
                    <div>
                      <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0B1524] dark:text-[#F1F0EB]">
                        Follow Countries
                      </h2>
                      <p className="text-[11px] text-[#475A72] dark:text-[#B2BDCA] mt-0.5">
                        Personalize your My Wire stream across the site.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {POPULAR_FOLLOW_COUNTRIES.map((country) => {
                        const active = followedCountries.includes(country);
                        return (
                          <button
                            key={country}
                            type="button"
                            onClick={() => toggleFollowCountry(country)}
                            className={`px-2.5 py-1.5 rounded-md font-mono text-[11px] flex items-center gap-1 border transition-colors ${
                              active
                                ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] border-[#9E762A] dark:border-[#E6BD72] font-semibold"
                                : "bg-[#FFFFFF] dark:bg-[#192B40] text-[#0B1524] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72]/60"
                            }`}
                          >
                            {active ? <Check size={11} /> : <Plus size={11} />}
                            <span>{country}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-5 space-y-4">
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0B1524] dark:text-[#F1F0EB]">
                      Follow Intelligence Desks
                    </h2>
                    <div className="flex flex-wrap gap-1.5">
                      {INTEL_CATEGORIES.map((topic) => {
                        const active = followedTopics.includes(topic);
                        return (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => toggleFollowTopic(topic)}
                            className={`px-2.5 py-1.5 rounded-md font-mono text-[11px] flex items-center gap-1 border transition-colors ${
                              active
                                ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] border-[#9E762A] dark:border-[#E6BD72] font-semibold"
                                : "bg-[#FFFFFF] dark:bg-[#192B40] text-[#0B1524] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72]/60"
                            }`}
                          >
                            {active ? <Check size={11} /> : <Plus size={11} />}
                            <span>{topic}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238] p-5 space-y-3">
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0B1524] dark:text-[#F1F0EB] flex items-center justify-between">
                      <span>Saved Reading List</span>
                      <span className="text-[#9E762A] dark:text-[#E6BD72] tabular-nums">
                        {savedArticles.length}
                      </span>
                    </h2>
                    {savedArticles.length === 0 ? (
                      <p className="text-xs text-[#475A72] dark:text-[#B2BDCA]">
                        Bookmark any dispatch across GEOPOLITIC.IN to save it here for offline
                        reading.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {savedArticles.map((art) => (
                          <li
                            key={art.id}
                            className="pb-2.5 border-b border-[#D5DDE6]/70 dark:border-[#293B50] last:border-b-0 last:pb-0"
                          >
                            <Link
                              href={`/news/${generateArticleSlug(art)}`}
                              className="text-xs font-semibold text-[#0B1524] dark:text-[#F1F0EB] hover:text-[#9E762A] dark:hover:text-[#E6BD72] leading-snug block"
                            >
                              {art.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-8 space-y-4">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#D5DDE6] dark:border-[#293B50]">
                    <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#0B1524] dark:text-[#F1F0EB] flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#9E762A] dark:bg-[#E6BD72]" />
                      My Personalized Intelligence Wire
                    </h2>
                    <span className="font-mono text-xs text-[#475A72] dark:text-[#779AB8] tabular-nums">
                      {personalizedFeed.length} matching dispatches
                    </span>
                  </div>

                  {personalizedFeed.slice(0, 16).map((item) => (
                    <article
                      key={item.id}
                      className="editorial-card rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#FFFFFF] dark:bg-[#192B40] p-4 hover:border-[#9E762A] dark:hover:border-[#E6BD72]/55"
                    >
                      <div className="font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mb-1.5 tabular-nums">
                        <span className="text-[#9E762A] dark:text-[#E6BD72] uppercase font-semibold">
                          MY WIRE
                        </span>{" "}
                        · {formatTime(item.published_at || item.created_at)} ·{" "}
                        {estimateReadingMinutes([item.title, item.summary])}m read
                      </div>
                      <Link
                        href={`/news/${generateArticleSlug(item)}`}
                        className="font-serif text-lg font-bold text-[#0B1524] dark:text-[#F1F0EB] hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors block"
                      >
                        {item.title}
                      </Link>
                      {item.summary && (
                        <p className="text-xs text-[#475A72] dark:text-[#B2BDCA] mt-1.5 line-clamp-2">
                          {item.summary}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* TAB 7: DAILY KNOWLEDGE QUIZ */}
            {activeTab === "quiz" && (
              <section className="max-w-3xl mx-auto space-y-5">
                <div className="rounded-lg border border-[#D5DDE6] dark:border-[#293B50] bg-[#FFFFFF] dark:bg-[#132238] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#D5DDE6] dark:border-[#293B50]">
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9E762A] dark:text-[#E6BD72] font-bold">
                        GEOPOLITIC.IN ANALYST CHALLENGE
                      </p>
                      <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB] mt-1">
                        Daily Geopolitics &amp; IR Quiz
                      </h1>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                      <span className="px-3 py-1.5 rounded-md bg-[#EBF0F5] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50]">
                        Score:{" "}
                        <strong className="text-emerald-600 dark:text-emerald-400">{quizScore}</strong>
                        /{DAILY_GEOPOLITICAL_QUIZ.length}
                      </span>
                      <span className="px-3 py-1.5 rounded-md bg-[#9E762A]/12 dark:bg-[#E6BD72]/15 border border-[#9E762A]/35 dark:border-[#E6BD72]/40 text-[#9E762A] dark:text-[#E6BD72]">
                        Best: {bestScore}
                      </span>
                    </div>
                  </div>

                  {quizFinished ? (
                    <div className="text-center py-8 space-y-4">
                      <Sparkles
                        size={36}
                        className="mx-auto text-[#9E762A] dark:text-[#E6BD72]"
                      />
                      <h2 className="font-serif text-3xl font-bold text-[#0B1524] dark:text-[#F1F0EB]">
                        Final Score: {quizScore} / {DAILY_GEOPOLITICAL_QUIZ.length}
                      </h2>
                      <p className="text-sm text-[#475A72] dark:text-[#B2BDCA] max-w-md mx-auto">
                        {quizScore >= 7
                          ? "Outstanding strategic command. You read global power shifts like a senior analyst."
                          : quizScore >= 5
                            ? "Strong geopolitical grasp. Review chokepoints and multilateral treaties to hit 8/8."
                            : "Good warm-up! Explore Exam Essentials and Country Intelligence to sharpen your brief."}
                      </p>
                      <button
                        type="button"
                        onClick={resetQuiz}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#9E762A] dark:bg-[#E6BD72] hover:bg-[#8A6522] dark:hover:bg-[#F1D293] text-[#FFFFFF] dark:text-[#0B1524] font-mono text-xs font-bold uppercase tracking-wider"
                      >
                        <RotateCcw size={14} />
                        <span>Retake Quiz</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between font-mono text-[11px] text-[#475A72] dark:text-[#779AB8]">
                        <span className="text-[#9E762A] dark:text-[#E6BD72] uppercase font-semibold">
                          {currentQuestion.topic}
                        </span>
                        <span>
                          Question {quizIndex + 1} of {DAILY_GEOPOLITICAL_QUIZ.length}
                        </span>
                      </div>

                      <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#0B1524] dark:text-[#F1F0EB] leading-snug">
                        {currentQuestion.question}
                      </h2>

                      <div className="space-y-2.5">
                        {currentQuestion.options.map((opt, idx) => {
                          const isPicked = selectedOption === idx;
                          const isCorrect = idx === currentQuestion.correctIndex;
                          let btnStyle =
                            "bg-[#EBF0F5]/70 dark:bg-[#192B40] border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#F1F0EB] hover:border-[#9E762A] dark:hover:border-[#E6BD72]";
                          if (selectedOption !== null) {
                            if (isCorrect) {
                              btnStyle =
                                "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/60 text-emerald-950 dark:text-emerald-200 font-semibold";
                            } else if (isPicked && !isCorrect) {
                              btnStyle =
                                "bg-rose-50 dark:bg-rose-950/40 border-rose-400/60 text-rose-900 dark:text-rose-200";
                            } else {
                              btnStyle =
                                "bg-[#EBF0F5]/40 dark:bg-[#132238]/60 border-[#D5DDE6]/70 dark:border-[#293B50]/60 text-[#475A72] dark:text-[#779AB8]";
                            }
                          }

                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={selectedOption !== null}
                              onClick={() => handleAnswerQuiz(idx)}
                              className={`w-full text-left px-4 py-3 rounded-md border text-sm flex items-center justify-between gap-3 transition-all ${btnStyle}`}
                            >
                              <span>
                                <span className="font-mono text-xs opacity-70 mr-2.5">
                                  {String.fromCharCode(65 + idx)}.
                                </span>
                                {opt}
                              </span>
                              {selectedOption !== null && isCorrect && (
                                <CheckCircle2
                                  size={16}
                                  className="text-emerald-600 dark:text-emerald-400 shrink-0"
                                />
                              )}
                              {selectedOption !== null && isPicked && !isCorrect && (
                                <XCircle
                                  size={16}
                                  className="text-rose-600 dark:text-rose-400 shrink-0"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {selectedOption !== null && (
                        <div className="p-4 rounded-md bg-[#EBF0F5]/80 dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] space-y-3">
                          <p className="text-xs text-[#24364B] dark:text-[#D5DEE8] leading-relaxed">
                            <strong className="text-[#9E762A] dark:text-[#E6BD72]">
                              Analyst Note:
                            </strong>{" "}
                            {currentQuestion.explanation}
                          </p>
                          <button
                            type="button"
                            onClick={handleNextQuestion}
                            className="px-4 py-2 rounded-md bg-[#9E762A] dark:bg-[#E6BD72] hover:bg-[#8A6522] dark:hover:bg-[#F1D293] text-[#FFFFFF] dark:text-[#0B1524] font-mono text-xs font-bold uppercase tracking-wider"
                          >
                            {quizIndex + 1 < DAILY_GEOPOLITICAL_QUIZ.length
                              ? "Next Question →"
                              : "View Results →"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
