"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error("[GEOPOLITIC.IN] Global error boundary caught:", error?.message || error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-[#F8F8F7] text-[#111111] font-sans antialiased">
        <div className="min-h-screen flex items-center justify-center px-4 py-12">
          <div className="max-w-lg w-full bg-white border border-[#E5E7EB] p-6 sm:p-8 shadow-sm">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C81E1E] mb-2">
              GEOPOLITIC.IN · SERVICE RECOVERY
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-extrabold text-[#111111] leading-tight mb-3">
              Temporary page loading interruption
            </h1>
            <p className="text-[14px] leading-relaxed text-[#4B5563] mb-6">
              The live portal encountered a temporary network or rendering error. Retry below or return to the homepage.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => reset?.()}
                className="px-4 py-2 bg-[#111111] hover:bg-[#C81E1E] text-white font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
              >
                Retry Page
              </button>
              <a
                href="/"
                className="px-4 py-2 bg-[#F8F8F7] hover:border-[#111111] border border-[#E5E7EB] text-[#111111] font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
              >
                Return Home
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
