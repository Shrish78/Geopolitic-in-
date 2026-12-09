import { ImageResponse } from "next/og";
import fs from "node:fs";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cachedBackdropDataUrl = null;

function getBackdropDataUrl() {
  if (cachedBackdropDataUrl) return cachedBackdropDataUrl;
  try {
    const imgPath = path.join(process.cwd(), "public", "images", "geo-map-backdrop.jpg");
    if (fs.existsSync(imgPath)) {
      const buf = fs.readFileSync(imgPath);
      cachedBackdropDataUrl = `data:image/jpeg;base64,${buf.toString("base64")}`;
      return cachedBackdropDataUrl;
    }
  } catch {
    // Fallback to clean dark gradient if image file is absent
  }
  return null;
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const rawTitle = (searchParams.get("title") || "").trim().slice(0, 110);
  const rawBadge = (searchParams.get("badge") || "GLOBAL INTELLIGENCE TERMINAL").trim().slice(0, 48);
  const backdrop = getBackdropDataUrl();

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          backgroundColor: "#0a0c10",
          color: "#f8fafc",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
          overflow: "hidden"
        }}
      >
        {/* High-Resolution Geopolitical Map Backdrop */}
        {backdrop && (
          <img
            src={backdrop}
            alt=""
            width={1200}
            height={630}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "1200px",
              height: "630px",
              objectFit: "cover",
              opacity: 0.48
            }}
          />
        )}

        {/* Editorial Vignette Overlay for Maximum Typography Contrast */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(135deg, rgba(8,10,15,0.92) 0%, rgba(11,15,24,0.72) 55%, rgba(10,12,18,0.92) 100%)",
            display: "flex"
          }}
        />

        {/* Crisp Frame Border */}
        <div
          style={{
            position: "absolute",
            top: "22px",
            left: "22px",
            right: "22px",
            bottom: "22px",
            border: "1px solid rgba(255,255,255,0.14)",
            display: "flex"
          }}
        />

        {/* TOP BAR */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%"
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px"
            }}
          >
            <div
              style={{
                width: "12px",
                height: "12px",
                borderRadius: "999px",
                backgroundColor: "#dc2626",
                boxShadow: "0 0 18px rgba(220,38,38,0.85)"
              }}
            />
            <span
              style={{
                fontSize: "19px",
                fontWeight: 700,
                letterSpacing: "0.22em",
                color: "#7dd3fc",
                textTransform: "uppercase"
              }}
            >
              {rawBadge}
            </span>
          </div>

          <span
            style={{
              fontSize: "17px",
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "#94a3b8"
            }}
          >
            5-MIN LIVE WIRE · 45+ NATIONS
          </span>
        </div>

        {/* CENTER BRAND & SLOGAN */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "1020px"
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              fontSize: rawTitle ? "44px" : "88px",
              fontWeight: 900,
              letterSpacing: "-0.03em",
              lineHeight: 1
            }}
          >
            <span style={{ color: "#ffffff" }}>GEOPOLITIC</span>
            <span style={{ color: "#dc2626" }}>.IN</span>
          </div>

          {rawTitle ? (
            <div
              style={{
                fontSize: "44px",
                fontWeight: 800,
                lineHeight: 1.18,
                color: "#f8fafc",
                letterSpacing: "-0.015em"
              }}
            >
              {rawTitle}
            </div>
          ) : (
            <div
              style={{
                fontSize: "34px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                color: "#e2e8f0",
                lineHeight: 1.3,
                textTransform: "uppercase"
              }}
            >
              BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
            </div>
          )}

          {rawTitle && (
            <div
              style={{
                fontSize: "20px",
                fontWeight: 700,
                letterSpacing: "0.16em",
                color: "#7dd3fc",
                textTransform: "uppercase"
              }}
            >
              BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
            </div>
          )}

          <div
            style={{
              width: "120px",
              height: "4px",
              backgroundColor: "#dc2626",
              marginTop: "6px"
            }}
          />
        </div>

        {/* FOOTER STRIP */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: "22px",
            fontSize: "18px",
            color: "#cbd5e1",
            letterSpacing: "0.08em"
          }}
        >
          <div style={{ display: "flex", gap: "24px", alignItems: "center" }}>
            <span>CONFLICT TRACKER</span>
            <span style={{ color: "#475569" }}>·</span>
            <span>COUNTRY INTELLIGENCE</span>
            <span style={{ color: "#475569" }}>·</span>
            <span>DEFENCE &amp; ECONOMY</span>
          </div>
          <span style={{ color: "#ffffff", fontWeight: 700 }}>geopolitic.in</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800"
      }
    }
  );
}
