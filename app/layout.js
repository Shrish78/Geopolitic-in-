import { Playfair_Display, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const serif = Playfair_Display({ subsets: ["latin"], variable: "--font-serif" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata = {
  title: "GEOPOLITIC.IN — Global Strategic Intelligence & Live Wire",
  description: "AI-powered geopolitical intelligence, defense doctrine telemetry, maritime chokepoints, and 60-word strategic briefs."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body className="bg-[#F6F5F0] text-zinc-950 font-sans antialiased selection:bg-yellow-300">
        {children}
      </body>
    </html>
  );
}
