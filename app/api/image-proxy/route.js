import { NextResponse } from "next/server";

const ALLOWED_PROXY_HOSTS = {
  "c.ndtvimg.com": "https://www.ndtv.com/",
  "i.ndtvimg.com": "https://www.ndtv.com/",
  "images.euronews.com": "https://www.euronews.com/",
  "static.euronews.com": "https://www.euronews.com/",
  "ichef.bbci.co.uk": "https://www.bbc.com/",
  "i.guim.co.uk": "https://www.theguardian.com/",
  "www.hindustantimes.com": "https://www.hindustantimes.com/",
  "images.hindustantimes.com": "https://www.hindustantimes.com/",
  "th-i.thgim.com": "https://www.thehindu.com/",
  "www.aljazeera.com": "https://www.aljazeera.com/",
  "timesofindia.indiatimes.com": "https://timesofindia.indiatimes.com/",
  "static.toiimg.com": "https://timesofindia.indiatimes.com/",
  "images.indianexpress.com": "https://indianexpress.com/",
  "image.cnbcfm.com": "https://www.cnbc.com/",
  "i.dawn.com": "https://www.dawn.com/",
  "live-production.wcms.abc-cdn.net.au": "https://www.abc.net.au/",
  "idsb.tmgrup.com.tr": "https://www.dailysabah.com/",
  "static01.nyt.com": "https://www.nytimes.com/",
  "media.npr.org": "https://www.npr.org/",
  "npr.brightspotcdn.com": "https://www.npr.org/",
  "s.france24.com": "https://www.france24.com/",
  "static.dw.com": "https://www.dw.com/"
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawUrl = searchParams.get("url");

    if (!rawUrl || rawUrl.length > 1000) {
      return NextResponse.json({ error: "Invalid image URL" }, { status: 400 });
    }

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return NextResponse.json({ error: "Malformed image URL" }, { status: 400 });
    }

    const host = parsed.hostname.toLowerCase();
    const referer = ALLOWED_PROXY_HOSTS[host];

    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      (parsed.port && parsed.port !== "443") ||
      !referer
    ) {
      return NextResponse.json({ error: "Host not allowed" }, { status: 403 });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    let upstream;
    try {
      upstream = await fetch(parsed.toString(), {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "image/*",
          Referer: referer
        }
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!upstream.ok) {
      return new NextResponse(null, { status: upstream.status === 404 ? 404 : 502 });
    }

    const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("image/")) {
      return NextResponse.json({ error: "Upstream did not return an image" }, { status: 502 });
    }

    const contentLength = Number(upstream.headers.get("content-length") || 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Image too large" }, { status: 413 });
    }

    const buffer = await upstream.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Invalid image payload" }, { status: 502 });
    }

    // Normalize content-type cleanly (some CDNs return comma-separated values)
    const imageMimeMatch = contentType.match(/image\/[a-z0-9.+-]+/i);
    const cleanMime = imageMimeMatch ? imageMimeMatch[0] : "image/jpeg";

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": cleanMime,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
