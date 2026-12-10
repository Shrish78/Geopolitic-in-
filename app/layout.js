import { Playfair_Display, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import CinematicTransitionProvider from "./components/CinematicTransitionProvider";

const serif = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-serif",
  display: "swap"
});
const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap"
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap"
});

const SITE_URL =
  (process.env.NEXT_PUBLIC_SITE_URL || process.env.APP_URL || "https://geopolitic.in").replace(
    /\/+$/,
    ""
  );
const OG_IMAGE_URL = `${SITE_URL}/og-geopolitic-v2.png?v=202612`;

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "GEOPOLITIC.IN — Beyond the Headlines. Into the Intelligence.",
    template: "%s — GEOPOLITIC.IN"
  },
  description:
    "Beyond the Headlines. Into the Intelligence. Real-time multi-source geopolitical news, Country Intelligence hubs, global conflict tracking, defence briefings, and exam essentials.",
  keywords: [
    "geopolitics",
    "international relations",
    "global news",
    "defence intelligence",
    "conflict tracker",
    "country intelligence",
    "UPSC current affairs",
    "GEOPOLITIC.IN"
  ],
  alternates: {
    canonical: SITE_URL
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "GEOPOLITIC.IN",
    title: "GEOPOLITIC.IN — Beyond the Headlines. Into the Intelligence.",
    description:
      "Beyond the Headlines. Into the Intelligence. Real-time global geopolitical reporting, Country Intelligence hubs, conflict tracking, and strategic analysis.",
    images: [
      {
        url: OG_IMAGE_URL,
        secureUrl: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "GEOPOLITIC.IN — Beyond the Headlines. Into the Intelligence."
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "GEOPOLITIC.IN — Beyond the Headlines. Into the Intelligence.",
    description:
      "Beyond the Headlines. Into the Intelligence. Live multi-source geopolitical intelligence, Country Intelligence hubs, and conflict tracking.",
    images: [OG_IMAGE_URL]
  },
  robots: {
    index: true,
    follow: true
  }
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "NewsMediaOrganization",
  name: "GEOPOLITIC.IN",
  url: SITE_URL,
  slogan: "BEYOND THE HEADLINES. INTO THE INTELLIGENCE.",
  description:
    "Independent international geopolitical intelligence publication delivering live global reporting, Country Intelligence hubs, conflict tracking, and strategic analysis.",
  logo: OG_IMAGE_URL
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_JSON_LD) }}
        />
      </head>
      <body className="bg-white text-[#111111] font-sans antialiased selection:bg-[#FDE047]/65 selection:text-[#111111]">
        <CinematicTransitionProvider>{children}</CinematicTransitionProvider>
      </body>
    </html>
  );
}
