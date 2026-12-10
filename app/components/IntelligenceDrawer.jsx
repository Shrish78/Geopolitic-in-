"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Globe,
  Activity,
  Flag,
  Crosshair,
  Shield,
  TrendingUp,
  Landmark,
  Layers,
  LayoutGrid,
  Compass,
  Map,
  Bookmark,
  GraduationCap,
  Zap,
  Info,
  Mail,
  FileText,
  Scale,
  BookOpen,
  Award,
  ChevronRight,
  Search,
  User,
  X,
  Radar,
  Brain,
  History
} from "lucide-react";
import { getCountrySlug, getCountryProfile } from "../lib/countries";
import GeopoliticBrand from "./GeopoliticBrand";

const REGIONAL_THEATERS = [
  { id: "United States", label: "United States", kind: "country" },
  { id: "China", label: "China", kind: "country" },
  { id: "Russia", label: "Russia", kind: "country" },
  { id: "India", label: "India", kind: "country" },
  { id: "Europe", label: "Europe", kind: "region" },
  { id: "Middle East", label: "Middle East", kind: "region" },
  { id: "Indo-Pacific", label: "Indo-Pacific", kind: "region" },
  { id: "Africa", label: "Africa", kind: "region" }
];

const ICON_PROPS = {
  size: 16,
  strokeWidth: 1.75,
  "aria-hidden": true
};

