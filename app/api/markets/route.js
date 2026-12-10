import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MARKET_SYMBOLS = [
  { symbol: "BZ=F", label: "BRENT CRUDE", prefix: "$", decimals: 2 },
  { symbol: "GC=F", label: "GOLD", prefix: "$", decimals: 1 },
  { symbol: "^NSEI", label: "NIFTY 50", prefix: "", decimals: 1 },
  { symbol: "^BSESN", label: "SENSEX", prefix: "", decimals: 0 },
  { symbol: "^GSPC", label: "S&P 500", prefix: "", decimals: 1 },
  { symbol: "^FTSE", label: "FTSE 100", prefix: "", decimals: 1 },
  { symbol: "INR=X", label: "USD/INR", prefix: "₹", decimals: 2 }
];

const CACHE_TTL_MS = 5 * 60 * 1000; // 5-minute cache aligned with site wire cycle

function getMarketCache() {
  if (!globalThis.__geopoliticMarketCache) {
    globalThis.__geopoliticMarketCache = {
      quotes: [],
      updatedAt: null,
      fetchedAt: 0,
      inFlight: null
    };
  }
  return globalThis.__geopoliticMarketCache;
}

async function fetchYahooQuote(item) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      item.symbol
    )}?interval=1d&range=2d`;
    const res = await fetch(url, {
      signal: controller.signal,
      cache: "no-store",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GeopoliticInBot/2.0; +https://geopolitic.in)",
        Accept: "application/json"
      }
    });
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    const price = Number(meta.regularMarketPrice);
    const prevClose = Number(meta.chartPreviousClose ?? meta.previousClose);
    if (!Number.isFinite(price) || price <= 0) return null;

    const hasPrev = Number.isFinite(prevClose) && prevClose > 0;
    const change = hasPrev ? price - prevClose : 0;
    const changePct = hasPrev ? (change / prevClose) * 100 : 0;
    const formattedChange = `${changePct >= 0 ? "+" : ""}${changePct.toFixed(2)}%`;

    return {
      symbol: item.symbol,
      label: item.label,
      prefix: item.prefix,
      price,
      formattedPrice: `${item.prefix}${price.toLocaleString("en-US", {
        minimumFractionDigits: item.decimals,
        maximumFractionDigits: item.decimals
      })}`,
      change,
      changePct,
      changePercent: changePct,
      formattedChange,
      direction: change > 0.0001 ? "up" : change < -0.0001 ? "down" : "flat"
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const MARKET_CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
};

export async function GET() {
  const cache = getMarketCache();
  const now = Date.now();

  if (cache.quotes.length > 0 && now - cache.fetchedAt < CACHE_TTL_MS) {
    return NextResponse.json(
      {
        quotes: cache.quotes,
        updatedAt: cache.updatedAt,
        cached: true
      },
      { headers: MARKET_CACHE_HEADERS }
    );
  }

  if (!cache.inFlight) {
    cache.inFlight = Promise.all(MARKET_SYMBOLS.map((item) => fetchYahooQuote(item)))
      .then((results) => {
        const verifiedQuotes = results.filter(Boolean);
        if (verifiedQuotes.length > 0) {
          cache.quotes = verifiedQuotes;
          cache.updatedAt = new Date().toISOString();
          cache.fetchedAt = Date.now();
        }
        return cache.quotes;
      })
      .finally(() => {
        cache.inFlight = null;
      });
  }

  await cache.inFlight;

  return NextResponse.json(
    {
      quotes: cache.quotes,
      updatedAt: cache.updatedAt,
      cached: false
    },
    { headers: MARKET_CACHE_HEADERS }
  );
}
