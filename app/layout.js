import "./globals.css";

export const metadata = {
  title: "GEOPOLITICA — The World, Decoded",
  description: "Real-time AI-powered geopolitical intelligence and Inshorts-style global news briefs."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