export default function IntelligenceDrawer({
  isOpen,
  onClose,
  activeNavId,
  selectedCountry,
  selectedRegion,
  orderedCountries,
  countryCounts,
  totalArticles,
  savedCount,
  lastUpdatedLabel,
  isPro,
  user,
  onNavigate,
  onSelectCountry,
  onSelectRegion,
  onOpenModal,
  onAuthAction,
  onOpenSearch
}) {
  const [countryPanelOpen, setCountryPanelOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");

  // Close on Escape and lock background scroll while open
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return orderedCountries;
    return orderedCountries.filter((c) => c.toLowerCase().includes(q));
  }, [orderedCountries, countrySearch]);

  const editorialPillars = [
    { id: "latest-intelligence", label: "All World", Icon: Globe },
    { id: "defence-security", label: "Defence", Icon: Shield },
    { id: "conflict-tracker", label: "Conflict Tracker", Icon: Crosshair },
    { id: "diplomacy-politics", label: "Diplomacy", Icon: Landmark },
    { id: "world-economy", label: "Strategic Markets", Icon: TrendingUp },
    { id: "geopolitical-analysis", label: "Analysis", Icon: Layers }
  ];

  const additionalFeatures = [
    {
      id: "country-intelligence",
      label: "Country Profiles",
      Icon: Flag,
      expandable: "country",
      badge: selectedCountry !== "ALL" ? selectedCountry : `${orderedCountries.length}`
    },
    { id: "interactive-world-map", label: "Global Intelligence Map", Icon: Map },
    {
      id: "risk-monitor",
      label: "Risk Monitor",
      Icon: Radar,
      href: "/intelligence?tab=risk"
    },
    {
      id: "daily-briefing",
      label: "Current Affairs & Daily Briefing",
      Icon: FileText,
      href: "/intelligence?tab=briefing"
    },
    {
      id: "daily-quiz",
      label: "Daily Knowledge Quizzes",
      Icon: Brain,
      href: "/intelligence?tab=quiz"
    },
    {
      id: "exam-essentials",
      label: "Govt Exam Essentials",
      Icon: GraduationCap,
      href: "/exam-essentials"
    },
    {
      id: "compare-countries",
      label: "Compare Countries",
      Icon: Scale,
      href: "/intelligence?tab=compare"
    },
    {
      id: "geopolitical-timeline",
      label: "Geopolitical Timeline",
      Icon: History,
      href: "/intelligence?tab=timeline"
    },
    {
      id: "my-wire",
      label: "My Personalized Feed",
      Icon: Activity,
      href: "/intelligence?tab=my-feed"
    },
    {
      id: "all-countries",
      label: "All Nations Directory",
      Icon: LayoutGrid,
      meta: `${orderedCountries.length}`
    },
    {
      id: "saved-articles",
      label: "Saved Articles",
      Icon: Bookmark,
      meta: `${savedCount}`
    }
  ];

  const institutionalItems = [
    { id: "about", label: "About GEOPOLITIC.IN", Icon: Info },
    { id: "editorial", label: "Editorial Standards & Corrections", Icon: BookOpen },
    { id: "contact", label: "Contact & Bureaus", Icon: Mail },
    { id: "privacy", label: "Privacy Policy", Icon: FileText },
    { id: "terms", label: "Terms & Conditions", Icon: Scale },
    {
      id: "pro",
      label: isPro ? "Intelligence Membership (Active)" : "Free / Pro / Elite Plans",
      Icon: Award
    }
  ];

  const getRowClasses = (isActive) =>
    `group relative w-full min-h-[44px] px-3 py-2.5 flex items-center justify-between gap-2.5 text-left border-b border-[#E5E7EB] dark:border-[#12313A] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C81E1E] dark:focus-visible:ring-[#E99A38] ${
      isActive
        ? "bg-[#F8F8F7] dark:bg-[#12313A] text-[#C81E1E] dark:text-[#E99A38] font-semibold"
        : "text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#101923]"
    }`;

  return (
    <div
      id="geopolitic-nav-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="GEOPOLITIC.IN navigation menu"
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 transition-opacity duration-200 ${
        isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 dark:bg-[#080E15]/80 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      {/* Full-Width Mobile / Crisp Broadsheet Navigation Drawer */}
      <aside
        className={`relative h-[100dvh] w-full sm:max-w-[390px] overflow-x-hidden flex flex-col bg-white dark:bg-[#080E15] text-[#111111] dark:text-[#F3F2ED] border-r border-[#111111] dark:border-[#247C83]/45 shadow-editorial transition-transform duration-200 ease-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* TOP HEADER: Original GEOPOLITIC.IN Wordmark + Clear Close Button */}
        <div className="px-5 pt-4 pb-3.5 bg-white dark:bg-[#101923] border-b-2 border-[#111111] dark:border-[#247C83]/60 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onNavigate("global-overview");
                onClose();
              }}
              className="text-left min-w-0 focus-visible:outline-none"
            >
              <GeopoliticBrand size="sm" showTagline />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="w-9 h-9 -mt-0.5 shrink-0 flex items-center justify-center border border-[#111111] dark:border-[#247C83] text-[#111111] dark:text-[#F3F2ED] hover:bg-[#111111] hover:text-white dark:hover:bg-[#12313A] transition-colors"
            >
              <X size={17} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {/* LIVE WIRE Indicator with Original Blinking Red Dot */}
          <div className="mt-3.5 pt-2.5 border-t border-[#E5E7EB] dark:border-[#12313A] flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-[#C81E1E] dark:text-[#F3F2ED] font-bold tracking-[0.12em] uppercase">
              <span className="live-red-dot" aria-hidden="true" />
              LIVE WIRE
            </span>
            <span className="text-[#525252] dark:text-[#AAB6C0] tabular-nums">
              {totalArticles} dispatches{lastUpdatedLabel ? ` · ${lastUpdatedLabel}` : ""}
            </span>
          </div>
        </div>

        {/* SCROLLABLE EDITORIAL DIRECTORY */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-4 space-y-6"
        >
          {/* 1. TOP OPTIONS */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#C81E1E] dark:text-[#E99A38] uppercase flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[#C81E1E] dark:bg-[#E99A38] shrink-0" />
              Top Options
            </p>
            <div className="border-t border-[#111111] dark:border-[#247C83]/50">
              {onOpenSearch && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSearch();
                  }}
                  className={getRowClasses(false)}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Search {...ICON_PROPS} className="text-[#C81E1E] dark:text-[#E99A38] shrink-0" />
                    <span className="text-[14px] font-medium truncate">
                      Search Dispatches &amp; Topics
                    </span>
                  </span>
                  <ChevronRight size={14} className="text-[#737373] dark:text-[#AAB6C0] shrink-0" />
                </button>
              )}

              {onAuthAction && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAuthAction();
                  }}
                  className={getRowClasses(false)}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <User {...ICON_PROPS} className="text-[#111111] dark:text-[#247C83] shrink-0" />
                    <span className="text-[14px] font-medium truncate">
                      {user ? `Reader Account (${user.email})` : "Reader Membership · Sign In / Register"}
                    </span>
                  </span>
                  <ChevronRight size={14} className="text-[#737373] dark:text-[#AAB6C0] shrink-0" />
                </button>
              )}

              <Link
                href={
                  selectedCountry !== "ALL"
                    ? `/brief-scroll?country=${encodeURIComponent(selectedCountry)}`
                    : "/brief-scroll"
                }
                onClick={onClose}
                className={getRowClasses(false)}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Zap {...ICON_PROPS} className="text-[#C81E1E] dark:text-[#E99A38] shrink-0" />
                  <span className="text-[14px] font-medium truncate">
                    Brief Scroll · Rapid Intelligence Feed
                  </span>
                </span>
                <ChevronRight size={14} className="text-[#737373] dark:text-[#AAB6C0] shrink-0" />
              </Link>
            </div>
          </div>

          {/* 2. REGIONAL THEATERS */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#C81E1E] dark:text-[#E99A38] uppercase flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[#C81E1E] dark:bg-[#E99A38] shrink-0" />
              Regional Theaters
            </p>
            <div className="border-t border-[#111111] dark:border-[#247C83]/50 grid grid-cols-2">
              {REGIONAL_THEATERS.map((theater) => {
                const isActive =
                  theater.kind === "country"
                    ? selectedCountry === theater.id
                    : selectedRegion === theater.id;
                return (
                  <button
                    key={theater.id}
                    type="button"
                    onClick={() => {
                      if (theater.kind === "country") {
                        onSelectCountry(theater.id);
                      } else {
                        onSelectRegion(theater.id);
                      }
                      onClose();
                    }}
                    className={`min-h-[44px] px-3 py-2.5 text-left text-[13.5px] border-b border-r odd:border-r even:border-r-0 border-[#E5E7EB] dark:border-[#12313A] flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? "bg-[#111111] text-white dark:bg-[#E99A38] dark:text-[#080E15] font-semibold"
                        : "text-[#111111] dark:text-[#F3F2ED] hover:bg-[#F8F8F7] dark:hover:bg-[#101923]"
                    }`}
                  >
                    <span className="truncate">{theater.label}</span>
                    <Compass size={13} className="opacity-55 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. EDITORIAL PILLARS */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#C81E1E] dark:text-[#E99A38] uppercase flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[#C81E1E] dark:bg-[#E99A38] shrink-0" />
              Editorial Pillars
            </p>
            <div className="border-t border-[#111111] dark:border-[#247C83]/50">
              {editorialPillars.map((item) => {
                const { Icon } = item;
                const isActive = activeNavId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      onClose();
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={getRowClasses(isActive)}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        {...ICON_PROPS}
                        className={
                          isActive
                            ? "text-[#C81E1E] dark:text-[#E99A38] shrink-0"
                            : "text-[#525252] dark:text-[#247C83] shrink-0"
                        }
                      />
                      <span className="text-[14px] font-medium truncate">{item.label}</span>
                    </span>
                    <ChevronRight size={14} className="text-[#737373] dark:text-[#AAB6C0] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. ADDITIONAL INTELLIGENCE FEATURES */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#C81E1E] dark:text-[#E99A38] uppercase flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[#C81E1E] dark:bg-[#E99A38] shrink-0" />
              Intelligence Tools &amp; Features
            </p>
            <div className="border-t border-[#111111] dark:border-[#247C83]/50">
              {additionalFeatures.map((item) => {
                const { Icon } = item;
                const isActive =
                  item.id === "country-intelligence"
                    ? activeNavId === "country-intelligence" || selectedCountry !== "ALL"
                    : activeNavId === item.id;

                return (
                  <div key={item.id}>
                    {item.href ? (
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className={getRowClasses(isActive)}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon {...ICON_PROPS} className="text-[#525252] dark:text-[#247C83] shrink-0" />
                          <span className="text-[14px] font-medium truncate">{item.label}</span>
                        </span>
                        <ChevronRight size={14} className="text-[#737373] dark:text-[#AAB6C0] shrink-0" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (item.expandable === "country") {
                            setCountryPanelOpen((prev) => !prev);
                            return;
                          }
                          onNavigate(item.id);
                          onClose();
                        }}
                        aria-expanded={item.expandable === "country" ? countryPanelOpen : undefined}
                        className={getRowClasses(isActive)}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            {...ICON_PROPS}
                            className={
                              isActive
                                ? "text-[#C81E1E] dark:text-[#E99A38] shrink-0"
                                : "text-[#525252] dark:text-[#247C83] shrink-0"
                            }
                          />
                          <span className="text-[14px] font-medium truncate">{item.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {item.badge && (
                            <span className="font-mono text-[10px] font-semibold text-[#C81E1E] dark:text-[#E99A38]">
                              {item.badge}
                            </span>
                          )}
                          {item.meta && (
                            <span className="font-mono text-[10px] tabular-nums text-[#525252] dark:text-[#AAB6C0]">
                              {item.meta}
                            </span>
                          )}
                          {item.expandable === "country" && (
                            <ChevronRight
                              size={14}
                              className={`text-[#525252] dark:text-[#AAB6C0] transition-transform duration-150 ${
                                countryPanelOpen ? "rotate-90 text-[#C81E1E] dark:text-[#E99A38]" : ""
                              }`}
                            />
                          )}
                        </span>
                      </button>
                    )}

                    {/* EXPANDABLE 190+ COUNTRY PROFILES SELECTOR */}
                    {item.expandable === "country" && countryPanelOpen && (
                      <div className="p-3 bg-[#F8F8F7] dark:bg-[#101923] border-b border-[#E5E7EB] dark:border-[#12313A] space-y-2">
                        <div className="relative">
                          <Search
                            size={13}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#737373] dark:text-[#AAB6C0] pointer-events-none"
                          />
                          <input
                            type="text"
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                            placeholder="Filter 190+ countries..."
                            aria-label="Filter countries"
                            className="w-full pl-8 pr-2.5 py-2 bg-white dark:bg-[#080E15] border border-[#D4D4D4] dark:border-[#247C83]/50 focus:border-[#111111] dark:focus:border-[#E99A38] focus:outline-none font-mono text-[11px] text-[#111111] dark:text-[#F3F2ED] placeholder:text-[#737373] dark:placeholder:text-[#AAB6C0]"
                          />
                        </div>

                        <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCountry("ALL");
                              onClose();
                            }}
                            className={`w-full min-h-[36px] px-2.5 py-1.5 font-mono text-[11px] flex items-center justify-between border transition-colors ${
                              selectedCountry === "ALL"
                                ? "bg-[#111111] text-white dark:bg-[#E99A38] dark:text-[#080E15] border-[#111111] dark:border-[#E99A38] font-semibold"
                                : "bg-white dark:bg-[#080E15] text-[#111111] dark:text-[#F3F2ED] border-[#E5E7EB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83]"
                            }`}
                          >
                            <span>All Nations</span>
                            <span className="tabular-nums text-[10px] opacity-80">{totalArticles}</span>
                          </button>

                          {filteredCountries.map((country) => {
                            const count = countryCounts[country] || 0;
                            const isSelected = selectedCountry === country;
                            const profile = getCountryProfile(country);
                            const slug = profile?.slug || getCountrySlug(country);

                            return (
                              <div
                                key={country}
                                className={`flex items-center gap-1 border transition-colors ${
                                  isSelected
                                    ? "bg-[#111111] text-white dark:bg-[#12313A] border-[#111111] dark:border-[#E99A38]"
                                    : "bg-white dark:bg-[#080E15] border-[#E5E7EB] dark:border-[#12313A] hover:border-[#111111] dark:hover:border-[#247C83]"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectCountry(country);
                                    onClose();
                                  }}
                                  className="flex-1 min-w-0 min-h-[36px] px-2.5 py-1.5 font-mono text-[11px] flex items-center justify-between gap-1 text-left"
                                >
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    {profile?.flag && (
                                      <span className="text-xs leading-none shrink-0">{profile.flag}</span>
                                    )}
                                    <span
                                      className={`truncate ${
                                        isSelected
                                          ? "text-white dark:text-[#E99A38] font-semibold"
                                          : "text-[#111111] dark:text-[#F3F2ED]"
                                      }`}
                                    >
                                      {country}
                                    </span>
                                  </span>
                                  <span className="tabular-nums text-[10px] opacity-75 shrink-0">
                                    {count}
                                  </span>
                                </button>

                                <Link
                                  href={`/country/${slug}`}
                                  onClick={onClose}
                                  title={`Open ${country} Intelligence Hub`}
                                  className={`px-2.5 py-1.5 font-mono text-[10px] font-semibold border-l shrink-0 whitespace-nowrap ${
                                    isSelected
                                      ? "border-white/25 dark:border-[#247C83] text-[#FDE047] dark:text-[#E99A38]"
                                      : "border-[#E5E7EB] dark:border-[#12313A] text-[#C81E1E] dark:text-[#E99A38] hover:underline"
                                  }`}
                                >
                                  Hub ↗
                                </Link>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5. INSTITUTIONAL */}
          <div className="pb-6">
            <p className="px-3 mb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-[#C81E1E] dark:text-[#E99A38] uppercase flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-[#C81E1E] dark:bg-[#E99A38] shrink-0" />
              Institutional
            </p>
            <div className="border-t border-[#111111] dark:border-[#247C83]/50">
              {institutionalItems.map((item) => {
                const { Icon } = item;
                const isPlan = item.id === "pro";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenModal(item.id);
                    }}
                    className={getRowClasses(false)}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        {...ICON_PROPS}
                        className={
                          isPlan
                            ? "text-[#C81E1E] dark:text-[#E99A38] shrink-0"
                            : "text-[#525252] dark:text-[#AAB6C0] shrink-0"
                        }
                      />
                      <span
                        className={`text-[13.5px] font-medium truncate ${
                          isPlan ? "text-[#C81E1E] dark:text-[#E99A38] font-semibold" : ""
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    <ChevronRight size={14} className="text-[#737373] dark:text-[#AAB6C0] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </aside>
    </div>
  );
}
