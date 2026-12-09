"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const THEATER_ALIASES = {
  BRICS: ["BRICS", "BRAZIL", "RUSSIA", "INDIA", "CHINA", "SOUTH AFRICA", "DEDOLLARIZATION"],
  "UNITED STATES": ["UNITED STATES", "US ", "USA", "WASHINGTON", "PENTAGON", "WHITE HOUSE", "TRUMP", "BIDEN"],
  CHINA: ["CHINA", "BEIJING", "XI JINPING", "TAIWAN", "PLA", "SOUTH CHINA SEA"],
  RUSSIA: ["RUSSIA", "MOSCOW", "PUTIN", "KREMLIN", "UKRAINE"],
  INDIA: ["INDIA", "NEW DELHI", "MODI", "INDIAN OCEAN", "QUAD", "ISRO", "DRDO"],
  "MIDDLE EAST": ["MIDDLE EAST", "ISRAEL", "GAZA", "IRAN", "SAUDI", "RED SEA", "HOUTHI", "SYRIA", "LEBANON"]
};

const HOTSPOTS = [
  {
    id: "taiwan",
    name: "Taiwan Strait & First Island Chain",
    status: "CRITICAL ALERT",
    type: "Chokepoints",
    x: 79,
    y: 53,
    importance: "Controls 48% of global container traffic and 90% of critical advanced semiconductor fabrication.",
    parties: ["China (PLA Navy)", "United States (7th Fleet)"],
    incident: "Carrier Strike Group transit coupled with anti-submarine drills."
  },
  {
    id: "lac",
    name: "Indo-Pacific & Himalayan LAC",
    status: "STRATEGIC WATCH",
    type: "Frontlines",
    x: 71,
    y: 49,
    importance: "High-altitude deterrence perimeter and primary Indian Ocean energy corridor.",
    parties: ["Indian Armed Forces", "PLA Western Theater"],
    incident: "Continuous ISR satellite overflights and forward logistics airfield expansion."
  },
  {
    id: "hormuz",
    name: "Strait of Hormuz",
    status: "ELEVATED TENSION",
    type: "Chokepoints",
    x: 61,
    y: 52,
    importance: "Primary energy artery carrying 21% of global petroleum consumption.",
    parties: ["IRGC Naval Forces", "Combined Maritime Forces"],
    incident: "Heightened fast-attack craft shadowing along commercial tanker lanes."
  },
  {
    id: "redsea",
    name: "Bab el-Mandeb & Red Sea",
    status: "CRITICAL ALERT",
    type: "Chokepoints",
    x: 56,
    y: 58,
    importance: "Handles 12% of global seaborne trade between Asia and Europe.",
    parties: ["Coalition Naval Task Force", "Regional Missile Units"],
    incident: "Multi-layered naval air-defense interception along southern corridor."
  }
];

