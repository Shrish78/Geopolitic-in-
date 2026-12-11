import Link from "next/link";
import { Home } from "lucide-react";
import SubscriptionModal from "../components/SubscriptionModal";
import GeopoliticBrand from "../components/GeopoliticBrand";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://geopolitic.in").replace(/\/+$/, "");

export const metadata = {
  title: "Intelligence Plans (Free, Pro & Elite) — GEOPOLITIC.IN",
  description:
    "Explore GEOPOLITIC.IN Free, Pro, and Elite intelligence subscriptions. BEYOND THE HEADLINES. INTO THE INTELLIGENCE.",
  openGraph: {
    title: "GEOPOLITIC.IN — Intelligence Plans",
    description:
      "Compare Free, Pro, and Elite geopolitical intelligence tiers. BEYOND THE HEADLINES. INTO THE INTELLIGENCE.",
    type: "website",
    url: `${SITE_URL}/pricing`,
    images: [
      {
        url: `${SITE_URL}/og-geopolitic-v2.png?v=202612`,
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "GEOPOLITIC.IN Intelligence Plans"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "GEOPOLITIC.IN — Intelligence Plans",
    description:
      "Compare Free, Pro, and Elite geopolitical intelligence tiers. BEYOND THE HEADLINES. INTO THE INTELLIGENCE.",
    images: [`${SITE_URL}/og-geopolitic-v2.png?v=202612`]
  }
};

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#F8F8F7] text-[#111111]">
      <div className="max-w-6xl mx-auto bg-white border-x border-[#E5E7EB] min-h-screen shadow-sm">
        <header className="px-4 sm:px-6 py-3.5 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-md sticky top-0 z-30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/"
                className="h-9 px-2.5 shrink-0 rounded-md bg-[#F8F8F7] border border-[#E5E7EB] hover:border-[#111111] inline-flex items-center justify-center gap-1.5 text-[#111111] font-mono text-[11px] font-semibold transition-colors whitespace-nowrap"
                aria-label="Go to GEOPOLITIC.IN Home"
              >
                <Home size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Home</span>
              </Link>
              <Link href="/" className="min-w-0 focus-visible:outline-none">
                <GeopoliticBrand size="sm" showTagline taglineClassName="hidden sm:block" />
              </Link>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/intelligence"
                className="px-3 py-1.5 rounded-md bg-[#F8F8F7] border border-[#E5E7EB] hover:border-[#111111] font-mono text-[11px] font-semibold text-[#111111] transition-colors whitespace-nowrap"
              >
                Intelligence Suite
              </Link>
              <Link
                href="/"
                className="px-3 py-1.5 rounded-md bg-[#111111] hover:bg-[#C81E1E] font-mono text-[11px] font-bold text-white transition-colors whitespace-nowrap"
              >
                Live Portal
              </Link>
            </div>
          </div>
        </header>

        <main className="px-4 sm:px-6 py-8">
          <div className="rounded-lg border border-[#E5E7EB] bg-white overflow-hidden shadow-sm">
            <SubscriptionModal isFullPage isOpen />
          </div>
        </main>
      </div>
    </div>
  );
}
