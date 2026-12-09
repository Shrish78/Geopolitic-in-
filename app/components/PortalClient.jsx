"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { getSupabaseClient } from "../lib/supabase";
import {
  FEATURED_COUNTRIES,
  getArticleCountries,
  articleMatchesCountry,
  normalizeCountryName,
  getCountryProfile,
  getCountrySlug,
  getMapCountryPins
} from "../lib/countries";
import { Search, Sun, Moon, X } from "lucide-react";
import IntelligenceDrawer from "./IntelligenceDrawer";
import CountryActionPopup from "./CountryActionPopup";
import CountryProfileModal from "./CountryProfileModal";

const supabase = getSupabaseClient();

const THEATER_TO_COUNTRY = {
  INDIA: "India",
  "UNITED STATES": "USA",
  CHINA: "China",
  RUSSIA: "Russia"
};

const THEATER_ALIASES = {
  BRICS: ["BRICS", "BRAZIL", "RUSSIA", "INDIA", "CHINA", "SOUTH AFRICA", "DEDOLLARIZATION"],
  "UNITED STATES": ["UNITED STATES", "USA", "US ", "WASHINGTON", "PENTAGON", "WHITE HOUSE"],
  CHINA: ["CHINA", "BEIJING", "XI JINPING", "TAIWAN", "PLA", "SOUTH CHINA SEA"],
  RUSSIA: ["RUSSIA", "MOSCOW", "PUTIN", "KREMLIN", "UKRAINE"],
  INDIA: ["INDIA", "NEW DELHI", "MODI", "INDIAN OCEAN", "QUAD", "ISRO", "DRDO"],
  "MIDDLE EAST": ["MIDDLE EAST", "ISRAEL", "GAZA", "PALESTINE", "IRAN", "SAUDI", "RED SEA", "HOUTHI", "SYRIA", "LEBANON", "YEMEN"]
};

