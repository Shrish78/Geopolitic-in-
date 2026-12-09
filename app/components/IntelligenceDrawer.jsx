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
  Radio,
  User,
  X,
  Radar,
  Brain,
  History
} from "lucide-react";
import { getCountrySlug, getCountryProfile } from "../lib/countries";

const REGION_OPTIONS = [
  { id: "Indo-Pacific", label: "Indo-Pacific" },
  { id: "Middle East", label: "Middle East" },
  { id: "Europe", label: "Europe" },
  { id: "Americas", label: "Americas" },
  { id: "Eurasia", label: "Eurasia" },
  { id: "Africa", label: "Africa" },
  { id: "BRICS", label: "BRICS Bloc" }
];

const ICON_PROPS = {
  size: 16,
  strokeWidth: 1.65,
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
  onAuthAction
}) {
  const [countryPanelOpen, setCountryPanelOpen] = useState(false);
  const [regionPanelOpen, setRegionPanelOpen] = useState(false);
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

  const mainNavItems = [
    { id: "global-overview", label: "Global Overview", Icon: Globe },
    { id: "latest-intelligence", label: "Latest Intelligence", Icon: Activity },
    {
      id: "country-intelligence",
      label: "Country Intelligence",
      Icon: Flag,
      expandable: "country",
      badge: selectedCountry !== "ALL" ? selectedCountry : null
    },
    { id: "conflict-tracker", label: "Conflict Tracker", Icon: Crosshair },
    { id: "defence-security", label: "Defence & Security", Icon: Shield },
    { id: "world-economy", label: "World Economy", Icon: TrendingUp },
    { id: "diplomacy-politics", label: "Diplomacy & Politics", Icon: Landmark },
    { id: "geopolitical-analysis", label: "Geopolitical Analysis", Icon: Layers }
  ];

  const exploreItems = [
    {
      id: "daily-briefing",
      label: "Daily Intelligence Briefing",
      Icon: FileText,
      href: "/intelligence?tab=briefing"
    },
    {
      id: "risk-monitor",
      label: "Geopolitical Risk Monitor",
      Icon: Radar,
      href: "/intelligence?tab=risk"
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
      Icon: Bookmark,
      href: "/intelligence?tab=my-feed"
    },
    {
      id: "daily-quiz",
      label: "Daily Knowledge Quiz",
      Icon: Brain,
      href: "/intelligence?tab=quiz"
    },
    {
      id: "all-countries",
      label: "All Countries",
      Icon: LayoutGrid,
      meta: `${orderedCountries.length}`
    },
    {
      id: "regions",
      label: "Regions",
      Icon: Compass,
      expandable: "region",
      badge: selectedRegion !== "ALL" ? selectedRegion : null
    },
    { id: "interactive-world-map", label: "Interactive World Map", Icon: Map },
    {
      id: "brief-scroll",
      label: "Brief Scroll",
      Icon: Zap,
      href:
        selectedCountry !== "ALL"
          ? `/brief-scroll?country=${encodeURIComponent(selectedCountry)}`
          : "/brief-scroll"
    },
    {
      id: "exam-essentials",
      label: "Govt Exam Essentials",
      Icon: GraduationCap,
      href: "/exam-essentials"
    },
    {
      id: "saved-articles",
      label: "Saved Articles",
      Icon: Bookmark,
      meta: `${savedCount}`
    }
  ];

  const platformItems = [
    { id: "about", label: "About Geopolitic.in", Icon: Info },
    { id: "contact", label: "Contact Editorial Desk", Icon: Mail },
    { id: "editorial", label: "Editorial Policy", Icon: BookOpen },
    { id: "privacy", label: "Privacy Policy", Icon: FileText },
    { id: "terms", label: "Terms & Conditions", Icon: Scale },
    {
      id: "pro",
      label: isPro ? "Intelligence Plan (Active)" : "Free / Pro / Elite Plans",
      Icon: Award
    }
  ];

  const handleMainItemClick = (item) => {
    if (item.expandable === "country") {
      setCountryPanelOpen((prev) => !prev);
      setRegionPanelOpen(false);
      return;
    }
    onNavigate(item.id);
    onClose();
  };

  const handleExploreItemClick = (item) => {
    if (item.expandable === "region") {
      setRegionPanelOpen((prev) => !prev);
      setCountryPanelOpen(false);
      return;
    }
    onNavigate(item.id);
    onClose();
  };

  const handlePlatformClick = (id) => {
    onClose();
    onOpenModal(id);
  };

  const getRowClasses = (isActive) =>
    `group relative w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2.5 rounded-md text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E6BD72]/60 ${
      isActive
        ? "bg-[#192B40] text-[#F1F0EB] border border-[#E6BD72]/45 shadow-sm"
        : "text-[#B2BDCA] hover:text-[#F1F0EB] hover:bg-[#132238] border border-transparent"
    }`;

  return (
    <div
      id="geopolitic-nav-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Geopolitic.in navigation menu"
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 transition-opacity duration-200 ${
        isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Dimmed Midnight Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#060D17]/70 backdrop-blur-[3px]"
        aria-hidden="true"
      />

      {/* Deep Midnight Navy Slide-Out Drawer */}
      <aside
        className={`relative h-[100dvh] w-[86vw] max-w-[330px] overflow-x-hidden flex flex-col bg-[#0B1524]/[0.98] backdrop-blur-md text-[#F1F0EB] border-r border-[#293B50] shadow-editorial transition-transform duration-200 ease-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* TOP: Brand & Feed Status */}
        <div className="px-5 pt-5 pb-4 bg-[#132238]/60 border-b border-[#293B50] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onNavigate("global-overview");
                onClose();
              }}
              className="text-left focus-visible:outline-none"
            >
              <div className="text-[17px] font-black tracking-[0.06em] text-[#F1F0EB] leading-none">
                GEOPOLITIC<span className="text-[#E6BD72]">.IN</span>
              </div>
              <p className="mt-1.5 font-mono text-[9px] tracking-[0.14em] text-[#B2BDCA] uppercase leading-snug">
                BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
              </p>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="w-8 h-8 -mt-1 -mr-1 rounded-md flex items-center justify-center text-[#B2BDCA] hover:text-[#F1F0EB] hover:bg-[#192B40] border border-[#293B50] transition-colors"
            >
              <X size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          {/* Quiet Live Feed Metadata */}
          <div className="mt-4 pt-3 border-t border-[#293B50]/70 flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-[#E6BD72] tracking-[0.1em] uppercase">
              <Radio size={12} strokeWidth={1.75} aria-hidden="true" />
              5-Min Live Wire
            </span>
            <span className="text-[#B2BDCA] tabular-nums">
              {totalArticles} dispatches
            </span>
          </div>

          {lastUpdatedLabel && (
            <p className="mt-1 font-mono text-[10px] text-[#779AB8] tabular-nums truncate">
              Refreshed {lastUpdatedLabel}
            </p>
          )}
        </div>

        {/* INDEPENDENTLY SCROLLABLE NAVIGATION */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 py-4 space-y-5"
        >
          {/* INTELLIGENCE DESKS */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] tracking-[0.16em] text-[#779AB8] uppercase">
              Intelligence Desks
            </p>

            <div className="space-y-0.5">
              {mainNavItems.map((item) => {
                const { Icon } = item;
                const isActive =
                  item.id === "country-intelligence"
                    ? activeNavId === "country-intelligence" || selectedCountry !== "ALL"
                    : activeNavId === item.id;

                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleMainItemClick(item)}
                      aria-expanded={
                        item.expandable === "country" ? countryPanelOpen : undefined
                      }
                      aria-current={isActive ? "page" : undefined}
                      className={getRowClasses(isActive)}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? "text-[#E6BD72]"
                              : "text-[#779AB8] group-hover:text-[#F1F0EB]"
                          }`}
                        >
                          <Icon {...ICON_PROPS} />
                        </span>
                        <span className="text-[13px] font-medium tracking-[0.005em] truncate">
                          {item.label}
                        </span>
                      </span>

                      <span className="flex items-center gap-1.5 shrink-0">
                        {item.badge && (
                          <span className="font-mono text-[10px] text-[#E6BD72]">
                            {item.badge}
                          </span>
                        )}
                        {item.expandable === "country" && (
                          <ChevronRight
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className={`text-[#779AB8] transition-transform duration-150 ${
                              countryPanelOpen ? "rotate-90 text-[#E6BD72]" : ""
                            }`}
                          />
                        )}
                      </span>
                    </button>

                    {/* INLINE COUNTRY INTELLIGENCE SELECTOR */}
                    {item.expandable === "country" && countryPanelOpen && (
                      <div className="mt-1.5 mb-2 ml-3 pl-3 pr-1 py-2 border-l border-[#293B50] space-y-2">
                        <div className="relative">
                          <Search
                            size={13}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#779AB8] pointer-events-none"
                          />
                          <input
                            type="text"
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                            placeholder="Search countries..."
                            aria-label="Search countries"
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#132238] border border-[#293B50] focus:border-[#E6BD72]/60 focus:outline-none font-mono text-[11px] text-[#F1F0EB] placeholder:text-[#779AB8]"
                          />
                        </div>

                        <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCountry("ALL");
                              onClose();
                            }}
                            className={`w-full min-h-[34px] px-2.5 py-1.5 rounded-md font-mono text-[11px] flex items-center justify-between border transition-colors ${
                              selectedCountry === "ALL"
                                ? "bg-[#192B40] text-[#F1F0EB] border-[#E6BD72]/50 font-medium"
                                : "bg-[#132238]/60 text-[#B2BDCA] border-[#293B50]/70 hover:bg-[#192B40] hover:text-[#F1F0EB]"
                            }`}
                          >
                            <span>All Countries</span>
                            <span className="tabular-nums text-[10px] text-[#779AB8]">
                              {totalArticles}
                            </span>
                          </button>

                          {filteredCountries.map((country) => {
                            const count = countryCounts[country] || 0;
                            const isSelected = selectedCountry === country;
                            const profile = getCountryProfile(country);
                            const slug = profile?.slug || getCountrySlug(country);

                            return (
                              <div
                                key={country}
                                className={`flex items-center gap-1 rounded-md border transition-colors ${
                                  isSelected
                                    ? "bg-[#192B40] border-[#E6BD72]/50"
                                    : "bg-[#132238]/60 border-[#293B50]/70 hover:bg-[#192B40]"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectCountry(country);
                                    onClose();
                                  }}
                                  className="flex-1 min-w-0 min-h-[34px] px-2 py-1.5 font-mono text-[11px] flex items-center justify-between gap-1 text-left"
                                >
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    {profile?.flag && (
                                      <span className="text-xs leading-none shrink-0">
                                        {profile.flag}
                                      </span>
                                    )}
                                    <span
                                      className={`truncate ${
                                        isSelected
                                          ? "text-[#E6BD72] font-medium"
                                          : "text-[#F1F0EB]"
                                      }`}
                                    >
                                      {country}
                                    </span>
                                  </span>
                                  <span className="tabular-nums text-[10px] text-[#779AB8] shrink-0">
                                    {count}
                                  </span>
                                </button>

                                <Link
                                  href={`/country/${slug}`}
                                  onClick={onClose}
                                  title={`Open ${country} Intelligence Hub`}
                                  className="px-2 py-1.5 font-mono text-[10px] text-[#E6BD72] hover:text-[#F1D293] border-l border-[#293B50] shrink-0 whitespace-nowrap"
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

          <div className="border-t border-[#293B50]/70" />

          {/* EXPLORE */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] tracking-[0.16em] text-[#779AB8] uppercase">
              Explore &amp; Tools
            </p>

            <div className="space-y-0.5">
              {exploreItems.map((item) => {
                const { Icon } = item;
                const isActive =
                  item.id === "regions"
                    ? activeNavId === "regions" || selectedRegion !== "ALL"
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
                          <span className="w-5 flex items-center justify-center shrink-0 text-[#779AB8] group-hover:text-[#E6BD72] transition-colors">
                            <Icon {...ICON_PROPS} />
                          </span>
                          <span className="text-[13px] font-medium tracking-[0.005em] truncate">
                            {item.label}
                          </span>
                        </span>
                        <ChevronRight
                          size={14}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="text-[#779AB8] group-hover:text-[#E6BD72] shrink-0 transition-colors"
                        />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleExploreItemClick(item)}
                        aria-expanded={
                          item.expandable === "region" ? regionPanelOpen : undefined
                        }
                        aria-current={isActive ? "page" : undefined}
                        className={getRowClasses(isActive)}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-5 flex items-center justify-center shrink-0 transition-colors ${
                              isActive
                                ? "text-[#E6BD72]"
                                : "text-[#779AB8] group-hover:text-[#F1F0EB]"
                            }`}
                          >
                            <Icon {...ICON_PROPS} />
                          </span>
                          <span className="text-[13px] font-medium tracking-[0.005em] truncate">
                            {item.label}
                          </span>
                        </span>

                        <span className="flex items-center gap-1.5 shrink-0">
                          {item.badge && (
                            <span className="font-mono text-[10px] text-[#E6BD72]">
                              {item.badge}
                            </span>
                          )}
                          {item.meta && (
                            <span className="font-mono text-[10px] tabular-nums text-[#779AB8]">
                              {item.meta}
                            </span>
                          )}
                          {item.expandable === "region" && (
                            <ChevronRight
                              size={14}
                              strokeWidth={1.75}
                              aria-hidden="true"
                              className={`text-[#779AB8] transition-transform duration-150 ${
                                regionPanelOpen ? "rotate-90 text-[#E6BD72]" : ""
                              }`}
                            />
                          )}
                        </span>
                      </button>
                    )}

                    {/* INLINE REGION SELECTOR */}
                    {item.expandable === "region" && regionPanelOpen && (
                      <div className="mt-1.5 mb-2 ml-3 pl-3 pr-1 py-2 border-l border-[#293B50] grid grid-cols-2 gap-1">
                        {REGION_OPTIONS.map((region) => {
                          const isSelected = selectedRegion === region.id;
                          return (
                            <button
                              key={region.id}
                              type="button"
                              onClick={() => {
                                onSelectRegion(region.id);
                                onClose();
                              }}
                              className={`min-h-[36px] px-2.5 py-1.5 rounded-md font-mono text-[11px] text-left border transition-colors truncate ${
                                isSelected
                                  ? "bg-[#192B40] text-[#E6BD72] border-[#E6BD72]/50 font-medium"
                                  : "bg-[#132238]/60 text-[#B2BDCA] border-[#293B50]/70 hover:bg-[#192B40] hover:text-[#F1F0EB]"
                              }`}
                            >
                              {region.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#293B50]/70" />

          {/* PLATFORM */}
          <div className="pb-4">
            <p className="px-3 mb-2 font-mono text-[10px] tracking-[0.16em] text-[#779AB8] uppercase">
              Platform &amp; Account
            </p>

            <div className="space-y-0.5">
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
                    <span className="w-5 flex items-center justify-center shrink-0 text-[#779AB8] group-hover:text-[#E6BD72] transition-colors">
                      <User {...ICON_PROPS} />
                    </span>
                    <span className="text-[13px] font-medium tracking-[0.005em] truncate">
                      {user ? `Sign Out (${user.email})` : "Sign In / Register"}
                    </span>
                  </span>
                </button>
              )}

              {platformItems.map((item) => {
                const { Icon } = item;
                const isPlan = item.id === "pro";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePlatformClick(item.id)}
                    className={getRowClasses(false)}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-5 flex items-center justify-center shrink-0 transition-colors ${
                          isPlan
                            ? "text-[#E6BD72]"
                            : "text-[#779AB8] group-hover:text-[#F1F0EB]"
                        }`}
                      >
                        <Icon {...ICON_PROPS} />
                      </span>
                      <span
                        className={`text-[13px] font-medium tracking-[0.005em] truncate ${
                          isPlan ? "text-[#E6BD72]" : ""
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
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
