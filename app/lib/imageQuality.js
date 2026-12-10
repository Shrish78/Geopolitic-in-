/**
 * High-resolution image extraction, safe publisher CDN upgrading,
 * and responsive srcSet generation for GEOPOLITIC.IN.
 *
 * Strictly preserves signed URLs (e.g. Guardian `s=` HMAC tokens) and
 * provides original-URL fallback compatibility so no image ever breaks.
 */

const LOW_VALUE_IMAGE_PATTERNS = [
  /1x1/i,
  /pixel\.(gif|png|jpg)/i,
  /spacer\.(gif|png)/i,
  /blank\.(gif|png)/i,
  /favicon/i,
  /sprite/i,
  /gravatar\.com/i,
  /doubleclick\.net/i,
  /google-analytics\.com/i,
  /scorecardresearch\.com/i,
  /feeds\.feedburner\.com\/~r\//i,
  /\/(icon|icons|avatar|avatars|badge|emoji)\//i,
  /\.ico(\?|$)/i,
  /\/theme\/images\/og[-_]?image/i,
  /thehindu\.com\/theme\//i,
  /default[-_]?(og|share|social|thumb|image|article|news|photo)/i,
  /(og|social|share)[-_]?default/i,
  /(site|brand|publisher|fallback)[-_]?(logo|image|og)/i,
  /placeholder\.(png|jpe?g|webp|svg|gif)(\?|$)/i,
  /news\.google\.com\/api\/attachments/i,
  /\/api\/og(\?|$|\/)/i,
  // Reject forwarded WhatsApp images, screenshots, scanned press releases, and text cards
  /whatsapp[\s%20_+-]*image/i,
  /screen[\s%20_+-]*(shot|grab|capture)/i,
  /screenshot[_-]?\d/i,
  /(press[\s%20_+-]*release|official[\s%20_+-]*order|scanned[\s%20_+-]*(doc|document|page|letter|notice)|pdf[\s%20_+-]*page|memo[\s%20_+-]*scan|gazette[\s%20_+-]*notice|traffic[\s%20_+-]*advisory[\s%20_+-]*notice)/i,
  /(quote|text|title|headline|social|promo)[\s%20_+-]*(card|banner|poster|template)/i
];

const SIGNED_QUERY_KEYS = [
  "s",
  "sig",
  "signature",
  "hmac",
  "token",
  "auth",
  "policy",
  "key-pair-id",
  "x-amz-signature",
  "x-amz-credential",
  "x-goog-signature"
];

export function isLowValueImageUrl(url) {
  if (!url || typeof url !== "string") return true;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length < 12) return true;
  if (trimmed.startsWith("data:")) return true;
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    decoded = trimmed;
  }
  return LOW_VALUE_IMAGE_PATTERNS.some((re) => re.test(trimmed) || re.test(decoded));
}

