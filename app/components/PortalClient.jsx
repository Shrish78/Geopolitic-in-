"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const HOTSPOTS = [
  {
    id: "taiwan",
    name: "Taiwan Strait & First Island Chain",
    status: "CRITICAL ALERT",
    type: "Chokepoints",
    x: 79,
    y: 53,
    importance: "Controls 48% of global container traffic and 90% of critical advanced semiconductor fabrication.",
    parties: ["China (PLA Navy/Air Force)", "United States (7th Fleet)"],
    incident: "Carrier Strike Group transit coupled with anti-submarine drills in northern waters."
  },
  {
    id: "lac",
    name: "Indo-Pacific & Himalayan LAC Sector",
    status: "STRATEGIC WATCH",
    type: "Frontlines",
    x: 71,
    y: 49,
    importance: "High-altitude deterrence perimeter and primary Indian Ocean maritime energy corridor.",
    parties: ["Indian Armed Forces", "PLA Western Theater Command"],
    incident: "Continuous ISR satellite overflights and forward logistics airfield expansion."
  },
  {
    id: "hormuz",
    name: "Strait of Hormuz & Persian Gulf",
    status: "ELEVATED TENSION",
    type: "Chokepoints",
    x: 61,
    y: 52,
    importance: "Primary energy artery carrying 21% of global petroleum liquids consumption.",
    parties: ["IRGC Naval Forces", "Combined Maritime Forces"],
    incident: "Heightened fast-attack craft shadowing along commercial tanker transit lanes."
  },
  {
    id: "redsea",
    name: "Bab el-Mandeb & Red Sea Corridor",
    status: "CRITICAL ALERT",
    type: "Chokepoints",
    x: 56,
    y: 58,
    importance: "Handles 12% of global seaborne trade and 30% of container volume between Asia and Europe.",
    parties: ["Coalition Naval Task Force", "Regional Missile Units"],
    incident: "Multi-layered naval air-defense interception reported along southern transit lane."
  },
  {
    id: "easteurope",
    name: "Eastern European Deterrent Perimeter",
    status: "CRITICAL ALERT",
    type: "Frontlines",
    x: 53,
    y: 34,
    importance: "Primary continental land frontier and NATO eastern air-policing zone.",
    parties: ["NATO Allied Command", "Russian Western Military District"],
    incident: "Electronic warfare GPS jamming and long-range reconnaissance drone surges."
  }
];

