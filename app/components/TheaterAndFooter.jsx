"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { X, Globe2, Map as MapIcon } from "lucide-react";
import GeopoliticBrand from "./GeopoliticBrand";

const InteractiveIntelGlobe = dynamic(() => import("./InteractiveIntelGlobe"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-[#080E15] flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.18em] text-[#247C83]">
      INITIALIZING 3D INTELLIGENCE GLOBE...
    </div>
  )
});

export function TheaterCommandSection({
  mapSectionRef,
  hotspotFilter,
  setHotspotFilter,
  mapCountryPins = [],
  visibleSpots = [],
  activeSpot,
  setActiveSpot,
  selectedCountry,
  onOpenCountryPopup,
  articles = [],
  countryCounts = {}
}) {
  const [viewMode, setViewMode] = useState("globe"); // "globe" | "map"
  const [globeReady, setGlobeReady] = useState(false);
  const localViewportRef = useRef(null);

  // Lazy-mount the 3D globe ONLY when the user scrolls near Theater Command (zero initial page load cost)
  useEffect(() => {
    if (globeReady) return;
    const node = localViewportRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setGlobeReady(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setGlobeReady(true);
          obs.disconnect();
        }
      },
      { rootMargin: "260px 0px" }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [globeReady]);

  return (
    <section
      ref={mapSectionRef}
      id="theater-command"
      className="px-4 sm:px-6 lg:px-8 py-8 border-b-2 border-[#111111] dark:border-[#247C83]/50 bg-[#F8F8F7] dark:bg-[#101923] scroll-mt-16"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5 pb-3 border-b border-[#111111] dark:border-[#247C83]">
        <div>
          <p className="font-mono text-[10px] font-bold text-[#C81E1E] dark:text-[#E99A38] uppercase tracking-[0.18em] mb-1 inline-flex items-center gap-2">
            <span className="w-2 h-2 bg-[#C81E1E]" aria-hidden="true" />
            GLOBAL THEATER COMMAND
          </p>
          <h3 className="font-serif text-2xl sm:text-3xl font-extrabold text-[#111111] dark:text-[#F3F2ED]">
            Interactive World Map &amp; Strategic Flashpoints
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === "globe" ? "map" : "globe"))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border font-semibold transition-colors bg-[#101923] dark:bg-[#080E15] text-[#E99A38] border-[#247C83] hover:border-[#E99A38]"
            aria-label={viewMode === "globe" ? "Switch to 2D tactical map" : "Switch to 3D intelligence globe"}
          >
            {viewMode === "globe" ? (
              <>
                <MapIcon size={12} aria-hidden="true" />
                <span>2D Map</span>
              </>
            ) : (
              <>
                <Globe2 size={12} aria-hidden="true" />
                <span>3D Globe</span>
              </>
            )}
          </button>

          {["All", "Countries", "Chokepoints", "Frontlines"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setHotspotFilter(tab);
                if (tab === "Chokepoints" || tab === "Frontlines") {
                  setViewMode("map");
                }
              }}
              className={`px-3 py-1.5 border font-semibold transition-colors ${
                hotspotFilter === tab
                  ? "bg-[#111111] dark:bg-[#E99A38] text-white dark:text-[#080E15] border-[#111111] dark:border-[#E99A38]"
                  : "bg-white dark:bg-[#12313A] text-[#374151] dark:text-[#F3F2ED] border-[#D1D5DB] dark:border-[#247C83] hover:border-[#111111] dark:hover:border-[#E99A38]"
              }`}
            >
              {tab === "All"
                ? "All Layers"
                : tab === "Countries"
                  ? `Countries (${mapCountryPins.length})`
                  : tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div
          ref={localViewportRef}
          className="lg:col-span-8 relative w-full h-72 sm:h-80 lg:h-[360px] bg-[#080E15] border border-[#111111] dark:border-[#247C83] overflow-hidden"
        >
          {viewMode === "globe" ? (
            globeReady ? (
              <InteractiveIntelGlobe
                mapCountryPins={mapCountryPins}
                articles={articles}
                countryCounts={countryCounts}
                selectedCountry={selectedCountry}
                hotspotFilter={hotspotFilter}
                onSelectCountry={onOpenCountryPopup}
              />
            ) : (
              <div className="w-full h-full bg-[#080E15] flex items-center justify-center font-mono text-[10px] uppercase tracking-[0.18em] text-[#247C83]">
                LOADING GLOBAL INTELLIGENCE GLOBE...
              </div>
            )
          ) : (
            <>
              <div
                className="absolute inset-0 opacity-30 pointer-events-none"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, #12313A 1px, transparent 1px), linear-gradient(to bottom, #12313A 1px, transparent 1px)",
                  backgroundSize: "28px 28px"
                }}
              />

              <svg
                viewBox="0 0 1000 500"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full text-[#12313A] pointer-events-none"
              >
                <path fill="currentColor" stroke="#247C83" strokeWidth="1" d="M75,85 L175,65 L285,80 L300,145 L255,215 L195,245 L170,275 L130,240 L105,175 L70,135 Z" />
                <path fill="currentColor" stroke="#247C83" strokeWidth="1" d="M255,275 L325,280 L375,335 L350,415 L305,465 L275,445 L265,365 L240,315 Z" />
                <path fill="currentColor" stroke="#247C83" strokeWidth="1" d="M445,105 L535,95 L575,130 L565,185 L515,200 L460,195 L440,155 Z" />
                <path fill="currentColor" stroke="#247C83" strokeWidth="1" d="M455,215 L555,215 L605,275 L575,375 L525,420 L485,390 L465,310 L435,260 Z" />
                <path fill="currentColor" stroke="#247C83" strokeWidth="1" d="M560,80 L765,75 L885,115 L895,185 L840,245 L775,275 L710,305 L665,280 L635,235 L580,225 L560,170 Z" />
                <path fill="currentColor" stroke="#247C83" strokeWidth="1" d="M745,295 L825,305 L845,330 L775,335 L735,315 Z" />
                <path fill="currentColor" stroke="#247C83" strokeWidth="1" d="M780,350 L870,345 L895,405 L855,445 L785,430 L765,390 Z" />
              </svg>

              {(hotspotFilter === "All" || hotspotFilter === "Countries") &&
                mapCountryPins.map((pin) => {
                  const isActiveCountry = selectedCountry === pin.name;
                  return (
                    <button
                      key={pin.code}
                      type="button"
                      onClick={(e) => onOpenCountryPopup?.(pin.name, e)}
                      style={{
                        left: `${pin.mapPos.x}%`,
                        top: `${pin.mapPos.y}%`
                      }}
                      title={`${pin.name} — Click for Country Intelligence, Latest News, or Profile`}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[9px] font-semibold border transition-all duration-150 hover:scale-105 hover:z-30 cursor-pointer ${
                        isActiveCountry
                          ? "bg-[#E99A38] text-[#080E15] border-[#E99A38] z-20"
                          : "bg-[#101923]/95 text-[#F3F2ED] border-[#247C83] hover:border-[#E99A38] hover:text-[#F2A64A]"
                      }`}
                    >
                      <span className="leading-none">{pin.flag}</span>
                      <span className="whitespace-nowrap">
                        {hotspotFilter === "Countries" ? pin.name : pin.iso2}
                      </span>
                    </button>
                  );
                })}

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
                      className={`w-3 h-3 rounded-full relative border-2 border-[#080E15] ${
                        activeSpot.id === spot.id ? "bg-[#DC2626]" : "bg-[#E99A38]"
                      }`}
                    />
                    <span
                      className={`font-mono text-[9px] font-semibold px-1.5 py-0.5 border whitespace-nowrap ${
                        activeSpot.id === spot.id
                          ? "bg-[#C81E1E] text-white border-[#C81E1E]"
                          : "bg-[#080E15]/90 text-[#F3F2ED] border-[#247C83]"
                      }`}
                    >
                      {spot.name.split("&")[0]}
                    </span>
                  </button>
                ))}
            </>
          )}
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#12313A]/70 border border-[#E5E7EB] dark:border-[#247C83] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="font-mono text-[10px] font-bold text-[#525252] dark:text-[#AAB6C0] uppercase tracking-[0.14em]">
                THEATER REPORT
              </span>
              <span className="font-mono text-[10px] font-bold text-[#C81E1E] dark:text-[#E99A38] uppercase tracking-wider">
                {activeSpot.status}
              </span>
            </div>

            <h4 className="font-serif text-xl font-extrabold text-[#111111] dark:text-[#F3F2ED] mb-2">
              {activeSpot.name}
            </h4>

            <p className="text-[13px] text-[#374151] dark:text-[#AAB6C0] leading-relaxed mb-4">
              {activeSpot.importance}
            </p>

            <div className="flex flex-wrap gap-1.5 mb-4">
              {activeSpot.parties.map((party) => (
                <button
                  key={party.label}
                  type="button"
                  onClick={(e) => onOpenCountryPopup?.(party.country, e)}
                  className="font-mono text-[10px] bg-[#F8F8F7] dark:bg-[#101923] hover:border-[#111111] dark:hover:border-[#E99A38] text-[#111111] dark:text-[#F3F2ED] border border-[#D1D5DB] dark:border-[#247C83] px-2.5 py-1 transition-colors cursor-pointer"
                >
                  {party.label} ↗
                </button>
              ))}
            </div>

            <div className="bg-[#F8F8F7] dark:bg-[#080E15] border-l-2 border-[#C81E1E] dark:border-[#E99A38] p-3.5">
              <p className="font-mono text-[10px] font-bold text-[#C81E1E] dark:text-[#E99A38] uppercase tracking-wider mb-1">
                MONITORED ACTIVITY
              </p>
              <p className="text-xs text-[#374151] dark:text-[#AAB6C0] leading-relaxed">
                {activeSpot.incident}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => onOpenCountryPopup?.(activeSpot.country, e)}
            className="mt-4 pt-3.5 border-t border-[#E5E7EB] dark:border-[#247C83] text-left font-mono text-xs font-bold text-[#C81E1E] dark:text-[#E99A38] hover:underline"
          >
            Open {activeSpot.country} Intelligence &amp; News →
          </button>
        </div>
      </div>
    </section>
  );
}

export function EditorialFooter({ bureaus = [], onOpenCountryPopup, onOpenInfoModal }) {
  return (
    <footer className="px-4 sm:px-6 lg:px-8 py-8 bg-white dark:bg-[#080E15]">
      <p className="font-mono text-[10px] font-bold text-[#C81E1E] dark:text-[#E99A38] uppercase tracking-[0.18em] mb-4 inline-flex items-center gap-2">
        <span className="w-2 h-2 bg-[#C81E1E]" aria-hidden="true" />
        GEOPOLITIC.IN GLOBAL INTELLIGENCE BUREAUS
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 mb-8">
        {bureaus.map((bureau) => (
          <button
            key={bureau.city}
            type="button"
            onClick={(e) => onOpenCountryPopup?.(bureau.country, e)}
            className="p-3.5 border border-[#E5E7EB] dark:border-[#12313A] bg-[#F8F8F7]/60 dark:bg-[#101923] text-left hover:border-[#111111] dark:hover:border-[#E99A38] transition-colors cursor-pointer group"
          >
            <p className="font-mono text-xs font-bold flex items-center justify-between text-[#111111] dark:text-[#F3F2ED]">
              <span>{bureau.city}</span>
              <span className="text-[11px] text-[#525252] dark:text-[#247C83] group-hover:text-[#C81E1E] dark:group-hover:text-[#E99A38]">
                →
              </span>
            </p>
            <p className="text-[11.5px] text-[#525252] dark:text-[#AAB6C0] mt-1">{bureau.desc}</p>
          </button>
        ))}
      </div>

      <div className="pt-6 border-t-2 border-[#111111] dark:border-[#247C83] flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <GeopoliticBrand as="h2" size="lg" showTagline className="mb-3" />
          <p className="text-xs text-[#374151] dark:text-[#AAB6C0] leading-relaxed max-w-xl">
            An independent international geopolitical intelligence platform delivering live global reporting, fast country intelligence hubs, risk monitoring, defence tracking, and competitive exam geopolitics briefs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] text-[#374151] dark:text-[#AAB6C0]">
          <Link href="/intelligence" className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            Intelligence Suite
          </Link>
          <Link href="/pricing" className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            Plans
          </Link>
          <Link href="/exam-essentials" className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            Exam Essentials
          </Link>
          <button type="button" onClick={() => onOpenInfoModal?.("about")} className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            About Us
          </button>
          <button type="button" onClick={() => onOpenInfoModal?.("contact")} className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            Contact
          </button>
          <button type="button" onClick={() => onOpenInfoModal?.("privacy")} className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            Privacy
          </button>
          <button type="button" onClick={() => onOpenInfoModal?.("terms")} className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            Terms
          </button>
          <button type="button" onClick={() => onOpenInfoModal?.("editorial")} className="hover:text-[#C81E1E] dark:hover:text-[#E99A38] transition-colors">
            Editorial Policy
          </button>
        </div>
      </div>

      <p className="font-mono text-[10px] text-[#525252] dark:text-[#AAB6C0] mt-5 pt-4 border-t border-[#E5E7EB] dark:border-[#12313A]">
        © {new Date().getFullYear()} GEOPOLITIC.IN. All rights reserved.
      </p>
    </footer>
  );
}

export function PortalModals({
  showAuthModal,
  setShowAuthModal,
  email,
  setEmail,
  password,
  setPassword,
  authMsg,
  handleAuth,
  infoModal,
  setInfoModal,
  contactName,
  setContactName,
  contactEmail,
  setContactEmail,
  contactMessage,
  setContactMessage,
  contactSubmitted,
  setContactSubmitted
}) {
  return (
    <>
      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="geo-modal-enter bg-white dark:bg-[#101923] text-[#111111] dark:text-[#F3F2ED] border-2 border-[#111111] dark:border-[#247C83] p-6 max-w-sm w-full shadow-editorial">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-[#E5E7EB] dark:border-[#12313A]">
              <h3 className="font-serif text-xl font-bold">GEOPOLITIC.IN Access</h3>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="p-1.5 text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED]"
                aria-label="Close sign in dialog"
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mb-2.5 px-3 py-2.5 text-xs font-mono bg-[#F8F8F7] dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] focus:outline-none focus:border-[#111111] dark:focus:border-[#E99A38]"
            />

            <input
              type="password"
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mb-3.5 px-3 py-2.5 text-xs font-mono bg-[#F8F8F7] dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] focus:outline-none focus:border-[#111111] dark:focus:border-[#E99A38]"
            />

            {authMsg && <p className="text-xs text-[#C81E1E] dark:text-[#E99A38] mb-3">{authMsg}</p>}

            <div className="flex gap-2.5 font-mono text-xs">
              <button
                type="button"
                onClick={() => handleAuth("login")}
                className="flex-1 bg-[#111111] dark:bg-[#E99A38] hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A] text-white dark:text-[#080E15] py-2.5 font-bold"
              >
                LOGIN
              </button>
              <button
                type="button"
                onClick={() => handleAuth("signup")}
                className="flex-1 border border-[#111111] dark:border-[#247C83] hover:border-[#C81E1E] dark:hover:border-[#E99A38] py-2.5 font-semibold"
              >
                SIGN UP
              </button>
            </div>
          </div>
        </div>
      )}

      {infoModal && (
        <div
          onClick={() => setInfoModal(null)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="geo-modal-enter bg-white dark:bg-[#101923] text-[#111111] dark:text-[#F3F2ED] border-2 border-[#111111] dark:border-[#247C83] p-6 max-w-md w-full shadow-editorial"
          >
            <div className="flex items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-[#E5E7EB] dark:border-[#12313A]">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#C81E1E] dark:text-[#E99A38] uppercase">
                  GEOPOLITIC.IN · PLATFORM DESK
                </p>
                <h3 className="font-serif text-xl font-bold mt-0.5">
                  {infoModal === "about"
                    ? "About Geopolitic.in"
                    : infoModal === "contact"
                      ? "Contact Editorial Desk"
                      : infoModal === "terms"
                        ? "Terms & Conditions"
                        : infoModal === "editorial"
                          ? "Editorial Policy"
                          : "Privacy Policy"}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="Close modal"
                className="w-8 h-8 flex items-center justify-center text-[#525252] dark:text-[#AAB6C0] hover:text-[#111111] dark:hover:text-[#F3F2ED] border border-[#E5E7EB] dark:border-[#12313A]"
              >
                <X size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {infoModal === "about" && (
              <div className="space-y-3 text-xs text-[#374151] dark:text-[#AAB6C0] leading-relaxed">
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">GEOPOLITIC.IN</strong> is an independent global geopolitical intelligence publication tracking international relations, conflicts, defence developments, sanctions, elections, and macroeconomic shifts in real time.
                </p>
                <p>
                  Every report on GEOPOLITIC.IN opens directly on our own domain with structured factual briefings, geopolitical context, and transparent source references at the bottom of each article.
                </p>
                <div className="pt-2.5 border-t border-[#E5E7EB] dark:border-[#12313A] flex items-center justify-between font-mono text-[10px] text-[#C81E1E] dark:text-[#E99A38] font-bold">
                  <span>BEYOND THE HEADLINES. INTO THE INTELLIGENCE.</span>
                  <span>5-MIN WIRE</span>
                </div>
              </div>
            )}

            {infoModal === "contact" && (
              <div className="space-y-3 text-xs text-[#374151] dark:text-[#AAB6C0]">
                <p className="leading-relaxed">
                  Reach our editorial, licensing, or acquisition desk directly at{" "}
                  <a
                    href="mailto:geopolitics.csv.business@gmail.com"
                    className="text-[#C81E1E] dark:text-[#E99A38] underline font-medium"
                  >
                    geopolitics.csv.business@gmail.com
                  </a>{" "}
                  or submit a dispatch note below.
                </p>

                {contactSubmitted ? (
                  <div className="p-3 bg-[#F8F8F7] dark:bg-[#12313A] border border-[#111111] dark:border-[#E99A38] text-[#111111] dark:text-[#E99A38] font-mono text-[11px]">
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
                      className="w-full px-3 py-2 bg-[#F8F8F7] dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] focus:border-[#111111] dark:focus:border-[#E99A38] focus:outline-none text-xs"
                    />
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Email address"
                      className="w-full px-3 py-2 bg-[#F8F8F7] dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] focus:border-[#111111] dark:focus:border-[#E99A38] focus:outline-none text-xs"
                    />
                    <textarea
                      required
                      rows={3}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Editorial feedback, data inquiry, or partnership message..."
                      className="w-full px-3 py-2 bg-[#F8F8F7] dark:bg-[#080E15] border border-[#D1D5DB] dark:border-[#247C83] focus:border-[#111111] dark:focus:border-[#E99A38] focus:outline-none text-xs resize-none"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-[#111111] dark:bg-[#E99A38] hover:bg-[#C81E1E] dark:hover:bg-[#F2A64A] text-white dark:text-[#080E15] font-mono text-xs font-bold tracking-wide transition-colors"
                    >
                      SEND MESSAGE
                    </button>
                  </form>
                )}
              </div>
            )}

            {infoModal === "privacy" && (
              <div className="space-y-3 text-xs text-[#374151] dark:text-[#AAB6C0] leading-relaxed">
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">Data Minimization:</strong> GEOPOLITIC.IN collects only the email address you choose to provide when creating an optional account. Bookmarks and exam quiz scores are stored locally in your browser.
                </p>
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">Reference Links:</strong> Every GEOPOLITIC.IN article includes transparent source references at the bottom of the report. Opening an external reference is governed by that publisher&apos;s privacy policy.
                </p>
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">Payment Security:</strong> Optional PRO subscriptions are processed exclusively through the site owner&apos;s configured payment gateway; card or UPI credentials are never stored on GEOPOLITIC.IN servers.
                </p>
              </div>
            )}

            {infoModal === "terms" && (
              <div className="space-y-3 text-xs text-[#374151] dark:text-[#AAB6C0] leading-relaxed">
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">Informational Purpose:</strong> Reports, timelines, and country intelligence briefs published on GEOPOLITIC.IN are provided for informational, educational, and strategic analysis purposes only.
                </p>
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">Intellectual Property:</strong> Original summaries, structure, and analytical synthesis on GEOPOLITIC.IN belong to GEOPOLITIC.IN. Third-party reference sources remain the intellectual property of their respective publishers.
                </p>
              </div>
            )}

            {infoModal === "editorial" && (
              <div className="space-y-3 text-xs text-[#374151] dark:text-[#AAB6C0] leading-relaxed">
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">Fact-First Synthesis:</strong> GEOPOLITIC.IN produces original summaries grounded strictly in verified international reporting without copying copyrighted third-party full text or fabricating quotes or statistics.
                </p>
                <p>
                  <strong className="text-[#111111] dark:text-[#F3F2ED]">Reporting vs. Analysis:</strong> Every article clearly separates verified factual reporting from AI-assisted geopolitical analysis and includes transparent source references at the bottom of each page.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