export function normalizeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  let cleaned = rawUrl.trim().replace(/&amp;/g, "&");
  if (cleaned.startsWith("//")) {
    cleaned = `https:${cleaned}`;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.protocol === "http:") {
      parsed.protocol = "https:";
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function hasSignatureParam(urlObj) {
  for (const key of urlObj.searchParams.keys()) {
    if (SIGNED_QUERY_KEYS.includes(key.toLowerCase())) {
      return true;
    }
  }
  return false;
}

/**
 * Safely upgrades known unsigned publisher CDN thumbnail URLs to a crisp
 * target width while leaving signed URLs (like The Guardian `s=`) untouched.
 */
export function upgradePublisherImageUrl(rawUrl, targetWidth = 1200) {
  const normalized = normalizeImageUrl(rawUrl);
  if (!normalized || isLowValueImageUrl(normalized)) return normalized;

  const w = Math.max(320, Math.min(1600, Math.round(Number(targetWidth) || 1200)));
  const h16x9 = Math.round((w * 9) / 16);

  try {
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();

    // Never mutate cryptographically signed CDN URLs (would trigger 400/403)
    if (hasSignatureParam(u)) {
      return normalized;
    }

    // 1. BBC iChef (e.g. /news/240/cpsprodpb/... or /ace/standard/240/...)
    if (host === "ichef.bbci.co.uk" || host.endsWith(".bbci.co.uk")) {
      const bbcWidth = w <= 480 ? 480 : w <= 800 ? 800 : 1024;
      u.pathname = u.pathname
        .replace(/\/(news|ace\/standard|ace\/branded_news|ace\/ws)\/\d{2,4}\//i, `/$1/${bbcWidth}/`)
        .replace(/\/(news|images\/ic)\/\d{2,4}x\d{2,4}\//i, `/$1/${bbcWidth}x${Math.round((bbcWidth * 9) / 16)}/`);
      return u.toString();
    }

    // 2. Al Jazeera WordPress CDN (e.g. ?resize=300%2C200 or -300x200.jpg)
    if (host.includes("aljazeera.com")) {
      u.pathname = u.pathname.replace(/-\d{2,3}x\d{2,3}(\.[a-z]{3,4})$/i, "$1");
      if (u.searchParams.has("resize")) {
        u.searchParams.set("resize", `${w},${h16x9}`);
      }
      if (u.searchParams.has("w")) {
        u.searchParams.set("w", String(w));
      }
      u.searchParams.set("quality", "85");
      return u.toString();
    }

    // 3. The Hindu (e.g. /alternates/LANDSCAPE_320/ or /SQUARE_150/)
    if (host.includes("thgim.com") || host.includes("thehindu.com")) {
      const hinduVariant = w <= 500 ? "LANDSCAPE_615" : "LANDSCAPE_1200";
      u.pathname = u.pathname.replace(
        /\/alternates\/(?:LANDSCAPE|FREE|SQUARE|PORTRAIT)_\d+\//i,
        `/alternates/${hinduVariant}/`
      );
      return u.toString();
    }

    // 4. France 24 (e.g. /w:320/ or /w:640/)
    if (host.includes("france24.com")) {
      const f24Width = w <= 500 ? 640 : 1280;
      u.pathname = u.pathname.replace(/\/w:\d+\//i, `/w:${f24Width}/`);
      return u.toString();
    }

    // 5. Euronews (e.g. /resized/400x225/)
    if (host.includes("euronews.com")) {
      u.pathname = u.pathname.replace(/\/resized\/\d+x\d+\//i, `/resized/${w}x${h16x9}/`);
      return u.toString();
    }

    // 6. CNBC (e.g. ?v=...&w=300&h=169)
    if (host.includes("cnbcfm.com")) {
      u.searchParams.set("w", String(w));
      u.searchParams.set("h", String(h16x9));
      u.searchParams.set("v", u.searchParams.get("v") || String(Math.floor(Date.now() / 86400000)));
      return u.toString();
    }

    // 7. NPR (e.g. -s300-c85.jpg -> -s1200-c85.jpg)
    if (host.includes("npr.org")) {
      u.pathname = u.pathname.replace(/-s\d{2,4}(-c\d+)?(\.[a-z]{3,4})$/i, `-s${w}-c85$2`);
      return u.toString();
    }

    // 8. Sky News (e3.365dm.com/.../384x216/...)
    if (host.includes("365dm.com")) {
      const skySize = w <= 600 ? "768x432" : "1600x900";
      u.pathname = u.pathname.replace(/\/\d{3,4}x\d{3,4}\//, `/${skySize}/`);
      return u.toString();
    }

    // 9. DW News (static.dw.com/..._302.jpg -> _605.jpg high-res 16:9)
    if (host.includes("dw.com")) {
      u.pathname = u.pathname.replace(/_(?:101|302|303|403|404)(\.[a-z]{3,4})$/i, "_605$1");
      return u.toString();
    }

    // 10. CBC News (i.cbc.ca ... width=460)
    if (host.includes("cbc.ca")) {
      if (u.searchParams.has("width")) {
        u.searchParams.set("width", String(Math.min(w, 1180)));
      }
      return u.toString();
    }

    // 11. CNN (media.cnn.com / cdn.cnn.com)
    if (host.includes("cnn.com")) {
      const q = u.searchParams.get("q");
      if (q && /w_\d+/.test(q)) {
        u.searchParams.set(
          "q",
          q.replace(/w_\d+/g, `w_${w}`).replace(/h_\d+/g, `h_${h16x9}`)
        );
      }
      return u.toString();
    }

    // 12. NYT (static01.nyt.com ... -moth.jpg / -thumbStandard.jpg / -mediumThreeByTwo210.jpg)
    if (host.includes("nyt.com")) {
      u.pathname = u.pathname.replace(
        /-(?:thumbStandard|thumbLarge|moth|mediumThreeByTwo210|mediumThreeByTwo440)(\.[a-z]{3,4})$/i,
        "-superJumbo$1"
      );
      return u.toString();
    }

    // 13. NDTV (c.ndtvimg.com ?downsize=240:180 -> remove tiny downsize or upgrade)
    if (host.includes("ndtvimg.com")) {
      if (u.searchParams.has("downsize")) {
        u.searchParams.set("downsize", `${Math.min(w, 1200)}:*`);
      }
      return u.toString();
    }

    // 14. Times of India (static.toiimg.com ?width=400 / /thumb/width-400,height-225/)
    if (host.includes("toiimg.com")) {
      u.pathname = u.pathname.replace(/width-\d+,height-\d+/i, `width-${w},height-${h16x9}`);
      if (u.searchParams.has("width")) {
        u.searchParams.set("width", String(w));
      }
      return u.toString();
    }

    // 15. Hindustan Times (www.hindustantimes.com / images.hindustantimes.com)
    // HT CDN serves /1600x900/ reliably while /550x309/ returns 404 on many paths.
    if (host.includes("hindustantimes.com")) {
      u.pathname = u.pathname.replace(/\/\d{3,4}x\d{3,4}\//, "/1600x900/");
      return u.toString();
    }

    // 16. Dawn / Arab News / generic unsigned WordPress thumbnail suffix (-300x169.jpg)
    if (/-\d{2,3}x\d{2,3}\.(jpe?g|png|webp)$/i.test(u.pathname)) {
      u.pathname = u.pathname.replace(/-\d{2,3}x\d{2,3}(\.(?:jpe?g|png|webp))$/i, "$1");
      return u.toString();
    }

    return normalized;
  } catch {
    return normalized;
  }
}

const REFERER_PROXY_HOSTS = new Set(["c.ndtvimg.com", "i.ndtvimg.com", "images.euronews.com"]);

/**
 * Wraps known Referer-gated publisher image CDNs (e.g., NDTV) through our
 * allowlisted same-origin image proxy so browsers receive HTTP 200 images
 * instead of 403 hotlink blocks. All other CDNs load directly.
 */
export function resolveRenderableImageUrl(rawUrl) {
  const clean = normalizeImageUrl(rawUrl);
  if (!clean) return null;
  try {
    const u = new URL(clean);
    if (u.protocol === "https:" && REFERER_PROXY_HOSTS.has(u.hostname.toLowerCase())) {
      return `/api/image-proxy?url=${encodeURIComponent(clean)}`;
    }
  } catch {
    return clean;
  }
  return clean;
}

/**
 * Generates a responsive `srcSet` ONLY for unsigned publisher CDNs that
 * natively support clean width-based variants.
 */
export function buildResponsiveSrcSet(rawUrl) {
  const normalized = normalizeImageUrl(rawUrl);
  if (!normalized || isLowValueImageUrl(normalized)) return undefined;

  try {
    const u = new URL(normalized);
    if (hasSignatureParam(u)) return undefined;
    const host = u.hostname.toLowerCase();

    const supportsMultiWidth =
      host === "ichef.bbci.co.uk" ||
      host.includes("aljazeera.com") ||
      host.includes("thgim.com") ||
      host.includes("france24.com") ||
      host.includes("euronews.com") ||
      host.includes("cnbcfm.com") ||
      host.includes("npr.org") ||
      host.includes("365dm.com") ||
      host.includes("cbc.ca");

    if (!supportsMultiWidth) return undefined;

    const widths = [480, 800, 1200];
    const entries = [];
    const seen = new Set();

    for (const width of widths) {
      const upgraded = upgradePublisherImageUrl(normalized, width);
      if (upgraded && !seen.has(upgraded)) {
        seen.add(upgraded);
        entries.push(`${upgraded} ${width}w`);
      }
    }

    return entries.length >= 2 ? entries.join(", ") : undefined;
  } catch {
    return undefined;
  }
}

function estimateResolutionScore(url, declaredWidth = 0, declaredHeight = 0) {
  let score = 0;
  const w = Number(declaredWidth) || 0;
  const h = Number(declaredHeight) || 0;

  if (w > 0 && h > 0) {
    score += Math.min(w * h, 2_400_000);
  } else if (w > 0) {
    score += Math.min(w * w * 0.56, 2_400_000);
  }

  // Inspect URL for explicit dimension hints
  const dimMatch = url.match(/(?:width=|w=|w:|\/|resized\/|_)(\d{3,4})(?:x(\d{3,4}))?/i);
  if (dimMatch) {
    const urlW = Number(dimMatch[1]) || 0;
    const urlH = Number(dimMatch[2]) || Math.round(urlW * 0.56);
    if (urlW >= 100 && urlW <= 3000) {
      score = Math.max(score, urlW * urlH);
    }
  }

  if (/superJumbo|LANDSCAPE_1200|1280|1200|1024|1600|large|original/i.test(url)) {
    score += 350_000;
  }
  if (/thumb|small|tiny|mini|icon|140|150x150|240|moth/i.test(url)) {
    score -= 120_000;
  }

  return score;
}

function pushMediaNodes(list, node) {
  if (!node) return;
  const arr = Array.isArray(node) ? node : [node];
  for (const entry of arr) {
    if (!entry) continue;
    const attrs = entry.$ || entry;
    const url = attrs?.url || attrs?.href || (typeof entry === "string" ? entry : null);
    if (!url) continue;
    const medium = String(attrs?.medium || attrs?.type || "").toLowerCase();
    if (medium && !medium.includes("image") && /\.(mp4|mp3|m3u8|webm)(\?|$)/i.test(url)) {
      continue;
    }
    list.push({
      url,
      width: Number(attrs?.width) || 0,
      height: Number(attrs?.height) || 0
    });
  }
}

function extractHtmlImages(html) {
  if (!html || typeof html !== "string") return [];
  const found = [];

  // 1. Parse srcset candidates first (often contain the largest high-res variant)
  const srcsetRegex = /srcset=["']([^"']+)["']/gi;
  let m;
  while ((m = srcsetRegex.exec(html)) !== null) {
    const parts = m[1].split(",");
    for (const part of parts) {
      const tokens = part.trim().split(/\s+/);
      const url = tokens[0];
      const descriptor = tokens[1] || "";
      const wMatch = descriptor.match(/^(\d+)w$/i);
      if (url) {
        found.push({ url, width: wMatch ? Number(wMatch[1]) : 0, height: 0 });
      }
    }
  }

  // 2. Parse standard <img src="..."> tags
  const imgRegex = /<img[^>]+>/gi;
  while ((m = imgRegex.exec(html)) !== null) {
    const tag = m[0];
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const widthMatch = tag.match(/\bwidth=["']?(\d+)/i);
    const heightMatch = tag.match(/\bheight=["']?(\d+)/i);
    found.push({
      url: srcMatch[1],
      width: widthMatch ? Number(widthMatch[1]) : 0,
      height: heightMatch ? Number(heightMatch[1]) : 0
    });
  }

  return found;
}

/**
 * Selects the highest-resolution valid image from an RSS item across
 * media:content arrays, media:group, media:thumbnail arrays, enclosure,
 * and HTML content/srcset — then safely upgrades unsigned CDN thumbnails.
 */
export function pickBestRssImage(item) {
  if (!item || typeof item !== "object") return null;

  const candidates = [];
  pushMediaNodes(candidates, item.mediaContent);

  // Handle media:group nested media:content / media:thumbnail
  if (item.mediaGroup) {
    const groups = Array.isArray(item.mediaGroup) ? item.mediaGroup : [item.mediaGroup];
    for (const grp of groups) {
      if (!grp || typeof grp !== "object") continue;
      pushMediaNodes(candidates, grp["media:content"]);
      pushMediaNodes(candidates, grp["media:thumbnail"]);
      pushMediaNodes(candidates, grp.mediaContent);
      pushMediaNodes(candidates, grp.mediaThumb);
    }
  }

  pushMediaNodes(candidates, item.mediaThumb);

  if (item.image?.url) {
    candidates.push({ url: item.image.url, width: 0, height: 0 });
  } else if (typeof item.image === "string") {
    candidates.push({ url: item.image, width: 0, height: 0 });
  }
  if (item.itunes?.image) {
    candidates.push({ url: item.itunes.image, width: 0, height: 0 });
  }

  if (item.enclosure?.url) {
    const encType = String(item.enclosure.type || "").toLowerCase();
    if (!encType || encType.startsWith("image/")) {
      candidates.push({
        url: item.enclosure.url,
        width: Number(item.enclosure.width) || 0,
        height: Number(item.enclosure.height) || 0
      });
    }
  }

  for (const htmlField of [item.contentEncoded, item.content, item.description, item.summary]) {
    if (typeof htmlField !== "string") continue;
    const decoded = htmlField.includes("&lt;img")
      ? htmlField
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&amp;/g, "&")
      : htmlField;
    if (decoded.includes("<img")) {
      candidates.push(...extractHtmlImages(decoded));
    }
  }

  let bestUrl = null;
  let bestScore = -Infinity;

  for (const c of candidates) {
    const normalized = normalizeImageUrl(c.url);
    if (!normalized || isLowValueImageUrl(normalized)) continue;
    // Skip tiny declared icons / 1px tracking pixels
    if (c.width > 0 && c.width < 100) continue;
    if (c.height > 0 && c.height < 60) continue;

    const score = estimateResolutionScore(normalized, c.width, c.height);
    if (score > bestScore) {
      bestScore = score;
      bestUrl = normalized;
    }
  }

  if (!bestUrl) return null;
  return upgradePublisherImageUrl(bestUrl, 1200);
}

/* ==========================================================================
   Server-side OpenGraph / Twitter / JSON-LD Article Image Extraction
   ========================================================================== */

const OG_CACHE_HIT_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const OG_CACHE_MISS_TTL_MS = 30 * 60 * 1000; // 30 minutes
const OG_CACHE_MAX_ENTRIES = 1500;
const OG_MAX_HTML_BYTES = 115 * 1024; // Read <head> + lead article body paragraphs

function getOgImageCache() {
  if (!globalThis.__geopoliticOgImageCache) {
    globalThis.__geopoliticOgImageCache = new Map();
  }
  return globalThis.__geopoliticOgImageCache;
}

function getPageMetaCache() {
  if (!globalThis.__geopoliticPageMetaCache) {
    globalThis.__geopoliticPageMetaCache = new Map();
  }
  return globalThis.__geopoliticPageMetaCache;
}

/**
 * Validates that a URL is a public http(s) URL (blocks localhost, private
 * RFC1918/link-local IPs, metadata endpoints, and non-HTTP schemes).
 */
export function isSafePublicHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!host || !host.includes(".")) return false;
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      host.startsWith("0.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^(fc|fd|fe80:)/i.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function canEnrichArticleUrl(articleUrl) {
  if (!isSafePublicHttpUrl(articleUrl)) return false;
  try {
    const host = new URL(articleUrl).hostname.toLowerCase();
    // Skip Google News JS-redirect wrapper pages (no direct HTML og:image, triggers 429)
    if (host === "news.google.com" || host.endsWith(".news.google.com")) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function decodeHtmlEntities(str = "") {
  return String(str || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n <= 126 ? String.fromCharCode(n) : " ";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function resolveCandidateImageUrl(rawCandidate, baseUrl) {
  if (!rawCandidate || typeof rawCandidate !== "string") return null;
  const cleaned = rawCandidate.trim().replace(/&amp;/g, "&");
  if (!cleaned || cleaned.startsWith("data:")) return null;
  try {
    const resolved = new URL(cleaned, baseUrl).toString();
    const normalized = normalizeImageUrl(resolved);
    if (!normalized || isLowValueImageUrl(normalized)) return null;
    if (!isSafePublicHttpUrl(normalized)) return null;
    return normalized;
  } catch {
    return null;
  }
}

function extractMetaContent(html, attrName, attrValues) {
  const results = [];
  const metaTagRegex = /<meta\b[^>]*>/gi;
  let match;
  while ((match = metaTagRegex.exec(html)) !== null) {
    const tag = match[0];
    const keyMatch = tag.match(new RegExp(`\\b${attrName}=["']([^"']+)["']`, "i"));
    if (!keyMatch) continue;
    const keyVal = keyMatch[1].trim().toLowerCase();
    if (!attrValues.includes(keyVal)) continue;
    const contentMatch = tag.match(/\bcontent=["']([^"']+)["']/i);
    if (contentMatch && contentMatch[1]) {
      results.push({ key: keyVal, url: contentMatch[1] });
    }
  }
  return results;
}

function extractJsonLdNodes(html) {
  const nodes = [];
  const scriptRegex = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const raw = (match[1] || "").trim();
    if (!raw || raw.length > 80_000) continue;
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const node of list) {
        if (node && typeof node === "object") nodes.push(node);
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return nodes;
}

function extractJsonLdImages(html) {
  const found = [];
  for (const node of extractJsonLdNodes(html)) {
    const img = node.image || node.thumbnailUrl;
    if (!img) continue;
    if (typeof img === "string") {
      found.push(img);
    } else if (Array.isArray(img)) {
      for (const entry of img) {
        if (typeof entry === "string") found.push(entry);
        else if (entry?.url) found.push(entry.url);
      }
    } else if (typeof img === "object" && img.url) {
      found.push(img.url);
    }
  }
  return found;
}

const BOILERPLATE_PARA_RE =
  /\b(subscribe|sign up|newsletter|cookie|cookies|privacy policy|terms of (use|service)|all rights reserved|advertisement|follow us on|download our app|read more:|also read:|watch:|click here|enable javascript|login to|already a subscriber|this article is for subscribers|support independent journalism|copyright \d{4})\b/i;

function isCleanEditorialParagraph(text) {
  if (!text || typeof text !== "string") return false;
  const t = text.trim();
  if (t.length < 55 || t.length > 750) return false;
  if (BOILERPLATE_PARA_RE.test(t)) return false;
  // Must look like prose (contain spaces and at least 8 words)
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length < 9) return false;
  return true;
}

function splitCleanParagraphs(text, maxCount = 4) {
  if (!text || typeof text !== "string") return [];
  const cleaned = decodeHtmlEntities(text.replace(/<[^>]+>/g, " "));
  if (!cleaned) return [];
  // Split into sentences and group cleanly into 2-sentence paragraphs
  const sentences = cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘'])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35 && !BOILERPLATE_PARA_RE.test(s));
  if (sentences.length === 0) {
    return isCleanEditorialParagraph(cleaned) ? [cleaned] : [];
  }
  const paragraphs = [];
  for (let i = 0; i < sentences.length && paragraphs.length < maxCount; i += 2) {
    const chunk = sentences.slice(i, i + 2).join(" ").trim();
    if (isCleanEditorialParagraph(chunk)) {
      paragraphs.push(chunk);
    }
  }
  return paragraphs;
}

/**
 * Extracts genuine article photograph, editorial description, and clean lead
 * paragraphs from publisher HTML in a single pass.
 */
export function extractArticleMetadataFromHtml(html, baseUrl) {
  if (!html || typeof html !== "string") {
    return { imageUrl: null, description: null, leadParagraphs: [] };
  }

  const imageUrl = extractOgImageFromHtml(html, baseUrl);

  // 1. Extract editorial description from og:description / meta description / twitter:description
  const descCandidates = [
    ...extractMetaContent(html, "property", ["og:description"]),
    ...extractMetaContent(html, "name", ["description", "twitter:description", "og:description"]),
    ...extractMetaContent(html, "property", ["twitter:description"])
  ].map((m) => decodeHtmlEntities(m.url));

  // 2. Inspect JSON-LD NewsArticle / Article nodes for description & articleBody
  const jsonLdNodes = extractJsonLdNodes(html);
  const leadParagraphs = [];
  const seenParaKeys = new Set();

  const pushPara = (raw) => {
    const text = decodeHtmlEntities(raw);
    if (!isCleanEditorialParagraph(text)) return;
    const key = text.toLowerCase().slice(0, 70);
    if (seenParaKeys.has(key)) return;
    seenParaKeys.add(key);
    leadParagraphs.push(text);
  };

  for (const node of jsonLdNodes) {
    const typeVal = Array.isArray(node["@type"]) ? node["@type"].join(" ") : String(node["@type"] || "");
    if (/Article|NewsArticle|ReportageNewsArticle/i.test(typeVal)) {
      if (typeof node.description === "string" && node.description.trim()) {
        descCandidates.push(decodeHtmlEntities(node.description));
      }
      if (typeof node.articleBody === "string" && node.articleBody.trim()) {
        for (const p of splitCleanParagraphs(node.articleBody, 4)) {
          pushPara(p);
        }
      }
    }
  }

  let description = null;
  for (const cand of descCandidates) {
    if (!cand || cand.length < 40) continue;
    if (BOILERPLATE_PARA_RE.test(cand)) continue;
    description = cand.length > 360 ? `${cand.slice(0, 357).trim()}...` : cand;
    break;
  }

  // 3. Extract clean <p> lead paragraphs from <article> (or body fallback) if JSON-LD lacked articleBody
  if (leadParagraphs.length < 3) {
    const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
    const scope = (articleMatch ? articleMatch[1] : html)
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
      .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ")
      .replace(/<aside\b[\s\S]*?<\/aside>/gi, " ");

    const pRegex = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    let m;
    while ((m = pRegex.exec(scope)) !== null && leadParagraphs.length < 4) {
      const stripped = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " "));
      pushPara(stripped);
    }
  }

  return {
    imageUrl,
    description,
    leadParagraphs: leadParagraphs.slice(0, 4)
  };
}

/**
 * Extracts the best genuine article photograph from HTML metadata
 * (og:image:secure_url, og:image, twitter:image, link rel=image_src, JSON-LD).
 */
export function extractOgImageFromHtml(html, baseUrl) {
  if (!html || typeof html !== "string") return null;

  const rawCandidates = [];

  // 1. OpenGraph image tags (highest priority)
  for (const m of extractMetaContent(html, "property", [
    "og:image:secure_url",
    "og:image",
    "og:image:url"
  ])) {
    rawCandidates.push(m.url);
  }
  for (const m of extractMetaContent(html, "name", [
    "og:image:secure_url",
    "og:image",
    "twitter:image",
    "twitter:image:src"
  ])) {
    rawCandidates.push(m.url);
  }
  for (const m of extractMetaContent(html, "property", ["twitter:image", "twitter:image:src"])) {
    rawCandidates.push(m.url);
  }

  // 2. <link rel="image_src" href="...">
  const linkMatch = html.match(/<link\b[^>]*rel=["']image_src["'][^>]*href=["']([^"']+)["']/i)
    || html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']image_src["']/i);
  if (linkMatch?.[1]) {
    rawCandidates.push(linkMatch[1]);
  }

  // 3. JSON-LD NewsArticle / Article image
  rawCandidates.push(...extractJsonLdImages(html));

  for (const raw of rawCandidates) {
    const resolved = resolveCandidateImageUrl(raw, baseUrl);
    if (resolved) {
      return upgradePublisherImageUrl(resolved, 1200);
    }
  }

  return null;
}

export function getCachedArticleMetadata(articleUrl) {
  if (!articleUrl || typeof articleUrl !== "string") return null;
  const cache = getPageMetaCache();
  const cached = cache.get(articleUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.meta;
  }
  return null;
}

/**
 * Fetches an article HTML page (reading the first 115KB) once to extract BOTH
 * a genuine OpenGraph/Twitter/JSON-LD photograph AND verified editorial
 * description / lead paragraphs for structured Brief intelligence.
 */
export async function fetchArticleMetadataFromPage(articleUrl, { timeoutMs = 4200 } = {}) {
  if (!canEnrichArticleUrl(articleUrl)) return null;

  const metaCache = getPageMetaCache();
  const cached = metaCache.get(articleUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.meta;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let extracted = { imageUrl: null, description: null, leadParagraphs: [] };
  try {
    const response = await fetch(articleUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GeopoliticIn/2.0; +https://geopolitic.in)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5"
      }
    });

    if (!response.ok || !isSafePublicHttpUrl(response.url || articleUrl)) {
      extracted = { imageUrl: null, description: null, leadParagraphs: [] };
    } else {
      const contentType = String(response.headers.get("content-type") || "").toLowerCase();
      if (contentType.includes("text/html") || contentType.includes("xhtml")) {
        let html = "";
        if (response.body && typeof response.body.getReader === "function") {
          const reader = response.body.getReader();
          const decoder = new TextDecoder("utf-8", { fatal: false });
          let bytesRead = 0;
          try {
            while (bytesRead < OG_MAX_HTML_BYTES) {
              const { done, value } = await reader.read();
              if (done || !value) break;
              bytesRead += value.byteLength;
              html += decoder.decode(value, { stream: true });
              if (html.includes("</article>") && bytesRead > 12000) {
                break;
              }
            }
          } finally {
            reader.cancel().catch(() => {});
          }
        } else {
          html = (await response.text()).slice(0, OG_MAX_HTML_BYTES);
        }

        extracted = extractArticleMetadataFromHtml(html, response.url || articleUrl);
      }
    }
  } catch {
    extracted = { imageUrl: null, description: null, leadParagraphs: [] };
  } finally {
    clearTimeout(timer);
  }

  const hasUsefulData = Boolean(
    extracted.imageUrl || extracted.description || extracted.leadParagraphs.length > 0
  );
  const ttl = hasUsefulData ? OG_CACHE_HIT_TTL_MS : OG_CACHE_MISS_TTL_MS;

  if (metaCache.size >= OG_CACHE_MAX_ENTRIES) {
    const oldestKey = metaCache.keys().next().value;
    if (oldestKey) metaCache.delete(oldestKey);
  }
  metaCache.set(articleUrl, { meta: extracted, expiresAt: Date.now() + ttl });

  const imgCache = getOgImageCache();
  if (imgCache.size >= OG_CACHE_MAX_ENTRIES) {
    const oldestKey = imgCache.keys().next().value;
    if (oldestKey) imgCache.delete(oldestKey);
  }
  imgCache.set(articleUrl, {
    url: extracted.imageUrl,
    expiresAt: Date.now() + (extracted.imageUrl ? OG_CACHE_HIT_TTL_MS : OG_CACHE_MISS_TTL_MS)
  });

  return extracted;
}

/**
 * Fetches an article HTML page to extract a genuine OpenGraph/Twitter/JSON-LD photograph
 * when RSS XML omits images (backed by the unified cached page metadata fetcher).
 */
export async function fetchArticleImageFromPage(articleUrl, { timeoutMs = 4200 } = {}) {
  if (!canEnrichArticleUrl(articleUrl)) return null;

  const cache = getOgImageCache();
  const cached = cache.get(articleUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const meta = await fetchArticleMetadataFromPage(articleUrl, { timeoutMs });
  return meta?.imageUrl || null;
}

/**
 * Concurrently enriches articles missing `image_url` (or carrying a rejected
 * screenshot/WhatsApp image) AND populates missing summaries from verified
 * publisher metadata (`og:image`, `og:description`, lead paragraphs).
 */
export async function enrichArticlesWithMetadataImages(
  articles,
  { maxToEnrich = 35, concurrency = 8, timeoutMs = 4000, enrichText = false } = {}
) {
  if (!Array.isArray(articles) || articles.length === 0) return [];

  const targets = [];
  for (const article of articles) {
    if (!article) continue;
    const needsImage = !article.image_url || isLowValueImageUrl(article.image_url);
    const needsText = enrichText && (!article._pageMeta && (!article.summary || article.summary.length < 85));
    if (!needsImage && !needsText) continue;
    const pageUrl = article.source_url || article.canonical_url;
    if (!canEnrichArticleUrl(pageUrl)) continue;
    targets.push({ article, pageUrl, needsImage });
    if (targets.length >= maxToEnrich) break;
  }

  if (targets.length === 0) return [];

  const updated = [];
  let cursor = 0;
  const workerCount = Math.min(Math.max(1, concurrency), targets.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < targets.length) {
        const idx = cursor++;
        const { article, pageUrl, needsImage } = targets[idx];
        const meta = await fetchArticleMetadataFromPage(pageUrl, { timeoutMs });
        if (!meta) continue;

        if (enrichText) {
          article._pageMeta = meta;
        }
        if (needsImage && meta.imageUrl) {
          article.image_url = meta.imageUrl;
          updated.push({
            id: article.id,
            canonical_url: article.canonical_url,
            source_url: article.source_url,
            image_url: meta.imageUrl
          });
        }
        if ((!article.summary || article.summary.length < 40) && meta.description) {
          article.summary = meta.description;
        }
      }
    })
  );

  return updated;
}

/**
 * Synchronously applies any already-cached OpenGraph/Twitter article images
 * (0ms, zero network I/O) and returns how many articles still need live lookup.
 */
export function applyCachedMetadataImages(articles) {
  if (!Array.isArray(articles) || articles.length === 0) return 0;
  const cache = getOgImageCache();
  const metaCache = getPageMetaCache();
  const now = Date.now();
  let uncachedCount = 0;

  for (const article of articles) {
    if (!article) continue;
    const pageUrl = article.source_url || article.canonical_url;
    if (pageUrl && metaCache.has(pageUrl)) {
      const m = metaCache.get(pageUrl);
      if (m && m.expiresAt > now) {
        article._pageMeta = m.meta;
      }
    }
    if (article.image_url && !isLowValueImageUrl(article.image_url)) continue;
    if (!canEnrichArticleUrl(pageUrl)) continue;
    const cached = cache.get(pageUrl);
    if (cached && cached.expiresAt > now) {
      if (cached.url) article.image_url = cached.url;
    } else {
      uncachedCount++;
    }
  }

  return uncachedCount;
}

/**
 * Fires a single-flight non-blocking background enrichment pass so SSR responses
 * never block waiting on slow third-party publisher HTML pages.
 */
export function scheduleBackgroundImageEnrichment(
  articles,
  persistFn,
  { maxToEnrich = 16, concurrency = 6, timeoutMs = 3200 } = {}
) {
  const uncachedCount = applyCachedMetadataImages(articles);
  if (uncachedCount === 0) return;

  if (globalThis.__geopoliticBgImageEnrichActive) return;
  globalThis.__geopoliticBgImageEnrichActive = true;

  // Shallow clone targets so mutation during background pass is safe
  const snapshot = articles
    .filter(
      (a) =>
        a &&
        (!a.image_url || isLowValueImageUrl(a.image_url)) &&
        canEnrichArticleUrl(a.source_url || a.canonical_url)
    )
    .slice(0, maxToEnrich)
    .map((a) => ({
      id: a.id,
      canonical_url: a.canonical_url,
      source_url: a.source_url,
      image_url: a.image_url
    }));

  if (snapshot.length === 0) {
    globalThis.__geopoliticBgImageEnrichActive = false;
    return;
  }

  enrichArticlesWithMetadataImages(snapshot, { maxToEnrich, concurrency, timeoutMs })
    .then(async (updated) => {
      if (updated.length > 0 && typeof persistFn === "function") {
        await persistFn(updated);
      }
    })
    .catch(() => {
      // Non-fatal background enrichment
    })
    .finally(() => {
      globalThis.__geopoliticBgImageEnrichActive = false;
    });
}