export default function PortalClient({ articles }) {
  const router = useRouter();
  const [clock, setClock] = useState("");
  const [countdown, setCountdown] = useState(180);
  const [darkMode, setDarkMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [selectedTheater, setSelectedTheater] = useState("ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [hotspotFilter, setHotspotFilter] = useState("All");
  const [activeSpot, setActiveSpot] = useState(HOTSPOTS[0]);
  const [savedIds, setSavedIds] = useState([]);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour12: false });
      const dateStr = now
        .toLocaleDateString("en-GB", {
          timeZone: "Asia/Kolkata",
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric"
        })
        .toUpperCase();
      setClock(`${timeStr} IST · ${dateStr}`);
    };
    updateClock();

    const timer = setInterval(() => {
      updateClock();
      setCountdown((prev) => {
        if (prev <= 1) {
          router.refresh();
          return 180;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [router]);

  const toggleSave = (id) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const lead = articles[0];
  const filteredWire = articles.filter((a) => {
    const text = `${a.title || ""} ${a.summary || ""}`.toUpperCase();
    const catMatch =
      selectedCategory === "ALL" ||
      (selectedCategory === "SAVED" && savedIds.includes(a.id)) ||
      (a.category || "").toUpperCase() === selectedCategory;
    const theaterMatch = selectedTheater === "ALL" || text.includes(selectedTheater);
    const searchMatch = !searchQuery.trim() || text.includes(searchQuery.trim().toUpperCase());
    return catMatch && theaterMatch && searchMatch;
  });

  const visibleSpots = hotspotFilter === "All" ? HOTSPOTS : HOTSPOTS.filter((h) => h.type === hotspotFilter);
  const mins = String(Math.floor(countdown / 60)).padStart(2, "0");
  const secs = String(countdown % 60).padStart(2, "0");
  const waBase = ["https://api", "whatsapp", "com/send?text="].join(".");

  const highlightFirstWord = (text = "") => {
    const [first, ...rest] = text.split(" ");
    return (
      <>
        <span className="bg-yellow-300 text-zinc-950 px-1.5 py-0.5 mr-1.5">{first}</span>
        {rest.join(" ")}
      </>
    );
  };

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen bg-[#F6F5F0] dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 transition-colors">
        <div className="max-w-3xl mx-auto bg-white dark:bg-zinc-900 border-x border-zinc-200 dark:border-zinc-800 min-h-screen shadow-sm">
          
          <header className="px-4 pt-4 pb-3 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-40 bg-white/95 dark:bg-zinc-900/95 backdrop-blur">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                  GEOPOLITIC<span className="text-red-600">.IN</span>
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSearch(!showSearch)}
                  className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 font-mono text-xs hover:border-red-600"
                >
                  🔍
                </button>
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 font-mono text-xs hover:border-red-600"
                >
                  {darkMode ? "☀️" : "🌙"}
                </button>
                <Link
                  href="/brief-scroll"
                  className="bg-yellow-400 hover:bg-yellow-300 text-zinc-950 font-mono text-[11px] font-extrabold px-3 py-1.5 rounded-full border border-zinc-950 shadow-xs"
                >
                  ● BRIEF SCROLL
                </Link>
              </div>
            </div>

            {showSearch && (
              <div className="mt-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search country, missile, summit, sanctions..."
                  className="w-full px-3 py-2 text-xs font-mono bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:outline-none focus:border-red-600"
                />
              </div>
            )}

            <div className="mt-3 pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-red-600 font-semibold">🕒 {clock || "SYNCING TELEMETRY..."}</span>
              <span className="italic font-serif text-xs text-zinc-700 dark:text-zinc-300">THE WORLD, DECODED.</span>
            </div>
          </header>

          <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto font-mono text-[11px]">
            <span className="text-red-600 font-bold shrink-0">📍 THEATERS:</span>
            {["ALL", "UNITED STATES", "CHINA", "RUSSIA", "INDIA", "MIDDLE EAST"].map((t) => (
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

          <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <div className="flex items-center gap-3">
              <span>
                <span className="text-red-600 font-bold">■ USD/INR</span> 92.27 <span className="text-red-600">-0.28%</span>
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

          {lead && (
            <div className="px-4 py-2 bg-zinc-950 text-white flex items-center gap-2.5 overflow-hidden font-mono text-xs">
              <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 shrink-0">■ BREAKING</span>
              <p className="truncate">{lead.title}</p>
            </div>
          )}

          {lead && (
            <section className="p-4 border-b border-zinc-200 dark:border-zinc-800">
                          <div className="flex items-center justify-between font-mono text-[11px] mb-3">
                <span className="font-bold">
                  <span className="text-red-600 mr-1.5">■</span>LEAD INTERNATIONAL
                </span>
                <button
                  onClick={() => {
                    router.refresh();
                    setCountdown(180);
                  }}
                  className="text-zinc-500 dark:text-zinc-400 hover:text-red-600"
                >
                  AUTO-SYNC: <strong className="text-red-600">{mins}:{secs}</strong> ↻
                </button>
              </div>

              <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
                <div className="relative">
                  <img src={lead.image_url} alt={lead.title} className="w-full h-60 object-cover" />
                  <span className="absolute top-3 right-3 bg-white/95 text-zinc-950 font-mono text-[10px] font-bold px-2.5 py-1 border border-zinc-300">
                    EDITORIAL WIRE
                  </span>
                </div>
                <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 font-mono text-[10px] text-red-600 uppercase">
                  PHOTO: {lead.source_name || "ACCREDITED WIRE POOL"}
                </div>

                <div className="p-4">
                  <div className="font-mono text-[11px] uppercase mb-2 flex items-center gap-2">
                    <span className="text-red-600 font-bold">{lead.category || "WORLD"}</span>
                    <span className="text-zinc-400">·</span>
                    <span className="text-zinc-500">UNCLASSIFIED STRATEGIC</span>
                  </div>

                  <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight mb-3">
                    {highlightFirstWord(lead.title)}
                  </h2>

                  <p className="text-zinc-700 dark:text-zinc-300 text-sm leading-relaxed mb-4">{lead.summary}</p>

                  {Array.isArray(lead.takeaways) && lead.takeaways.length > 0 && (
                    <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5 mb-4">
                      <p className="font-mono text-[11px] font-bold text-red-600 uppercase mb-2">
                        ✦ INTELLIGENCE BRIEF
                      </p>
                      <ol className="space-y-1.5 text-xs text-zinc-800 dark:text-zinc-200">
                        {lead.takeaways.map((t, idx) => (
                          <li key={idx}>
                            <span className="font-mono font-bold text-red-600 mr-1.5">0{idx + 1}.</span>
                            {t}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800 font-mono text-xs">
                    <div className="flex items-center gap-3">
                      <span className="text-zinc-600 dark:text-zinc-400 font-semibold">{lead.source_name} · 3m read</span>
                      <button
                        onClick={() => toggleSave(lead.id)}
                        className="text-zinc-600 dark:text-zinc-300 hover:text-red-600 font-bold"
                      >
                        {savedIds.includes(lead.id) ? "★ Saved" : "☆ Save"}
                      </button>
                    </div>
                    <a
                      href={lead.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-red-600 font-bold hover:underline"
                    >
                      Read Full Story ↗
                    </a>
                  </div>
                </div>
              </div>
            </section>
          )}

          <section className="p-4 border-b border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-mono text-xs font-bold tracking-wider uppercase">
                <span className="text-red-600 mr-1.5">■</span>LATEST WIRE DISPATCHES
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

            <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-zinc-200 dark:border-zinc-800">
              {filteredWire.slice(1).map((item) => (
                <article key={item.id} className="py-4">
                  <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-red-600 font-bold">🕒 LIVE</span>
                      <span>|</span>
                      <span className="uppercase font-semibold">{item.source_name}</span>
                    </div>
                    <button onClick={() => toggleSave(item.id)} className="text-xs hover:text-red-600">
                      {savedIds.includes(item.id) ? "★" : "☆"}
                    </button>
                  </div>

                  <h4 className="font-serif text-lg font-bold leading-snug mb-1.5">
                    {highlightFirstWord(item.title)}
                  </h4>

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-2.5">{item.summary}</p>

                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 px-2 py-0.5 uppercase">
                      UNCLASSIFIED STRATEGIC · {item.category || "GLOBAL"}
                    </span>
                    <div className="flex items-center gap-3">
                      <a
                        href={`${waBase}${encodeURIComponent(item.title + " — Read on GEOPOLITIC.IN")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-600 dark:text-emerald-400 font-bold"
                      >
                        WhatsApp
                      </a>
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-red-600 font-bold hover:underline"
                      >
                        Source ↗
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60">
            <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-1">
              ((o)) GLOBAL THEATER COMMAND
            </p>
            <h3 className="font-serif text-2xl font-bold mb-1">
              Interactive Flashpoints &amp; Strategic Chokepoints
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-4">
              Real-time geostrategic telemetry covering maritime transit corridors, frontlines, and regional deterrent perimeters.
            </p>

            <div className="flex gap-2 mb-3 font-mono text-[11px]">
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
                  {tab === "All" ? `All Hotspots (${HOTSPOTS.length})` : tab}
                </button>
              ))}
            </div>

            <div className="relative w-full h-56 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 overflow-hidden mb-3">
              <div
                className="absolute inset-0 opacity-30"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #71717a 1px, transparent 1px), linear-gradient(to bottom, #71717a 1px, transparent 1px)",
                  backgroundSize: "24px 24px"
                }}
              />
              <div className="absolute top-2 left-2 font-mono text-[9px] text-zinc-500">
                GRID: 28.6139° N, 77.2090° E · ORBITAL TELEMETRY
              </div>

              {visibleSpots.map((spot) => (
                <button
                  key={spot.id}
                  onClick={() => setActiveSpot(spot)}
                                    style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1"
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full animate-ping absolute ${
                      activeSpot.id === spot.id ? "bg-red-600" : "bg-amber-500"
                    }`}
                  />
                  <span
                    className={`w-3.5 h-3.5 rounded-full relative border-2 border-white ${
                      activeSpot.id === spot.id ? "bg-red-600" : "bg-zinc-900"
                    }`}
                  />
                  <span className="bg-white/95 dark:bg-zinc-950/95 text-zinc-950 dark:text-white font-mono text-[9px] font-bold px-1.5 py-0.5 border border-zinc-300 dark:border-zinc-700 whitespace-nowrap">
                    {spot.name.split("&")[0]}
                  </span>
                </button>
              ))}

              <div className="absolute bottom-2 left-2 right-2 bg-white/90 dark:bg-zinc-950/90 px-2.5 py-1 border border-zinc-300 dark:border-zinc-700 font-mono text-[10px] text-zinc-600 dark:text-zinc-300">
                ⊕ Tap any pulsing radar node for live theater situation report
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-[10px] text-zinc-500 uppercase">THEATER SITUATION REPORT</span>
                <span className="font-mono text-[10px] font-bold text-red-600 border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950 px-2 py-0.5">
                  {activeSpot.status}
                </span>
              </div>
              <h4 className="font-serif text-xl font-bold mb-3">{activeSpot.name}</h4>

              <p className="font-mono text-[10px] text-zinc-500 uppercase mb-1">STRATEGIC IMPORTANCE</p>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 mb-3">{activeSpot.importance}</p>

              <p className="font-mono text-[10px] text-zinc-500 uppercase mb-1">KEY PARTIES ENGAGED</p>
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
                <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-1">LAST LOGGED INCIDENT</p>
                <p className="text-xs text-zinc-800 dark:text-zinc-200">{activeSpot.incident}</p>
              </div>
            </div>
          </section>

          <section className="p-4 border-b border-zinc-200 dark:border-zinc-800">
            <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-1">
              ◯ DEFENSE &amp; STRATEGIC AFFAIRS
            </p>
            <h3 className="font-serif text-2xl font-bold mb-1">Military &amp; Defense Intelligence</h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-4">
              Operational doctrine, carrier strike group rotations, procurement budgets, and theater logistics.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="border border-zinc-200 dark:border-zinc-800 p-3.5 bg-zinc-50/50 dark:bg-zinc-950">
                <p className="font-mono text-[10px] text-zinc-500 uppercase mb-1">GLOBAL MILITARY OUTLAYS</p>
                <p className="font-serif text-2xl font-bold">$2.44 Trillion</p>
                <p className="font-mono text-[11px] text-red-600 font-bold mt-1">+6.8% YoY</p>
              </div>
              <div className="border border-zinc-200 dark:border-zinc-800 p-3.5 bg-zinc-50/50 dark:bg-zinc-950">
                <p className="font-mono text-[10px] text-zinc-500 uppercase mb-1">ACTIVE CARRIER PATROLS</p>
                <p className="font-serif text-2xl font-bold">11 Strike Groups</p>
                <p className="font-mono text-[11px] text-red-600 font-bold mt-1">Indo-Pacific / Med</p>
              </div>
            </div>
          </section>

          <section className="p-5 border-b border-zinc-200 dark:border-zinc-800 text-center bg-zinc-50 dark:bg-zinc-950">
            <p className="font-mono text-[10px] font-bold text-red-600 uppercase mb-2">
              ■ GEOPOLITIC.IN EXECUTIVE BRIEF
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold mb-2">
              Strategic Clarity Before the Markets Open.
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mb-4">
              Join analysts, policy researchers, and market watchers receiving our daily 06:00 IST geopolitical synthesis.
            </p>

            {subscribed ? (
              <div className="border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                ✓ You are actively subscribed to the GEOPOLITIC.IN Strategic Briefing.
              </div>
            ) : (
              <button
                onClick={() => setSubscribed(true)}
                className="bg-zinc-950 dark:bg-red-600 text-white font-mono text-xs font-bold px-5 py-2.5 hover:bg-red-600 transition"
              >
                ACTIVATE 06:00 IST EXECUTIVE BRIEFING
              </button>
            )}
          </section>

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
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{desc}</p>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <h2 className="text-xl font-black tracking-tight mb-1">
                GEOPOLITIC<span className="text-red-600">.IN</span>
              </h2>
              <p className="italic font-serif text-xs text-zinc-600 dark:text-zinc-400 mb-2">THE WORLD, DECODED.</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                An independent Indian geopolitical intelligence portal delivering automated strategic synthesis, defense telemetry, and 60-word briefs.
              </p>
            </div>
          </footer>

        </div>
      </div>
    </div>
  );
}

