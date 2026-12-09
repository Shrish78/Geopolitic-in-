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
  Info,
  Mail,
  FileText,
  Award,
  ChevronRight,
  Search,
  Radio,
  X
} from "lucide-react";

const REGION_OPTIONS = [
  { id: "BRICS", label: "BRICS Bloc" },
  { id: "MIDDLE EAST", label: "Middle East" },
  { id: "Indo-Pacific", label: "Indo-Pacific" },
  { id: "Europe", label: "Europe" },
  { id: "Americas", label: "Americas" },
  { id: "Eurasia", label: "Eurasia" },
  { id: "Africa", label: "Africa" }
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
  onNavigate,
  onSelectCountry,
  onSelectRegion,
  onOpenModal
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
    { id: "about", label: "About Geopolitica", Icon: Info },
    { id: "contact", label: "Contact", Icon: Mail },
    { id: "privacy", label: "Privacy Policy", Icon: FileText },
    {
      id: "pro",
      label: isPro ? "PRO Membership (Active)" : "PRO Membership",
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
    `group relative w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2.5 rounded-md text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-400/60 ${
      isActive
        ? "bg-white/[0.07] text-zinc-50 border border-white/[0.1]"
        : "text-zinc-300 hover:text-zinc-50 hover:bg-white/[0.04] border border-transparent"
    }`;

  return (
    <div
      id="geopolitic-nav-drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Geopolitica navigation menu"
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 transition-opacity duration-200 ${
        isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
    >
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      {/* Deep Graphite Slide-Out Drawer */}
      <aside
        className={`relative h-[100dvh] w-[85vw] max-w-[316px] overflow-x-hidden flex flex-col bg-[#111318]/[0.97] backdrop-blur-md text-zinc-100 border-r border-white/[0.08] shadow-2xl transition-transform duration-200 ease-out ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* TOP: Brand & Feed Status */}
        <div className="px-5 pt-5 pb-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onNavigate("global-overview");
                onClose();
              }}
              className="text-left focus-visible:outline-none"
            >
              <div className="text-[17px] font-black tracking-[0.08em] text-zinc-50 leading-none">
                GEOPOLITICA
              </div>
              <p className="mt-1.5 font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
                THE WORLD, DECODED
              </p>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="w-8 h-8 -mt-1 -mr-1 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-white/[0.08] transition-colors"
            >
              <X size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          {/* Quiet Live Feed Metadata */}
          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-sky-300/90 tracking-[0.1em] uppercase">
              <Radio size={12} strokeWidth={1.75} aria-hidden="true" />
              Live Wire
            </span>
            <span className="text-zinc-400 tabular-nums">
              {totalArticles} dispatches
            </span>
          </div>

          {lastUpdatedLabel && (
            <p className="mt-1 font-mono text-[10px] text-zinc-500 tabular-nums truncate">
              Updated {lastUpdatedLabel}
            </p>
          )}
        </div>

        {/* INDEPENDENTLY SCROLLABLE NAVIGATION */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 py-4 space-y-5"
        >
          {/* INTELLIGENCE */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] tracking-[0.16em] text-zinc-500 uppercase">
              Intelligence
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
                      className={getRowClasses(isActive)}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? "text-sky-300"
                              : "text-zinc-400 group-hover:text-zinc-200"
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
                          <span className="font-mono text-[10px] text-sky-300/90">
                            {item.badge}
                          </span>
                        )}
                        {item.expandable === "country" && (
                          <ChevronRight
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className={`text-zinc-500 transition-transform duration-150 ${
                              countryPanelOpen ? "rotate-90 text-sky-300" : ""
                            }`}
                          />
                        )}
                      </span>
                    </button>

                    {/* INLINE COUNTRY INTELLIGENCE SELECTOR */}
                    {item.expandable === "country" && countryPanelOpen && (
                      <div className="mt-1.5 mb-2 ml-3 pl-3 pr-1 py-2 border-l border-white/[0.1] space-y-2">
                        <div className="relative">
                          <Search
                            size={13}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 pointer-events-none"
                          />
                          <input
                            type="text"
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                            placeholder="Search countries..."
                            aria-label="Search countries"
                            className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-white/[0.04] border border-white/[0.1] focus:border-sky-400/50 focus:outline-none font-mono text-[11px] text-zinc-100 placeholder:text-zinc-500"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto pr-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCountry("ALL");
                              onClose();
                            }}
                            className={`col-span-2 min-h-[36px] px-2.5 py-1.5 rounded-md font-mono text-[11px] flex items-center justify-between border transition-colors ${
                              selectedCountry === "ALL"
                                ? "bg-white/[0.09] text-zinc-50 border-sky-400/40 font-medium"
                                : "bg-white/[0.02] text-zinc-300 border-white/[0.07] hover:bg-white/[0.05] hover:text-zinc-50"
                            }`}
                          >
                            <span>All Countries</span>
                            <span className="tabular-nums text-[10px] text-zinc-400">
                              {totalArticles}
                            </span>
                          </button>

                          {filteredCountries.map((country) => {
                            const count = countryCounts[country] || 0;
                            const isSelected = selectedCountry === country;
                            return (
                              <button
                                key={country}
                                type="button"
                                onClick={() => {
                                  onSelectCountry(country);
                                  onClose();
                                }}
                                className={`min-h-[36px] px-2.5 py-1.5 rounded-md font-mono text-[11px] flex items-center justify-between gap-1 border transition-colors text-left ${
                                  isSelected
                                    ? "bg-white/[0.09] text-sky-200 border-sky-400/40 font-medium"
                                    : "bg-white/[0.02] text-zinc-300 border-white/[0.07] hover:bg-white/[0.05] hover:text-zinc-50"
                                }`}
                              >
                                <span className="truncate">{country}</span>
                                <span className="tabular-nums text-[10px] text-zinc-500 shrink-0">
                                  {count}
                                </span>
                              </button>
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

          <div className="border-t border-white/[0.07]" />

          {/* EXPLORE */}
          <div>
            <p className="px-3 mb-2 font-mono text-[10px] tracking-[0.16em] text-zinc-500 uppercase">
              Explore
            </p>

            <div className="space-y-0.5">
              {exploreItems.map((item) => {
                const { Icon } = item;
                const isActive =
                  item.id === "regions"
                    ? selectedRegion !== "ALL"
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
                          <span className="w-5 flex items-center justify-center shrink-0 text-zinc-400 group-hover:text-zinc-200 transition-colors">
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
                          className="text-zinc-500 shrink-0"
                        />
                      </Link>
                    ) : (
                    <button
                      type="button"
                      onClick={() => handleExploreItemClick(item)}
                      aria-expanded={
                        item.expandable === "region" ? regionPanelOpen : undefined
                      }
                      className={getRowClasses(isActive)}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-5 flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? "text-sky-300"
                              : "text-zinc-400 group-hover:text-zinc-200"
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
                          <span className="font-mono text-[10px] text-sky-300/90">
                            {item.badge}
                          </span>
                        )}
                        {item.meta && (
                          <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                            {item.meta}
                          </span>
                        )}
                        {item.expandable === "region" && (
                          <ChevronRight
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                            className={`text-zinc-500 transition-transform duration-150 ${
                              regionPanelOpen ? "rotate-90 text-sky-300" : ""
                            }`}
                          />
                        )}
                      </span>
                    </button>
                    )}

                    {/* INLINE REGION SELECTOR */}
                    {item.expandable === "region" && regionPanelOpen && (
                      <div className="mt-1.5 mb-2 ml-3 pl-3 pr-1 py-2 border-l border-white/[0.1] grid grid-cols-2 gap-1">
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
                                  ? "bg-white/[0.09] text-sky-200 border-sky-400/40 font-medium"
                                  : "bg-white/[0.02] text-zinc-300 border-white/[0.07] hover:bg-white/[0.05] hover:text-zinc-50"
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

          <div className="border-t border-white/[0.07]" />

          {/* PLATFORM */}
          <div className="pb-4">
            <p className="px-3 mb-2 font-mono text-[10px] tracking-[0.16em] text-zinc-500 uppercase">
              Platform
            </p>

            <div className="space-y-0.5">
              {platformItems.map((item) => {
                const { Icon } = item;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePlatformClick(item.id)}
                    className={getRowClasses(false)}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-5 flex items-center justify-center shrink-0 text-zinc-400 group-hover:text-zinc-200 transition-colors">
                        <Icon {...ICON_PROPS} />
                      </span>
                      <span className="text-[13px] font-medium tracking-[0.005em] truncate">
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
