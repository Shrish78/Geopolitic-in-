import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
    <div className="dark min-h-screen bg-[#0B1524] text-[#F1F0EB]">
      <div className="max-w-6xl mx-auto bg-[#0B1524] border-x border-[#293B50] min-h-screen shadow-sm">
        <header className="px-4 sm:px-6 py-3.5 border-b border-[#293B50] bg-[#0B1524]/95 backdrop-blur-md sticky top-0 z-30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link
                href="/"
                className="w-9 h-9 shrink-0 rounded-md bg-[#132238] border border-[#293B50] hover:border-[#E6BD72] flex items-center justify-center text-[#F1F0EB] transition-colors"
                aria-label="Back to GEOPOLITIC.IN"
              >
                <ArrowLeft size={16} />
              </Link>
              <Link href="/" className="min-w-0 focus-visible:outline-none">
                <GeopoliticBrand size="sm" showTagline taglineClassName="hidden sm:block" forceDark />
              </Link>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/intelligence"
                className="px-3 py-1.5 rounded-md bg-[#132238] border border-[#293B50] hover:border-[#E6BD72] font-mono text-[11px] font-semibold text-[#F1F0EB] transition-colors whitespace-nowrap"
              >
                Intelligence Suite
              </Link>
              <Link
                href="/"
                className="px-3 py-1.5 rounded-md bg-[#E6BD72] hover:bg-[#F1D293] font-mono text-[11px] font-bold text-[#0B1524] transition-colors whitespace-nowrap"
              >
                Live Portal
              </Link>
            </div>
          </div>
        </header>

        <main className="px-4 sm:px-6 py-8">
          <div className="rounded-lg border border-[#293B50] bg-[#132238] overflow-hidden shadow-editorial">
            <SubscriptionModal isFullPage isOpen />
          </div>
        </main>
      </div>
    </div>
  );
}