const HOTSPOTS = [
  {
    id: "taiwan",
    name: "Taiwan Strait & First Island Chain",
    country: "Taiwan",
    status: "CRITICAL ALERT",
    type: "Chokepoints",
    x: 79,
    y: 53,
    importance: "Controls 48% of global container traffic and 90% of critical advanced semiconductor fabrication.",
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
    importance: "High-altitude deterrence perimeter and primary Indian Ocean energy corridor.",
    parties: [
      { label: "India (Armed Forces)", country: "India" },
      { label: "China (PLA Western Theater)", country: "China" },
      { label: "Pakistan (Northern Sector)", country: "Pakistan" }
    ],
    incident: "Continuous ISR satellite overflights and forward logistics airfield expansion."
  },
  {
    id: "hormuz",
    name: "Strait of Hormuz",
    country: "Iran",
    status: "ELEVATED TENSION",
    type: "Chokepoints",
    x: 61,
    y: 52,
    importance: "Primary energy artery carrying 21% of global petroleum consumption.",
    parties: [
      { label: "Iran (IRGC Naval Forces)", country: "Iran" },
      { label: "United States (5th Fleet)", country: "USA" },
      { label: "Saudi Arabia", country: "Saudi Arabia" }
    ],
    incident: "Heightened fast-attack craft shadowing along commercial tanker lanes."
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
    incident: "Multi-layered naval air-defense interception along southern corridor."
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

export default function PortalClient({
  articles,
  initialCountry = "ALL",
  initialLastUpdated = null,
  initialNextUpdate = null,
  paymentsEnabled = false
}) {
  const feedTopRef = useRef(null);
  const countriesBarRef = useRef(null);
  const latestWireRef = useRef(null);
  const mapSectionRef = useRef(null);
  const defenseSectionRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [countryPopup, setCountryPopup] = useState(null);
  const [profileModalCountry, setProfileModalCountry] = useState(null);
  const [activeNavId, setActiveNavId] = useState(
    initialCountry && initialCountry !== "ALL" ? "country-intelligence" : "global-overview"
  );
  const [selectedRegion, setSelectedRegion] = useState("ALL");
  const [infoModal, setInfoModal] = useState(null);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const [liveArticles, setLiveArticles] = useState(articles || []);
  const [lastUpdated, setLastUpdated] = useState(initialLastUpdated);
  const [nextScheduledUpdate, setNextScheduledUpdate] = useState(initialNextUpdate);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [clock, setClock] = useState("");
  const [countdown, setCountdown] = useState(60);
  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [selectedTheater, setSelectedTheater] = useState("ALL");
  const [selectedCountry, setSelectedCountry] = useState(initialCountry || "ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [hotspotFilter, setHotspotFilter] = useState("All");
  const [activeSpot, setActiveSpot] = useState(HOTSPOTS[0]);
  const [savedIds, setSavedIds] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [user, setUser] = useState(null);
  const [isPro, setIsPro] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProModal, setShowProModal] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMsg, setPaymentMsg] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState("");

  // Sync articles when server props are refreshed.
  useEffect(() => {
    setLiveArticles(articles || []);
  }, [articles]);

  // Fetch latest server-ingested articles from /api/articles without reloading the page.
  const refreshArticles = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/articles?limit=100", { cache: "no-store" });
      if (!res.ok) return;
      const payload = await res.json();
      if (Array.isArray(payload.articles)) {
        setLiveArticles(payload.articles);
      }
      if (payload.lastUpdated) {
        setLastUpdated(payload.lastUpdated);
      }
      if (payload.nextScheduledUpdate) {
        setNextScheduledUpdate(payload.nextScheduledUpdate);
      }
    } catch (err) {
      console.error("Article refresh failed:", err);
    } finally {
      setIsRefreshing(false);
      setCountdown(60);
    }
  }, []);

  // Select any country without reloading the website; updates URL query cleanly.
  const handleSelectCountry = useCallback((rawCountry, { scrollToFeed = false } = {}) => {
    const normalized =
      !rawCountry || rawCountry === "ALL" ? "ALL" : normalizeCountryName(rawCountry) || rawCountry;

    setSelectedCountry(normalized);
    if (normalized !== "ALL") {
      setSelectedTheater("ALL");
      setSelectedRegion("ALL");
      setActiveNavId("country-intelligence");
    }

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (normalized === "ALL") {
        url.searchParams.delete("country");
      } else {
        url.searchParams.set("country", normalized);
      }
      window.history.replaceState({}, "", url.toString());
    }

    if (scrollToFeed && feedTopRef.current) {
      feedTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  // Open the compact Country Action Popup when any country name or map node is clicked.
  const openCountryPopup = useCallback((rawCountry, event) => {
    const profile = getCountryProfile(rawCountry);
    if (!profile) {
      handleSelectCountry(rawCountry, { scrollToFeed: true });
      return;
    }
    const anchorRect = event?.currentTarget?.getBoundingClientRect
      ? event.currentTarget.getBoundingClientRect()
      : null;
    setCountryPopup({ profile, anchorRect });
  }, [handleSelectCountry]);

  const mapCountryPins = useMemo(() => getMapCountryPins(), []);

  const handleSelectTheater = useCallback(
    (theater) => {
      if (theater === "ALL") {
        setSelectedTheater("ALL");
        setSelectedRegion("ALL");
        setActiveNavId("global-overview");
        handleSelectCountry("ALL");
        return;
      }
      if (THEATER_TO_COUNTRY[theater]) {
        setSelectedTheater(theater);
        setSelectedRegion("ALL");
        handleSelectCountry(THEATER_TO_COUNTRY[theater]);
        return;
      }
      setSelectedTheater(theater);
      setSelectedRegion(theater);
      setActiveNavId("regions");
      handleSelectCountry("ALL");
    },
    [handleSelectCountry]
  );

  const handleSelectRegion = useCallback(
    (region) => {
      if (!region || region === "ALL") {
        setSelectedRegion("ALL");
        setSelectedTheater("ALL");
        setActiveNavId("global-overview");
        return;
      }
      handleSelectCountry("ALL");
      setSelectedCategory("ALL");
      setSelectedRegion(region);
      if (region === "BRICS" || region === "MIDDLE EAST") {
        setSelectedTheater(region);
      } else {
        setSelectedTheater("ALL");
      }
      setActiveNavId("regions");
      if (feedTopRef.current) {
        feedTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [handleSelectCountry]
  );

  const handleDrawerNavigate = useCallback(
    (navId) => {
      setActiveNavId(navId);

      switch (navId) {
        case "global-overview":
          setSelectedTheater("ALL");
          setSelectedRegion("ALL");
          setSelectedCategory("ALL");
          setSearchQuery("");
          handleSelectCountry("ALL");
          if (typeof window !== "undefined") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
          break;
        case "latest-intelligence":
          setSelectedTheater("ALL");
          setSelectedRegion("ALL");
          setSelectedCategory("ALL");
          handleSelectCountry("ALL");
          latestWireRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "conflict-tracker":
          setSelectedRegion("ALL");
          setSelectedCategory("CONFLICT");
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "defence-security":
          setSelectedRegion("ALL");
          setSelectedCategory("DEFENSE");
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "world-economy":
          setSelectedRegion("ALL");
          setSelectedCategory("ECONOMY");
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "diplomacy-politics":
          setSelectedRegion("ALL");
          setSelectedCategory("DIPLOMACY");
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "geopolitical-analysis":
          setSelectedRegion("ALL");
          setSelectedCategory("GEOPOLITICS");
          feedTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "all-countries":
          setSelectedTheater("ALL");
          setSelectedRegion("ALL");
          setSelectedCategory("ALL");
          handleSelectCountry("ALL");
          countriesBarRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
          break;
        case "interactive-world-map":
          mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "saved-articles":
          setSelectedTheater("ALL");
          setSelectedRegion("ALL");
          handleSelectCountry("ALL");
          setSelectedCategory("SAVED");
          latestWireRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        default:
          break;
      }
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

  // Check logged-in user and subscription.
  useEffect(() => {
    let mounted = true;

    const checkUser = async () => {
      const { data } = await supabase.auth.getUser();

      if (data?.user && mounted) {
        setUser(data.user);

        const { data: sub } = await supabase
          .from("subscriptions")
          .select("active")
          .eq("user_email", data.user.email)
          .maybeSingle();

        if (mounted && sub?.active) {
          setIsPro(true);
        }
      }
    };

    checkUser();

    return () => {
      mounted = false;
    };
  }, []);

  // Clock and automatic 60-second client feed refresh (reads latest server-ingested news).
  useEffect(() => {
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
      setCountdown((prev) => (prev <= 1 ? 60 : prev - 1));
    }, 1000);

    const articleTimer = setInterval(() => {
      refreshArticles();
    }, 60000);

    return () => {
      clearInterval(clockTimer);
      clearInterval(countdownTimer);
      clearInterval(articleTimer);
    };
  }, [refreshArticles]);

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
        .select("active")
        .eq("user_email", data.user.email)
        .maybeSingle();

      if (sub?.active) {
        setIsPro(true);
      }
    }
  };

  const startRazorpay = async () => {
    if (!paymentsEnabled) {
      setPaymentMsg(
        "PRO checkout is currently disabled until a site owner configures Razorpay Key ID and Secret."
      );
      return;
    }

    if (!user) {
      setShowProModal(false);
      setShowAuthModal(true);
      return;
    }

    setPaymentLoading(true);
    setPaymentMsg("");

    try {
      const orderRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.order_id || !orderData.key_id) {
        setPaymentMsg(orderData.error || "Unable to start checkout right now.");
        setPaymentLoading(false);
        return;
      }

      const loadScript = () =>
        new Promise((resolve, reject) => {
          if (typeof window !== "undefined" && window.Razorpay) {
            resolve();
            return;
          }
          const s = document.createElement("script");
          s.src = "https://checkout.razorpay.com/v1/checkout.js";
          s.onload = () => resolve();
          s.onerror = () => reject(new Error("Unable to load Razorpay checkout script."));
          document.body.appendChild(s);
        });

      await loadScript();

      const razorpay = new window.Razorpay({
        key: orderData.key_id,
        order_id: orderData.order_id,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "GEOPOLITIC.IN PRO",
        description: "Exclusive Geopolitical Dossiers (Monthly)",
        prefill: { email: user.email },
        handler: async (resp) => {
          try {
            const response = await fetch("/api/verify-payment", {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                email: user.email,
                order_id: resp.razorpay_order_id,
                payment_id: resp.razorpay_payment_id,
                signature: resp.razorpay_signature
              })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
              setPaymentMsg(result.error || "Payment verification failed. Please contact support.");
              return;
            }

            setIsPro(true);
            setPaymentMsg("");
            setShowProModal(false);
          } catch (error) {
            console.error("Payment verification error:", error);
            setPaymentMsg("Unable to verify payment. Please contact support.");
          }
        }
      });

      razorpay.open();
    } catch (error) {
      console.error("Razorpay checkout error:", error);
      setPaymentMsg("Unable to initialize payment checkout.");
    } finally {
      setPaymentLoading(false);
    }
  };

  const toggleSave = (id) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Compute live country counts across all loaded articles
  const { countryCounts, orderedCountries } = useMemo(() => {
    const counts = {};
    for (const article of liveArticles) {
      for (const c of getArticleCountries(article)) {
        counts[c] = (counts[c] || 0) + 1;
      }
    }

    const dynamicExtras = Object.keys(counts)
      .filter((c) => !FEATURED_COUNTRIES.includes(c))
      .sort((a, b) => (counts[b] || 0) - (counts[a] || 0));

    return {
      countryCounts: counts,
      orderedCountries: [...FEATURED_COUNTRIES, ...dynamicExtras]
    };
  }, [liveArticles]);

  // Article filtering (Country + Theater + Category + Search), strictly sorted latest-first.
  const filteredAll = useMemo(() => {
    const list = liveArticles.filter((a) => {
      const text = `${a.title || ""} ${a.summary || ""} ${a.theater || ""} ${a.region || ""} ${a.source_name || ""}`.toUpperCase();

      const countryMatch =
        selectedCountry === "ALL" || articleMatchesCountry(a, selectedCountry);

      const catMatch =
        selectedCategory === "ALL" ||
        (selectedCategory === "SAVED" && savedIds.includes(a.id)) ||
        (a.category || "").toUpperCase() === selectedCategory;

      const theaterMatch =
        selectedTheater === "ALL" ||
        selectedCountry !== "ALL" ||
        (a.theater || "").toUpperCase() === selectedTheater ||
        (THEATER_ALIASES[selectedTheater] || [selectedTheater]).some((k) =>
          text.includes(k)
        );

      const regionMatch =
        selectedRegion === "ALL" ||
        selectedCountry !== "ALL" ||
        (a.region || "").toUpperCase() === selectedRegion.toUpperCase() ||
        (a.theater || "").toUpperCase() === selectedRegion.toUpperCase() ||
        (THEATER_ALIASES[selectedRegion.toUpperCase()] || [selectedRegion.toUpperCase()]).some(
          (k) => text.includes(k)
        );

      const searchMatch =
        !searchQuery.trim() ||
        text.includes(searchQuery.trim().toUpperCase()) ||
        getArticleCountries(a).some((c) =>
          c.toUpperCase().includes(searchQuery.trim().toUpperCase())
        );

      return countryMatch && catMatch && theaterMatch && regionMatch && searchMatch;
    });

    return list.sort(
      (a, b) =>
        new Date(b.published_at || b.created_at || 0).getTime() -
        new Date(a.published_at || a.created_at || 0).getTime()
    );
  }, [
    liveArticles,
    selectedCountry,
    selectedCategory,
    selectedTheater,
    selectedRegion,
    searchQuery,
    savedIds
  ]);

  const lead = filteredAll[0];

  const visibleSpots =
    hotspotFilter === "All"
      ? HOTSPOTS
      : HOTSPOTS.filter((h) => h.type === hotspotFilter);

  const mins = String(Math.floor(countdown / 60)).padStart(2, "0");
  const secs = String(countdown % 60).padStart(2, "0");
  const lastUpdatedLabel = formatPublishedTimestamp(lastUpdated);

  const waBase = "https://api.whatsapp.com/send?text=";

  const highlightFirstWord = (text = "") => {
    const [first, ...rest] = text.split(" ");
    return (
      <>
        <span className="bg-yellow-300 text-zinc-950 px-1.5 py-0.5 mr-1.5">
          {first}
        </span>
        {rest.join(" ")}
      </>
    );
  };

  const renderCountryBadges = (article) => {
    const countries = getArticleCountries(article);
    if (countries.length === 0) return null;

    return (
      <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
        {countries.map((country) => {
          const isPrimary =
            normalizeCountryName(article.primary_country) === country;
          const isActive = selectedCountry === country;
          return (
            <button
              key={country}
              type="button"
              onClick={(e) => openCountryPopup(country, e)}
              title={`Open options for ${country}`}
              className={`font-mono text-[10px] px-2 py-0.5 border transition cursor-pointer ${
                isActive
                  ? "bg-red-600 text-white border-red-600 font-bold"
                  : isPrimary
                  ? "bg-zinc-950 dark:bg-zinc-100 text-white dark:text-zinc-950 border-zinc-950 dark:border-zinc-100 font-bold hover:bg-red-600 hover:border-red-600 hover:text-white"
                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-300 dark:border-zinc-700 hover:border-red-600 hover:text-red-600"
              }`}
            >
              {country}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen overflow-x-hidden bg-[#F6F5F0] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 transition-colors">
        <div className="max-w-3xl mx-auto bg-white dark:bg-zinc-900 border-x border-zinc-200 dark:border-zinc-800 min-h-screen shadow-sm">
          {/* HEADER */}
          <header className="px-4 py-3 border-b border-zinc-200/80 dark:border-zinc-800 sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* REFINED HAMBURGER TRIGGER MATCHING EXISTING HEADER CONTROLS */}
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                  aria-expanded={menuOpen}
                  aria-controls="geopolitic-nav-drawer"
                  className={`group relative w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-md flex items-center justify-center border transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-300 ${
                    menuOpen
                      ? "bg-zinc-200/80 dark:bg-zinc-800 border-zinc-400 dark:border-zinc-600"
                      : "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-red-600 dark:hover:border-red-600 hover:bg-white dark:hover:bg-zinc-800/80"
                  }`}
                >
                  <span className="relative w-4 h-3 flex flex-col justify-between items-center">
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-zinc-900 dark:bg-zinc-100 transition-transform duration-200 ease-out origin-center ${
                        menuOpen ? "translate-y-[5.25px] rotate-45" : ""
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-zinc-900 dark:bg-zinc-100 transition-opacity duration-150 ${
                        menuOpen ? "opacity-0" : "opacity-100"
                      }`}
                    />
                    <span
                      className={`block h-[1.5px] w-4 rounded-full bg-zinc-900 dark:bg-zinc-100 transition-transform duration-200 ease-out origin-center ${
                        menuOpen ? "-translate-y-[5.25px] -rotate-45" : ""
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDrawerNavigate("global-overview")}
                  className="flex items-center gap-2 shrink-0 relative text-left"
                >
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-ping absolute" />
                  <span className="w-2 h-2 rounded-full bg-red-600 relative" />

                  <h1 className="text-base sm:text-2xl font-black tracking-tighter">
                    GEOPOLITIC<span className="text-red-600">.IN</span>
                  </h1>
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSearch(!showSearch)}
                  className="w-8 h-8 flex items-center justify-center rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-red-600 dark:hover:border-red-600 transition-colors active:scale-95"
                  aria-label="Toggle search"
                >
                  <Search size={15} strokeWidth={1.75} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setDarkMode(!darkMode)}
                  className="w-8 h-8 flex items-center justify-center rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-red-600 dark:hover:border-red-600 transition-colors active:scale-95"
                  aria-label="Toggle dark mode"
                >
                  {darkMode ? (
                    <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Moon size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>

                <button
                  onClick={() =>
                    user
                      ? supabase.auth.signOut().then(() => {
                          setUser(null);
                          setIsPro(false);
                        })
                      : setShowAuthModal(true)
                  }
                  className="px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 font-mono text-[10px] font-bold hover:bg-zinc-900 hover:text-white"
                >
                  {user ? "LOGOUT" : "LOGIN"}
                </button>

                <button
                  onClick={() => setShowProModal(true)}
                  className="px-3 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-rose-700 text-white font-mono text-[10px] font-bold shadow-sm"
                >
                  {isPro ? "★ PRO" : "PRO"}
                </button>
              </div>
            </div>

            <div className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] min-w-0">
                <span className="text-red-600 font-semibold truncate">
                  🕒 {clock || "SYNCING..."}
                </span>
                {lastUpdatedLabel && (
                  <span className="text-zinc-500 dark:text-zinc-400 truncate">
                    · LAST UPDATED: <strong className="text-zinc-800 dark:text-zinc-200">{lastUpdatedLabel}</strong>
                  </span>
                )}
              </div>

              <Link
                href={
                  selectedCountry !== "ALL"
                    ? `/brief-scroll?country=${encodeURIComponent(selectedCountry)}`
                    : "/brief-scroll"
                }
                className="shrink-0 bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-mono text-[10px] font-extrabold px-3 py-1 rounded-full border border-zinc-900"
              >
                ⚡ BRIEF SCROLL
              </Link>
            </div>

            {showSearch && (
              <div className="mt-2.5">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search USA, India, China, Iran, Ukraine, sanctions, defense..."
                  className="w-full px-3.5 py-2 rounded-full text-xs font-mono bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:outline-none focus:border-red-600"
                />
              </div>
            )}
          </header>

          {/* THEATER FILTERS (Country names inside theaters also activate country feeds) */}
          <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto font-mono text-[11px]">
            <span className="text-red-600 font-bold shrink-0">📍 THEATERS:</span>

            {["ALL", "BRICS", "INDIA", "UNITED STATES", "CHINA", "RUSSIA", "MIDDLE EAST"].map((t) => {
              const mappedCountry = THEATER_TO_COUNTRY[t];
              const isActive = mappedCountry
                ? selectedCountry === mappedCountry
                : selectedTheater === t && selectedCountry === "ALL";
              return (
                <button
                  key={t}
                  type="button"
                  onClick={(e) => {
                    if (mappedCountry) {
                      openCountryPopup(mappedCountry, e);
                    } else {
                      handleSelectTheater(t);
                    }
                  }}
                  className={`shrink-0 px-2.5 py-0.5 transition ${
                    isActive
                      ? "bg-zinc-950 dark:bg-red-600 text-white font-bold"
                      : "text-zinc-700 dark:text-zinc-300 hover:text-red-600"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          {/* CLICKABLE COUNTRY INTELLIGENCE FILTER BAR */}
          <div
            ref={countriesBarRef}
            id="countries-bar"
            className="px-4 py-2 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 overflow-x-auto font-mono text-[11px]"
          >
            <span className="text-zinc-500 dark:text-zinc-400 font-bold shrink-0 mr-1">
              🌐 COUNTRIES:
            </span>

            <button
              type="button"
              onClick={() => handleSelectCountry("ALL")}
              className={`shrink-0 px-2.5 py-1 border transition ${
                selectedCountry === "ALL"
                  ? "bg-red-600 text-white border-red-600 font-bold"
                  : "bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 hover:border-red-600"
              }`}
            >
              All Countries ({liveArticles.length})
            </button>

            {orderedCountries.map((country) => {
              const count = countryCounts[country] || 0;
              const isSelected = selectedCountry === country;
              return (
                <button
                  key={country}
                  type="button"
                  onClick={(e) => openCountryPopup(country, e)}
                  className={`shrink-0 px-2.5 py-1 border transition ${
                    isSelected
                      ? "bg-zinc-950 dark:bg-red-600 text-white border-zinc-950 dark:border-red-600 font-bold"
                      : "bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-red-600 hover:text-red-600"
                  }`}
                >
                  {country}
                  {count > 0 && (
                    <span className="ml-1 opacity-70 text-[10px]">({count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* MARKET & AUTO-SYNC STRIP */}
          <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <div className="flex items-center gap-3">
              <span>
                <span className="text-red-600 font-bold">■ USD/INR</span> 92.27{" "}
                <span className="text-red-600">-0.28%</span>
              </span>

              <span className="hidden sm:inline text-zinc-300">|</span>

              <span className="hidden sm:inline">
                <span className="text-zinc-500">GOLD</span> $3,778.60/oz
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                ● 3M AUTO-FEED
              </span>
              <span className="bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 px-2 py-0.5 text-[10px] font-bold">
                DEFCON 3 · ELEVATED
              </span>
            </div>
          </div>

          {/* ACTIVE COUNTRY / REGION FEED INDICATOR BANNER */}
          <div ref={feedTopRef} className="scroll-mt-24" />
          {selectedCountry !== "ALL" && (
            <div className="px-4 py-2.5 bg-red-600 text-white flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <div className="flex items-center gap-2">
                <span className="bg-white text-red-600 font-extrabold text-[10px] px-2 py-0.5 uppercase">
                  COUNTRY FEED ACTIVE
                </span>
                <span className="font-bold">
                  {selectedCountry.toUpperCase()} — {filteredAll.length}{" "}
                  {filteredAll.length === 1 ? "ARTICLE" : "ARTICLES"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/country/${getCountrySlug(selectedCountry)}`}
                  className="bg-white hover:bg-zinc-100 text-zinc-950 text-[10px] font-bold px-3 py-1 transition"
                >
                  OPEN INTELLIGENCE HUB →
                </Link>
                <button
                  type="button"
                  onClick={() => handleSelectCountry("ALL")}
                  className="bg-zinc-950 hover:bg-zinc-800 text-white text-[10px] font-bold px-3 py-1 border border-white/20"
                >
                  ← ALL COUNTRIES
                </button>
              </div>
            </div>
          )}

          {selectedCountry === "ALL" && selectedRegion !== "ALL" && (
            <div className="px-4 py-2.5 bg-zinc-950 text-white flex flex-wrap items-center justify-between gap-2 font-mono text-xs border-b border-cyan-500/30">
              <div className="flex items-center gap-2">
                <span className="bg-cyan-400/20 text-cyan-200 border border-cyan-400/40 font-extrabold text-[10px] px-2 py-0.5 uppercase">
                  REGION FEED ACTIVE
                </span>
                <span className="font-bold">
                  {selectedRegion.toUpperCase()} — {filteredAll.length}{" "}
                  {filteredAll.length === 1 ? "ARTICLE" : "ARTICLES"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleSelectRegion("ALL")}
                className="bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold px-3 py-1 border border-white/20"
              >
                ← ALL REGIONS
              </button>
            </div>
          )}

          {/* LEAD ARTICLE */}
          {lead ? (
            <>
              <div className="px-4 py-2 bg-zinc-950 text-white flex items-center gap-2.5 overflow-hidden font-mono text-xs">
                <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 shrink-0">
                  ■ BREAKING
                </span>

                <p className="truncate">
                  {lead.title}
                  {lead.source_name ? ` — ${lead.source_name}` : ""}
                </p>
              </div>

              <section className="p-4 border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] mb-3">
                  <span className="font-bold">
                    <span className="text-red-600 mr-1.5">■</span>
                    LEAD{" "}
                    {selectedCountry !== "ALL"
                      ? selectedCountry.toUpperCase()
                      : selectedTheater === "ALL"
                      ? "INTERNATIONAL"
                      : selectedTheater}
                  </span>

                  <button
                    type="button"
                    onClick={refreshArticles}
                    disabled={isRefreshing}
                    className="text-zinc-500 dark:text-zinc-400 hover:text-red-600 disabled:opacity-60"
                    title={
                      nextScheduledUpdate
                        ? `Next server ingestion scheduled at ${formatPublishedTimestamp(nextScheduledUpdate)}`
                        : "Refresh live feed"
                    }
                  >
                    {isRefreshing ? (
                      <strong className="text-red-600">SYNCING LIVE WIRE...</strong>
                    ) : (
                      <>
                        AUTO-REFRESH:{" "}
                        <strong className="text-red-600">
                          {mins}:{secs}
                        </strong>{" "}
                        ↻
                      </>
                    )}
                  </button>
                </div>

                <article className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
                  {lead.image_url && (
                    <div className="relative overflow-hidden">
                      <img
                        src={lead.image_url}
                        alt={lead.title}
                        className="w-full h-60 object-cover"
                      />

                      <span className="absolute top-3 right-3 bg-white/95 text-zinc-950 font-mono text-[10px] font-bold px-2.5 py-1 border border-zinc-300 uppercase">
                        {lead.source_name || "GLOBAL WIRE"}
                      </span>
                    </div>
                  )}

                  <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-mono text-[10px] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-red-600 font-bold uppercase">
                      PUBLISHER: {lead.source_name || "INTERNATIONAL WIRE"}
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {formatPublishedTimestamp(lead.published_at || lead.created_at)}
                    </span>
                  </div>

                  <div className="p-4">
                    <div className="font-mono text-[11px] uppercase mb-2 flex flex-wrap items-center gap-2">
                      <span className="text-red-600 font-bold">
                        {lead.category || "GEOPOLITICS"}
                      </span>

                      <span className="text-zinc-400">·</span>

                      <span className="text-zinc-500">
                        {lead.region || lead.theater || "GLOBAL"}
                      </span>

                      {lead.priority === "critical" && (
                        <span className="bg-red-600 text-white text-[9px] font-bold px-1.5 py-0.5">
                          HIGH PRIORITY
                        </span>
                      )}
                    </div>

                    <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight mb-3">
                      {highlightFirstWord(lead.title)}
                    </h2>

                    {renderCountryBadges(lead)}

                    <p className="text-zinc-700 dark:text-zinc-300 text-sm leading-relaxed mb-4">
                      {lead.summary}
                    </p>

                    {Array.isArray(lead.takeaways) && lead.takeaways.length > 0 && (
                      <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5 mb-4">
                        <p className="font-mono text-[11px] font-bold text-red-600 uppercase mb-2">
                          ✦ INTELLIGENCE BRIEF
                        </p>

                        <ol className="space-y-1.5 text-xs text-zinc-800 dark:text-zinc-200">
                          {lead.takeaways.map((t, idx) => (
                            <li key={idx}>
                              <span className="font-mono font-bold text-red-600 mr-1.5">
                                0{idx + 1}.
                              </span>
                              {t}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800 font-mono text-xs">
                      {getSafeExternalUrl(lead.source_url || lead.canonical_url) ? (
                        <a
                          href={getSafeExternalUrl(lead.source_url || lead.canonical_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-red-600 font-bold hover:underline"
                        >
                          Read Original at {lead.source_name || "Publisher"} ↗
                        </a>
                      ) : (
                        <span className="text-zinc-600 dark:text-zinc-400 font-semibold">
                          {lead.source_name || "GEOPOLITIC.IN WIRE"}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleSave(lead.id)}
                        className="text-zinc-700 dark:text-zinc-300 hover:text-red-600 font-bold"
                      >
                        {savedIds.includes(lead.id)
                          ? "★ Saved Dossier"
                          : "☆ Save Dossier"}
                      </button>
                    </div>
                  </div>
                </article>
              </section>
            </>
          ) : (
            <div className="p-8 text-center font-mono text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
              <p className="mb-3">
                {selectedCountry !== "ALL"
                  ? `No live geopolitical dispatches currently match ${selectedCountry}.`
                  : `No dispatches matched ${selectedTheater} yet. The server refreshes global news automatically every 3 minutes.`}
              </p>
              {selectedCountry !== "ALL" && (
                <button
                  type="button"
                  onClick={() => handleSelectCountry("ALL")}
                  className="bg-zinc-950 text-white px-4 py-2 text-[11px] font-bold"
                >
                  RETURN TO ALL COUNTRIES
                </button>
              )}
            </div>
          )}

          {/* LATEST WIRE DISPATCHES */}
          <section
            ref={latestWireRef}
            id="latest-wire"
            className="p-4 border-b border-zinc-200 dark:border-zinc-800 scroll-mt-24"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-mono text-xs font-bold tracking-wider uppercase">
                <span className="text-red-600 mr-1.5">■</span>
                {selectedCountry !== "ALL"
                  ? `${selectedCountry.toUpperCase()} WIRE DISPATCHES`
                  : "LATEST WIRE DISPATCHES"}
              </h3>

              <span className="font-mono text-[10px] text-red-600 border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 font-bold">
                ((o)) LIVE WIRE
              </span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-3 font-mono text-[11px]">
              {[
                "ALL",
                "CONFLICT",
                "DEFENSE",
                "DIPLOMACY",
                "ECONOMY",
                "ELECTIONS",
                "SANCTIONS",
                "GEOPOLITICS",
                "SAVED"
              ].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    const catToNav = {
                      ALL: selectedCountry !== "ALL" ? "country-intelligence" : "latest-intelligence",
                      CONFLICT: "conflict-tracker",
                      DEFENSE: "defence-security",
                      ECONOMY: "world-economy",
                      DIPLOMACY: "diplomacy-politics",
                      GEOPOLITICS: "geopolitical-analysis",
                      SAVED: "saved-articles"
                    };
                    if (catToNav[cat]) setActiveNavId(catToNav[cat]);
                  }}
                  className={`px-3 py-1.5 border font-bold shrink-0 ${
                    selectedCategory === cat
                      ? "bg-zinc-950 dark:bg-red-600 text-white border-zinc-950 dark:border-red-600"
                      : "bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 hover:border-zinc-900"
                  }`}
                >
                  {cat === "SAVED" ? `SAVED (${savedIds.length})` : cat}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {filteredAll.slice(1).map((item) => {
                const locked = item.is_exclusive && !isPro;
                const safeUrl = getSafeExternalUrl(item.source_url || item.canonical_url);
                const pubTime = formatPublishedTimestamp(item.published_at || item.created_at);

                return (
                  <article
                    key={item.id}
                    className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5"
                  >
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-44 object-cover mb-3 border border-zinc-200 dark:border-zinc-800"
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-zinc-500 mb-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-red-600 font-bold uppercase">
                          {item.source_name || "GLOBAL WIRE"}
                        </span>
                        {pubTime && (
                          <>
                            <span>|</span>
                            <span>🕒 {pubTime}</span>
                          </>
                        )}

                        {item.priority === "critical" && (
                          <span className="bg-red-600 text-white px-1.5 py-0.5 font-bold">
                            PRIORITY
                          </span>
                        )}

                        {item.is_exclusive && (
                          <span className="bg-red-600 text-white px-1.5 py-0.5 font-bold">
                            PRO DOSSIER
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSave(item.id)}
                        className="text-xs hover:text-red-600"
                        aria-label="Save article"
                      >
                        {savedIds.includes(item.id) ? "★" : "☆"}
                      </button>
                    </div>

                    <h4 className="font-serif text-lg font-bold leading-snug mb-2">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-red-600 transition"
                        >
                          {highlightFirstWord(item.title)}
                        </a>
                      ) : (
                        highlightFirstWord(item.title)
                      )}
                    </h4>

                    {renderCountryBadges(item)}

                    {locked ? (
                      <div className="bg-zinc-100 dark:bg-zinc-900 border border-red-300 dark:border-red-900 p-3 my-2">
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-2">
                          Classified strategic intelligence brief reserved for GEOPOLITIC.IN PRO subscribers.
                        </p>

                        <button
                          type="button"
                          onClick={() => setShowProModal(true)}
                          disabled={!paymentsEnabled}
                          title={
                            paymentsEnabled
                              ? "Unlock PRO Dossier"
                              : "PRO checkout is disabled until Razorpay credentials are configured"
                          }
                          className={`font-mono text-[10px] font-bold px-3 py-1.5 ${
                            paymentsEnabled
                              ? "bg-red-600 text-white hover:bg-red-700"
                              : "bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-300 dark:border-zinc-700 cursor-not-allowed"
                          }`}
                        >
                          {paymentsEnabled
                            ? "UNLOCK PRO DOSSIER (₹199/MO)"
                            : "PRO CHECKOUT UNAVAILABLE"}
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-2.5">
                          {item.summary}
                        </p>

                        {expandedId === item.id &&
                          Array.isArray(item.takeaways) &&
                          item.takeaways.length > 0 && (
                            <ol className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3 mb-2.5 space-y-1 text-xs">
                              {item.takeaways.map((t, i) => (
                                <li key={i}>
                                  <span className="font-mono font-bold text-red-600 mr-1">
                                    0{i + 1}.
                                  </span>
                                  {t}
                                </li>
                              ))}
                            </ol>
                          )}
                      </>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 px-2 py-0.5 uppercase">
                        {item.region || item.theater || "GLOBAL"} · {item.category || "GEOPOLITICS"}
                      </span>

                      <div className="flex items-center gap-3">
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-red-600 font-bold hover:underline"
                          >
                            Source ↗
                          </a>
                        )}

                        <a
                          href={`${waBase}${encodeURIComponent(
                            `${item.title} (${item.source_name || "GEOPOLITIC.IN"})${safeUrl ? ` — ${safeUrl}` : ""}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-600 dark:text-emerald-400 font-bold"
                        >
                          WhatsApp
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
                              className="text-zinc-700 dark:text-zinc-300 font-bold hover:text-red-600"
                            >
                              {expandedId === item.id
                                ? "Close Brief ▲"
                                : "Intel Brief ▼"}
                            </button>
                          )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* GLOBAL THEATER COMMAND (Clickable country hotspots & participating nations) */}
          <section
            ref={mapSectionRef}
            id="theater-command"
            className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 scroll-mt-24"
          >
            <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-1">
              ((o)) GLOBAL THEATER COMMAND
            </p>

            <h3 className="font-serif text-2xl font-bold mb-1">
              Interactive Flashpoints &amp; Strategic Chokepoints
            </h3>

            <div className="flex flex-wrap gap-2 my-3 font-mono text-[11px]">
              {["All", "Countries", "Chokepoints", "Frontlines"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHotspotFilter(tab)}
                  className={`px-3 py-1.5 border font-bold transition ${
                    hotspotFilter === tab
                      ? "bg-zinc-950 dark:bg-red-600 text-white border-zinc-950 dark:border-red-600"
                      : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 hover:border-red-600"
                  }`}
                >
                  {tab === "All"
                    ? `All Layers`
                    : tab === "Countries"
                    ? `Countries (${mapCountryPins.length})`
                    : tab}
                </button>
              ))}
            </div>

            <div className="relative w-full h-60 sm:h-64 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 overflow-hidden mb-3">
              {/* Subtle Cartographic Coordinate Grid */}
              <div
                className="absolute inset-0 opacity-25 pointer-events-none"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #71717a 1px, transparent 1px), linear-gradient(to bottom, #71717a 1px, transparent 1px)",
                  backgroundSize: "24px 24px"
                }}
              />

              {/* Clean Simplified World Landmass Silhouette */}
              <svg
                viewBox="0 0 1000 500"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full text-zinc-400/35 dark:text-zinc-700/50 pointer-events-none"
              >
                {/* North America */}
                <path fill="currentColor" d="M75,85 L175,65 L285,80 L300,145 L255,215 L195,245 L170,275 L130,240 L105,175 L70,135 Z" />
                {/* South America */}
                <path fill="currentColor" d="M255,275 L325,280 L375,335 L350,415 L305,465 L275,445 L265,365 L240,315 Z" />
                {/* Europe */}
                <path fill="currentColor" d="M445,105 L535,95 L575,130 L565,185 L515,200 L460,195 L440,155 Z" />
                {/* Africa */}
                <path fill="currentColor" d="M455,215 L555,215 L605,275 L575,375 L525,420 L485,390 L465,310 L435,260 Z" />
                {/* Eurasia / Asia */}
                <path fill="currentColor" d="M560,80 L765,75 L885,115 L895,185 L840,245 L775,275 L710,305 L665,280 L635,235 L580,225 L560,170 Z" />
                {/* Maritime SE Asia */}
                <path fill="currentColor" d="M745,295 L825,305 L845,330 L775,335 L735,315 Z" />
                {/* Australia */}
                <path fill="currentColor" d="M780,350 L870,345 L895,405 L855,445 L785,430 L765,390 Z" />
              </svg>

              {/* Clickable World Map Country Nodes */}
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
                          ? "bg-red-600 text-white border-red-700 shadow-sm z-20"
                          : "bg-white/90 dark:bg-zinc-950/90 text-zinc-900 dark:text-zinc-100 border-zinc-400/70 dark:border-zinc-700 hover:border-red-600 hover:text-red-600 dark:hover:border-sky-400 dark:hover:text-sky-300"
                      }`}
                    >
                      <span className="leading-none">{pin.flag}</span>
                      <span className="whitespace-nowrap">
                        {hotspotFilter === "Countries" ? pin.name : pin.iso2}
                      </span>
                    </button>
                  );
                })}

              {/* Strategic Flashpoint Markers */}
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
                      className={`w-3 h-3 rounded-full relative border-2 border-white ${
                        activeSpot.id === spot.id ? "bg-red-600" : "bg-zinc-900"
                      }`}
                    />

                    <span className="bg-zinc-950/90 text-white font-mono text-[9px] font-bold px-1.5 py-0.5 border border-white/20 whitespace-nowrap">
                      {spot.name.split("&")[0]}
                    </span>
                  </button>
                ))}
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-[10px] text-zinc-500 uppercase">
                  THEATER SITUATION REPORT · CLICK ANY COUNTRY FOR INTELLIGENCE
                </span>

                <span className="font-mono text-[10px] font-bold text-red-600 border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950 px-2 py-0.5">
                  {activeSpot.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h4 className="font-serif text-xl font-bold">{activeSpot.name}</h4>
                <button
                  type="button"
                  onClick={(e) => openCountryPopup(activeSpot.country, e)}
                  className="font-mono text-[10px] font-bold text-red-600 hover:underline"
                >
                  {activeSpot.country} Intelligence &amp; News →
                </button>
              </div>

              <p className="text-xs text-zinc-700 dark:text-zinc-300 mb-3">
                {activeSpot.importance}
              </p>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {activeSpot.parties.map((party) => (
                  <button
                    key={party.label}
                    type="button"
                    onClick={(e) => openCountryPopup(party.country, e)}
                    className="font-mono text-[10px] bg-zinc-100 dark:bg-zinc-800 hover:bg-red-600 hover:text-white border border-zinc-300 dark:border-zinc-700 hover:border-red-600 px-2 py-0.5 transition cursor-pointer"
                    title={`Open Country Intelligence options for ${party.country}`}
                  >
                    {party.label} ↗
                  </button>
                ))}
              </div>

              <div className="bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900 p-3">
                <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-1">
                  LAST LOGGED INCIDENT
                </p>

                <p className="text-xs text-zinc-800 dark:text-zinc-200">
                  {activeSpot.incident}
                </p>
              </div>
            </div>
          </section>

          {/* DEFENSE & STRATEGIC AFFAIRS */}
          <section
            ref={defenseSectionRef}
            id="defense-section"
            className="p-4 border-b border-zinc-200 dark:border-zinc-800 scroll-mt-24"
          >
            <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-1">
              ◯ DEFENSE &amp; STRATEGIC AFFAIRS
            </p>

            <h3 className="font-serif text-2xl font-bold mb-3">
              Military &amp; Defense Intelligence
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="border border-zinc-200 dark:border-zinc-800 p-3.5 bg-zinc-50/50 dark:bg-zinc-950">
                <p className="font-mono text-[10px] text-zinc-500 uppercase mb-1">
                  GLOBAL MILITARY OUTLAYS
                </p>

                <p className="font-serif text-2xl font-bold">$2.44 Trillion</p>

                <p className="font-mono text-[11px] text-red-600 font-bold mt-1">
                  +6.8% YoY
                </p>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 p-3.5 bg-zinc-50/50 dark:bg-zinc-950">
                <p className="font-mono text-[10px] text-zinc-500 uppercase mb-1">
                  ACTIVE CARRIER PATROLS
                </p>

                <p className="font-serif text-2xl font-bold">11 Strike Groups</p>

                <p className="font-mono text-[11px] text-red-600 font-bold mt-1">
                  Indo-Pacific / Med
                </p>
              </div>
            </div>
          </section>

          {/* EXECUTIVE BRIEF */}
          <section className="p-5 border-b border-zinc-200 dark:border-zinc-800 text-center bg-zinc-50 dark:bg-zinc-950">
            <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-2">
              ■ GEOPOLITIC.IN EXECUTIVE BRIEF
            </p>

            <h3 className="font-serif text-2xl sm:text-3xl font-bold mb-2">
              Strategic Clarity Before the Markets Open.
            </h3>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-4">
              Unlock classified military dossiers, BRICS deep-dive synthesis, and daily 06:00 IST intelligence briefs.
            </p>

            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowProModal(true)}
                disabled={!paymentsEnabled && !isPro}
                title={
                  isPro
                    ? "PRO Membership Active"
                    : paymentsEnabled
                    ? "Unlock PRO Dossiers"
                    : "PRO checkout is currently disabled until a site owner configures Razorpay credentials"
                }
                className={`font-mono text-xs font-bold px-5 py-2.5 ${
                  isPro || paymentsEnabled
                    ? "bg-red-600 text-white hover:bg-red-700"
                    : "bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-300 dark:border-zinc-700 cursor-not-allowed"
                }`}
              >
                {isPro
                  ? "★ PRO MEMBERSHIP ACTIVE"
                  : paymentsEnabled
                  ? "UNLOCK PRO DOSSIERS — ₹199/MO"
                  : "PRO CHECKOUT UNAVAILABLE"}
              </button>

              {!subscribed && (
                <button
                  type="button"
                  onClick={() => setSubscribed(true)}
                  className="bg-zinc-950 text-white font-mono text-xs font-bold px-5 py-2.5"
                >
                  FREE 06:00 IST BRIEF
                </button>
              )}
            </div>
          </section>

          {/* FOOTER (Clickable country bureaus) */}
          <footer className="p-5 bg-white dark:bg-zinc-900">
            <p className="font-mono text-[10px] font-bold text-zinc-500 uppercase mb-3">
              🌐 GEOPOLITIC.IN GLOBAL INTELLIGENCE BUREAUS
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {BUREAUS.map((bureau) => (
                <button
                  key={bureau.city}
                  type="button"
                  onClick={(e) => openCountryPopup(bureau.country, e)}
                  className="border-l-2 border-red-600 pl-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 py-1 transition cursor-pointer"
                  title={`Open Country Intelligence options for ${bureau.country}`}
                >
                  <p className="font-mono text-xs font-bold flex items-center justify-between pr-1">
                    <span>{bureau.city}</span>
                    <span className="text-[10px] text-red-600">→</span>
                  </p>

                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {bureau.desc}
                  </p>
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <h2 className="text-xl font-black tracking-tight mb-1">
                GEOPOLITIC<span className="text-red-600">.IN</span>
              </h2>

              <p className="italic font-serif text-xs text-zinc-600 dark:text-zinc-400 mb-2">
                THE WORLD, DECODED.
              </p>

              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                An independent Indian geopolitical intelligence portal delivering automated multi-source global news synthesis, defense telemetry, and country-specific strategic briefs with full publisher attribution.
              </p>
            </div>
          </footer>

          {/* AUTH MODAL */}
          {showAuthModal && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 p-5 max-w-sm w-full">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-serif text-xl font-bold">
                    GEOPOLITIC.IN ACCESS
                  </h3>

                  <button
                    type="button"
                    onClick={() => setShowAuthModal(false)}
                    className="font-mono text-xs"
                  >
                    ✕
                  </button>
                </div>

                <input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full mb-2 p-2 text-xs font-mono border border-zinc-300 dark:border-zinc-700 dark:bg-zinc-950"
                />

                <input
                  type="password"
                  placeholder="Password (min 6 chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full mb-3 p-2 text-xs font-mono border border-zinc-300 dark:border-zinc-700 dark:bg-zinc-950"
                />

                {authMsg && (
                  <p className="text-xs text-red-600 mb-2">{authMsg}</p>
                )}

                <div className="flex gap-2 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => handleAuth("login")}
                    className="flex-1 bg-zinc-950 text-white py-2 font-bold"
                  >
                    LOGIN
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAuth("signup")}
                    className="flex-1 border border-zinc-950 dark:border-white py-2 font-bold"
                  >
                    SIGN UP
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PRO MODAL */}
          {showProModal && (
            <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-zinc-900 border-2 border-red-600 p-5 max-w-sm w-full">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-mono text-[10px] font-bold text-red-600">
                    ■ CLASSIFIED INTELLIGENCE
                  </span>

                  <button
                    type="button"
                    onClick={() => setShowProModal(false)}
                    className="font-mono text-xs"
                  >
                    ✕
                  </button>
                </div>

                <h3 className="font-serif text-2xl font-bold mb-2">
                  Unlock GEOPOLITIC.IN PRO
                </h3>

                <p className="text-xs text-zinc-600 dark:text-zinc-300 mb-4">
                  Get unlimited access to Exclusive Military Dossiers, BRICS Deep Briefs, and 06:00 IST Executive Reports for ₹199/month.
                </p>

                {!paymentsEnabled && !isPro && (
                  <div className="bg-zinc-100 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 p-3 mb-3 text-xs text-zinc-600 dark:text-zinc-400">
                    Paid checkout is currently disabled. A site owner can enable PRO subscriptions at any time by configuring their own Razorpay Key ID and Secret in environment variables.
                  </div>
                )}

                {paymentMsg && (
                  <p className="text-xs text-red-600 mb-3">{paymentMsg}</p>
                )}

                <button
                  type="button"
                  onClick={startRazorpay}
                  disabled={!paymentsEnabled || isPro || paymentLoading}
                  className={`w-full font-mono text-xs font-bold py-3 transition ${
                    isPro
                      ? "bg-emerald-600 text-white cursor-default"
                      : paymentsEnabled && !paymentLoading
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-300 dark:border-zinc-700 cursor-not-allowed"
                  }`}
                >
                  {isPro
                    ? "★ PRO MEMBERSHIP ACTIVE"
                    : !paymentsEnabled
                    ? "PRO PURCHASE DISABLED (GATEWAY NOT CONFIGURED)"
                    : paymentLoading
                    ? "INITIALIZING CHECKOUT..."
                    : "PAY ₹199/MO VIA RAZORPAY (UPI / CARD)"}
                </button>
              </div>
            </div>
          )}

          {/* PLATFORM INFO MODALS (About / Contact / Privacy Policy) */}
          {infoModal && (
            <div
              onClick={() => setInfoModal(null)}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-[#111318] text-zinc-100 border border-white/[0.1] p-5 max-w-md w-full rounded-lg shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/[0.08]">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.16em] text-sky-300/90 uppercase">
                      GEOPOLITICA · PLATFORM DESK
                    </p>
                    <h3 className="font-serif text-xl font-bold text-white mt-0.5">
                      {infoModal === "about"
                        ? "About Geopolitica"
                        : infoModal === "contact"
                        ? "Contact Editorial Desk"
                        : "Privacy Policy"}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInfoModal(null)}
                    aria-label="Close modal"
                    className="w-8 h-8 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-white/[0.08] transition-colors"
                  >
                    <X size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>

                {infoModal === "about" && (
                  <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                    <p>
                      <strong className="text-white">GEOPOLITIC.IN (Geopolitica)</strong> is an automated global geopolitical intelligence platform tracking international relations, conflicts, defence developments, sanctions, elections, and macroeconomic shifts in real time.
                    </p>
                    <p>
                      Our server-side ingestion system continuously monitors 14 international news sources—including BBC News, Reuters, Associated Press, Al Jazeera, The Guardian, France 24, DW News, CNN World, The Hindu, Euronews, NPR, and UN News—every 3 minutes, classifying primary nations and geopolitical regions while preserving original publisher attribution and direct links.
                    </p>
                    <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between font-mono text-[10px] text-sky-300/90">
                      <span>THE WORLD, DECODED</span>
                      <span>3-MIN LIVE WIRE</span>
                    </div>
                  </div>
                )}

                {infoModal === "contact" && (
                  <div className="space-y-3 text-xs text-zinc-300">
                    <p className="leading-relaxed">
                      Reach our editorial, licensing, or acquisition desk directly at{" "}
                      <a
                        href="mailto:geopolitics.csv.business@gmail.com"
                        className="text-sky-300 underline hover:text-sky-200"
                      >
                        geopolitics.csv.business@gmail.com
                      </a>{" "}
                      or submit a dispatch note below.
                    </p>

                    {contactSubmitted ? (
                      <div className="p-3 rounded-md bg-white/[0.05] border border-sky-400/30 text-sky-200 font-mono text-[11px]">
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
                          className="w-full px-3 py-2 rounded-md bg-white/[0.04] border border-white/[0.12] focus:border-sky-400/50 focus:outline-none text-xs text-white placeholder:text-zinc-500"
                        />
                        <input
                          type="email"
                          required
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="Email address"
                          className="w-full px-3 py-2 rounded-md bg-white/[0.04] border border-white/[0.12] focus:border-sky-400/50 focus:outline-none text-xs text-white placeholder:text-zinc-500"
                        />
                        <textarea
                          required
                          rows={3}
                          value={contactMessage}
                          onChange={(e) => setContactMessage(e.target.value)}
                          placeholder="Editorial feedback, data inquiry, or partnership message..."
                          className="w-full px-3 py-2 rounded-md bg-white/[0.04] border border-white/[0.12] focus:border-sky-400/50 focus:outline-none text-xs text-white placeholder:text-zinc-500 resize-none"
                        />
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 font-mono text-xs font-semibold tracking-wide transition-colors"
                        >
                          SEND MESSAGE
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {infoModal === "privacy" && (
                  <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                    <p>
                      <strong className="text-white">Data Minimization:</strong> GEOPOLITIC.IN collects only the email address you choose to provide when creating an optional account. No personal browsing profiles are sold to third parties.
                    </p>
                    <p>
                      <strong className="text-white">Source Attribution &amp; External Links:</strong> Headlines and brief excerpts link directly to original international publishers. Visiting an external news source is governed by that publisher&apos;s privacy policy.
                    </p>
                    <p>
                      <strong className="text-white">Payment Security:</strong> Optional PRO subscriptions are processed exclusively through the site owner&apos;s configured payment gateway; card or UPI credentials are never stored on GEOPOLITIC.IN servers.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SLIDE-OUT INTELLIGENCE COMMAND NAVIGATION DRAWER */}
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
            onNavigate={handleDrawerNavigate}
            onSelectCountry={(country) => {
              if (country === "ALL") {
                handleSelectCountry("ALL", { scrollToFeed: true });
              } else {
                openCountryPopup(country);
              }
            }}
            onSelectRegion={handleSelectRegion}
            onOpenModal={handleOpenDrawerModal}
          />

          {/* COMPACT COUNTRY ACTION POPUP (View Country Intelligence / View Latest News / Explore Country Profile) */}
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
