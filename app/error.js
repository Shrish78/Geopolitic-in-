"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home, RefreshCw } from "lucide-react";

export default function AppError({ error, reset }) {
  useEffect(() => {
    console.error("[GEOPOLITIC.IN] Route error boundary caught:", error?.message || error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#F8F8F7] text-[#111111] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white border border-[#E5E7EB] p-6 sm:p-8 shadow-sm">
        <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#C81E1E] mb-2">
          GEOPOLITIC.IN · LIVE WIRE RECOVERY
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl font-extrabold text-[#111111] leading-tight mb-3">
          This dispatch could not load right now
        </h1>
        <p className="text-[14px] leading-relaxed text-[#4B5563] mb-6">
          A temporary connection interruption prevented this page from finishing. You can retry loading it immediately or return to the live front page.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => reset?.()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#111111] hover:bg-[#C81E1E] text-white font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
          >
            <RefreshCw size={13} strokeWidth={1.9} aria-hidden="true" />
            <span>Retry Page</span>
          </button>

          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#F8F8F7] hover:border-[#111111] border border-[#E5E7EB] text-[#111111] font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
          >
            <Home size={13} strokeWidth={1.9} aria-hidden="true" />
            <span>Return Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