export default function PortalClient({ articles }) {
  const router = useRouter();

  const [liveArticles, setLiveArticles] = useState(articles || []);
  const [clock, setClock] = useState("");
  const [countdown, setCountdown] = useState(60);
  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [selectedTheater, setSelectedTheater] = useState("ALL");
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState("");

  // Sync articles when server props are refreshed.
  useEffect(() => {
    setLiveArticles(articles || []);
  }, [articles]);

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

  // Clock and automatic article synchronization.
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

    const refreshArticles = async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60);

      if (!error && data) {
        setLiveArticles(data);
      }
    };

    updateClock();

    const clockTimer = setInterval(updateClock, 1000);

    const countdownTimer = setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 60 : prev - 1));
    }, 1000);

    const articleTimer = setInterval(refreshArticles, 60000);

    return () => {
      clearInterval(clockTimer);
      clearInterval(countdownTimer);
      clearInterval(articleTimer);
    };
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
        .select("active")
        .eq("user_email", data.user.email)
        .maybeSingle();

      if (sub?.active) {
        setIsPro(true);
      }
    }
  };

  const startRazorpay = () => {
    if (!user) {
      setShowProModal(false);
      setShowAuthModal(true);
      return;
    }

    const s = document.createElement("script");

    s.src = "https://checkout.razorpay.com/v1/checkout.js";

    s.onload = () => {
      const razorpay = new window.Razorpay({
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_test_placeholder",
        amount: 19900,
        currency: "INR",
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
                payment_id: resp.razorpay_payment_id
              })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
              alert("Payment verification failed. Please contact support.");
              return;
            }

            setIsPro(true);
            setShowProModal(false);
          } catch (error) {
            console.error("Payment verification error:", error);
            alert("Unable to verify payment. Please contact support.");
          }
        }
      });

      razorpay.open();
    };

    s.onerror = () => {
      alert("Unable to load Razorpay. Please try again.");
    };

    document.body.appendChild(s);
  };

  const toggleSave = (id) => {
    setSavedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );
  };

  // Article filtering.
  const filteredAll = liveArticles.filter((a) => {
    const text = `${a.title || ""} ${a.summary || ""} ${a.theater || ""}`.toUpperCase();

    const catMatch =
      selectedCategory === "ALL" ||
      (selectedCategory === "SAVED" && savedIds.includes(a.id)) ||
      (a.category || "").toUpperCase() === selectedCategory;

    const theaterMatch =
      selectedTheater === "ALL" ||
      (a.theater || "").toUpperCase() === selectedTheater ||
      (THEATER_ALIASES[selectedTheater] || [selectedTheater]).some((k) =>
        text.includes(k)
      );

    const searchMatch =
      !searchQuery.trim() ||
      text.includes(searchQuery.trim().toUpperCase());

    return catMatch && theaterMatch && searchMatch;
  });

  const lead = filteredAll[0];

  const visibleSpots =
    hotspotFilter === "All"
      ? HOTSPOTS
      : HOTSPOTS.filter((h) => h.type === hotspotFilter);

  const mins = String(Math.floor(countdown / 60)).padStart(2, "0");
  const secs = String(countdown % 60).padStart(2, "0");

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

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen overflow-x-hidden bg-[#F6F5F0] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 transition-colors">
        <div className="max-w-3xl mx-auto bg-white dark:bg-zinc-900 border-x border-zinc-200 dark:border-zinc-800 min-h-screen shadow-sm">

          {/* NEW HEADER */}
          <header className="px-4 py-3 border-b border-zinc-200/80 dark:border-zinc-800 sticky top-0 z-40 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 shrink-0 relative">
                <span className="w-2 h-2 rounded-full bg-red-600 animate-ping absolute" />
                <span className="w-2 h-2 rounded-full bg-red-600 relative" />

                <h1 className="text-lg sm:text-2xl font-black tracking-tighter">
                  GEOPOLITIC<span className="text-red-600">.IN</span>
                </h1>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setShowSearch(!showSearch)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs hover:border-red-600"
                >
                  🔍
                </button>

                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs hover:border-red-600"
                >
                  {darkMode ? "☀️" : "🌙"}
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

            <div className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-red-600 font-semibold truncate">
                🕒 {clock || "SYNCING TELEMETRY..."}
              </span>

              <Link
                href="/brief-scroll"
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
                  placeholder="Search BRICS, China, India, missiles..."
                  className="w-full px-3.5 py-2 rounded-full text-xs font-mono bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 focus:outline-none focus:border-red-600"
                />
              </div>
            )}
          </header>

          {/* THEATER FILTERS */}
          <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto font-mono text-[11px]">
            <span className="text-red-600 font-bold shrink-0">📍 THEATERS:</span>

            {["ALL", "BRICS", "INDIA", "UNITED STATES", "CHINA", "RUSSIA", "MIDDLE EAST"].map((t) => (
              <button
                key={t}
                onClick={() => setSelectedTheater(t)}
                className={`shrink-0 px-2.5 py-0.5 transition ${
                  selectedTheater === t
                    ? "bg-zinc-950 dark:bg-red-600 text-white font-bold"
                    : "text-zinc-700 dark:text-zinc-300 hover:text-red-600"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* MARKET STRIP */}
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

            <span className="bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800 px-2 py-0.5 text-[10px] font-bold">
              DEFCON 3 · ELEVATED
            </span>
          </div>

          {/* LEAD ARTICLE */}
          {lead ? (
            <>
              <div className="px-4 py-2 bg-zinc-950 text-white flex items-center gap-2.5 overflow-hidden font-mono text-xs">
                <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 shrink-0">
                  ■ BREAKING
                </span>

                <p className="truncate">{lead.title}</p>
              </div>

              <section className="p-4 border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center justify-between font-mono text-[11px] mb-3">
                  <span className="font-bold">
                    <span className="text-red-600 mr-1.5">■</span>
                    LEAD {selectedTheater === "ALL" ? "INTERNATIONAL" : selectedTheater}
                  </span>

                  <button
                    onClick={() => {
                      router.refresh();
                      setCountdown(60);
                    }}
                    className="text-zinc-500 dark:text-zinc-400 hover:text-red-600"
                  >
                    AUTO-SYNC:{" "}
                    <strong className="text-red-600">
                      {mins}:{secs}
                    </strong>{" "}
                    ↻
                  </button>
                </div>

                <article className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
                  <div className="relative overflow-hidden">
                    <img
                      src={lead.image_url}
                      alt={lead.title}
                      className="w-full h-60 object-cover"
                    />

                    <span className="absolute top-3 right-3 bg-white/95 text-zinc-950 font-mono text-[10px] font-bold px-2.5 py-1 border border-zinc-300">
                      GEOPOLITIC.IN WIRE
                    </span>
                  </div>

                  <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-mono text-[10px] text-red-600 uppercase">
                    DESK: GEOPOLITIC.IN STRATEGIC INTELLIGENCE UNIT
                  </div>

                  <div className="p-4">
                    <div className="font-mono text-[11px] uppercase mb-2 flex items-center gap-2">
                      <span className="text-red-600 font-bold">
                        {lead.category || "WORLD"}
                      </span>

                      <span className="text-zinc-400">·</span>

                      <span className="text-zinc-500">
                        {lead.theater || "UNCLASSIFIED STRATEGIC"}
                      </span>
                    </div>

                    <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight mb-3">
                      {highlightFirstWord(lead.title)}
                    </h2>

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

                    <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800 font-mono text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400 font-semibold">
                        GEOPOLITIC.IN DESK · 3m read
                      </span>

                      <button
                        onClick={() => toggleSave(lead.id)}
                        className="text-red-600 font-bold hover:underline"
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
              No dispatches matched {selectedTheater} yet. Tap ALL or wait for the next 5-minute satellite sync.
            </div>
          )}
                    {/* LATEST WIRE DISPATCHES */}
          <section className="p-4 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-mono text-xs font-bold tracking-wider uppercase">
                <span className="text-red-600 mr-1.5">■</span>
                LATEST WIRE DISPATCHES
              </h3>

              <span className="font-mono text-[10px] text-red-600 border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 font-bold">
                ((o)) LIVE WIRE
              </span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-3 font-mono text-[11px]">
              {["ALL", "DIPLOMACY", "DEFENSE", "ECONOMY", "CONFLICT", "SAVED"].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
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

                    <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-red-600 font-bold">🕒 LIVE</span>
                        <span>|</span>
                        <span className="uppercase font-semibold">
                          GEOPOLITIC.IN DESK
                        </span>

                        {item.is_exclusive && (
                          <span className="bg-red-600 text-white px-1.5 py-0.5 font-bold">
                            PRO DOSSIER
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => toggleSave(item.id)}
                        className="text-xs hover:text-red-600"
                      >
                        {savedIds.includes(item.id) ? "★" : "☆"}
                      </button>
                    </div>

                    <h4 className="font-serif text-lg font-bold leading-snug mb-1.5">
                      {highlightFirstWord(item.title)}
                    </h4>

                    {locked ? (
                      <div className="bg-zinc-100 dark:bg-zinc-900 border border-red-300 dark:border-red-900 p-3 my-2">
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-2">
                          Classified strategic intelligence brief reserved for GEOPOLITIC.IN PRO subscribers.
                        </p>

                        <button
                          onClick={() => setShowProModal(true)}
                          className="bg-red-600 text-white font-mono text-[10px] font-bold px-3 py-1.5"
                        >
                          UNLOCK PRO DOSSIER (₹199/MO)
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-2.5">
                          {item.summary}
                        </p>

                        {expandedId === item.id &&
                          Array.isArray(item.takeaways) && (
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

                    <div className="flex items-center justify-between font-mono text-[10px] pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 px-2 py-0.5 uppercase">
                        {item.theater || "GLOBAL"} · {item.category || "INTEL"}
                      </span>

                      <div className="flex items-center gap-3">
                        <a
                          href={`${waBase}${encodeURIComponent(
                            item.title + " — Read on GEOPOLITIC.IN"
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-600 dark:text-emerald-400 font-bold"
                        >
                          WhatsApp
                        </a>

                        {!locked && (
                          <button
                            onClick={() =>
                              setExpandedId(
                                expandedId === item.id ? null : item.id
                              )
                            }
                            className="text-red-600 font-bold hover:underline"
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

          {/* GLOBAL THEATER COMMAND */}
          <section className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60">
            <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-1">
              ((o)) GLOBAL THEATER COMMAND
            </p>

            <h3 className="font-serif text-2xl font-bold mb-1">
              Interactive Flashpoints &amp; Strategic Chokepoints
            </h3>

            <div className="flex gap-2 my-3 font-mono text-[11px]">
              {["All", "Chokepoints", "Frontlines"].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setHotspotFilter(tab)}
                  className={`px-3 py-1.5 border font-bold ${
                    hotspotFilter === tab
                      ? "bg-zinc-950 dark:bg-red-600 text-white border-zinc-950 dark:border-red-600"
                      : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  {tab === "All"
                    ? `All Hotspots (${HOTSPOTS.length})`
                    : tab}
                </button>
              ))}
            </div>

            <div className="relative w-full h-52 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 overflow-hidden mb-3">
              <div
                className="absolute inset-0 opacity-30"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #71717a 1px, transparent 1px), linear-gradient(to bottom, #71717a 1px, transparent 1px)",
                  backgroundSize: "24px 24px"
                }}
              />

              {visibleSpots.map((spot) => (
                <button
                  key={spot.id}
                  onClick={() => setActiveSpot(spot)}
                  style={{
                    left: `${spot.x}%`,
                    top: `${spot.y}%`
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full animate-ping absolute ${
                      activeSpot.id === spot.id
                        ? "bg-red-600"
                        : "bg-amber-500"
                    }`}
                  />

                  <span
                    className={`w-3.5 h-3.5 rounded-full relative border-2 border-white ${
                      activeSpot.id === spot.id
                        ? "bg-red-600"
                        : "bg-zinc-900"
                    }`}
                  />

                  <span className="bg-white/95 dark:bg-zinc-950/95 text-zinc-950 dark:text-white font-mono text-[9px] font-bold px-1.5 py-0.5 border border-zinc-300 dark:border-zinc-700 whitespace-nowrap">
                    {spot.name.split("&")[0]}
                  </span>
                </button>
              ))}
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-[10px] text-zinc-500 uppercase">
                  THEATER SITUATION REPORT
                </span>

                <span className="font-mono text-[10px] font-bold text-red-600 border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950 px-2 py-0.5">
                  {activeSpot.status}
                </span>
              </div>

              <h4 className="font-serif text-xl font-bold mb-2">
                {activeSpot.name}
              </h4>

              <p className="text-xs text-zinc-700 dark:text-zinc-300 mb-3">
                {activeSpot.importance}
              </p>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {activeSpot.parties.map((p) => (
                  <span
                    key={p}
                    className="font-mono text-[10px] bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 px-2 py-0.5"
                  >
                    {p}
                  </span>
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
          <section className="p-4 border-b border-zinc-200 dark:border-zinc-800">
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

                <p className="font-serif text-2xl font-bold">
                  $2.44 Trillion
                </p>

                <p className="font-mono text-[11px] text-red-600 font-bold mt-1">
                  +6.8% YoY
                </p>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 p-3.5 bg-zinc-50/50 dark:bg-zinc-950">
                <p className="font-mono text-[10px] text-zinc-500 uppercase mb-1">
                  ACTIVE CARRIER PATROLS
                </p>

                <p className="font-serif text-2xl font-bold">
                  11 Strike Groups
                </p>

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
                onClick={() => setShowProModal(true)}
                className="bg-red-600 text-white font-mono text-xs font-bold px-5 py-2.5 hover:bg-red-700"
              >
                {isPro
                  ? "★ PRO MEMBERSHIP ACTIVE"
                  : "UNLOCK PRO DOSSIERS — ₹199/MO"}
              </button>

              {!subscribed && (
                <button
                  onClick={() => setSubscribed(true)}
                  className="bg-zinc-950 text-white font-mono text-xs font-bold px-5 py-2.5"
                >
                  FREE 06:00 IST BRIEF
                </button>
              )}
            </div>
          </section>

          {/* FOOTER */}
          <footer className="p-5 bg-white dark:bg-zinc-900">
            <p className="font-mono text-[10px] font-bold text-zinc-500 uppercase mb-3">
              🌐 GEOPOLITIC.IN GLOBAL INTELLIGENCE BUREAUS
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {[
                ["NEW DELHI", "Indian Ocean & Quad Indo-Pacific"],
                ["WASHINGTON", "Defense & Congressional Strategy"],
                ["BRUSSELS", "NATO & European Defence Union"],
                ["LONDON", "Maritime Chokepoints & Sanctions"],
                ["TAIPEI", "Semiconductors & Cross-Strait Risk"],
                ["GENEVA", "Monetary Systems & Disarmament"]
              ].map(([city, desc]) => (
                <div key={city} className="border-l-2 border-red-600 pl-2.5">
                  <p className="font-mono text-xs font-bold">{city}</p>

                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {desc}
                  </p>
                </div>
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
                An independent Indian geopolitical intelligence portal delivering automated strategic synthesis, defense telemetry, and 60-word briefs.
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
                    onClick={() => handleAuth("login")}
                    className="flex-1 bg-zinc-950 text-white py-2 font-bold"
                  >
                    LOGIN
                  </button>

                  <button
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

                <button
                  onClick={startRazorpay}
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-mono text-xs font-bold py-3"
                >
                  PAY ₹199/MO VIA RAZORPAY (UPI / CARD)
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
