"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { getArticleCountries } from "../lib/countries";

// Verified real-world coordinates (lat, lon in degrees) for tracked nations
const COUNTRY_COORDS = {
  USA: [38.9, -77.0],
  India: [28.6, 77.2],
  China: [39.9, 116.4],
  Russia: [55.75, 37.6],
  Iran: [35.7, 51.4],
  Israel: [31.77, 35.2],
  Ukraine: [50.45, 30.5],
  Pakistan: [33.7, 73.0],
  Taiwan: [25.0, 121.5],
  "United Kingdom": [51.5, -0.1],
  France: [48.85, 2.35],
  Germany: [52.5, 13.4],
  Japan: [35.7, 139.7],
  "South Korea": [37.56, 126.97],
  "North Korea": [39.0, 125.75],
  "Saudi Arabia": [24.7, 46.7],
  Turkey: [39.9, 32.85],
  Australia: [-35.3, 149.1],
  Canada: [45.4, -75.7],
  Brazil: [-15.8, -47.9],
  "South Africa": [-25.7, 28.2],
  Egypt: [30.0, 31.2],
  UAE: [24.45, 54.37],
  Qatar: [25.28, 51.53],
  Yemen: [15.35, 44.2],
  Syria: [33.5, 36.3],
  Iraq: [33.3, 44.4],
  Lebanon: [33.9, 35.5],
  Bangladesh: [23.8, 90.4],
  "Sri Lanka": [6.9, 79.86],
  Nepal: [27.7, 85.3],
  Myanmar: [19.75, 96.1],
  Indonesia: [-6.2, 106.8],
  Philippines: [14.6, 121.0],
  Vietnam: [21.0, 105.85],
  Singapore: [1.35, 103.8],
  Malaysia: [3.14, 101.68],
  Thailand: [13.75, 100.5],
  Poland: [52.2, 21.0],
  Italy: [41.9, 12.5],
  Spain: [40.4, -3.7],
  Belgium: [50.85, 4.35],
  Switzerland: [46.95, 7.45],
  Sweden: [59.3, 18.06],
  Finland: [60.17, 24.94],
  Norway: [59.9, 10.75],
  Greece: [37.98, 23.72],
  Mexico: [19.4, -99.1],
  Argentina: [-34.6, -58.4],
  Venezuela: [10.5, -66.9],
  Nigeria: [9.06, 7.5],
  Ethiopia: [9.0, 38.7],
  Kenya: [-1.29, 36.82],
  Sudan: [15.5, 32.56],
  Afghanistan: [34.5, 69.2],
  Kazakhstan: [51.16, 71.45],
  "New Zealand": [-41.3, 174.78]
};

// Simplified real continental landmass polygons [lat, lon] for crisp 3D spherical projection
const CONTINENT_POLYGONS = [
  // North America
  [
    [70, -162], [69, -135], [64, -95], [58, -78], [52, -56], [44, -64], [35, -75],
    [25, -80], [29, -95], [21, -97], [15, -84], [9, -78], [15, -93], [23, -106],
    [32, -117], [48, -124], [58, -137], [60, -152], [65, -166]
  ],
  // Greenland
  [
    [82, -32], [77, -18], [66, -36], [60, -44], [69, -54], [78, -68], [82, -50]
  ],
  // South America
  [
    [11, -74], [10, -62], [4, -52], [-5, -35], [-15, -39], [-24, -44], [-35, -54],
    [-46, -66], [-55, -68], [-51, -75], [-38, -73], [-22, -70], [-6, -81], [4, -77]
  ],
  // Europe
  [
    [36, -9], [43, -9], [48, -4], [51, 2], [54, 9], [58, 6], [64, 10], [70, 22],
    [68, 34], [60, 30], [54, 20], [46, 30], [41, 29], [38, 24], [41, 16], [44, 9],
    [41, 2], [36, -5]
  ],
  // UK & Ireland
  [
    [58, -5], [57, -2], [51, 1], [50, -5], [54, -6]
  ],
  // Africa
  [
    [35, -6], [37, 10], [31, 32], [22, 37], [12, 44], [11, 51], [2, 45], [-10, 40],
    [-25, 33], [-34, 22], [-34, 18], [-22, 14], [-6, 12], [5, 8], [5, -8], [15, -17],
    [27, -13]
  ],
  // Asia + Middle East + India
  [
    [41, 27], [42, 41], [48, 45], [58, 52], [68, 65], [72, 105], [70, 145], [66, 175],
    [58, 162], [52, 141], [42, 131], [35, 129], [38, 121], [31, 122], [22, 114],
    [12, 109], [8, 104], [14, 100], [7, 100], [16, 97], [22, 91], [22, 88],
    [15, 80], [8, 77], [20, 72], [24, 67], [25, 57], [29, 48], [22, 59], [13, 45],
    [28, 35], [36, 35]
  ],
  // Japan
  [
    [44, 145], [39, 142], [34, 136], [31, 130], [35, 133], [40, 140]
  ],
  // Indonesia / Maritime SE Asia
  [
    [5, 95], [-6, 105], [-8, 116], [-6, 115], [-2, 105]
  ],
  // Australia
  [
    [-12, 131], [-12, 142], [-22, 150], [-33, 152], [-38, 145], [-35, 136],
    [-33, 115], [-22, 114], [-15, 124]
  ]
];

const DEG2RAD = Math.PI / 180;

function getPinLatLon(pin) {
  if (COUNTRY_COORDS[pin.name]) return COUNTRY_COORDS[pin.name];
  if (pin.mapPos) {
    // Fallback conversion from equirectangular mapPos percentages (0..100)
    const lon = (pin.mapPos.x / 100) * 360 - 180;
    const lat = 90 - (pin.mapPos.y / 100) * 180;
    return [lat, lon];
  }
  return null;
}

function latLonToUnitVec(latDeg, lonDeg) {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return [cosLat * Math.sin(lon), Math.sin(lat), cosLat * Math.cos(lon)];
}

function rotatePoint(x, y, z, rotY, rotX) {
  // Rotate around Y axis (longitude spin)
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  // Rotate around X axis (latitude tilt)
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = y * cosX - z1 * sinX;
  const z2 = y * sinX + z1 * cosX;

  return [x1, y2, z2];
}

export default function InteractiveIntelGlobe({
  mapCountryPins = [],
  articles = [],
  countryCounts = {},
  selectedCountry = "ALL",
  hotspotFilter = "All",
  onSelectCountry
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  const [hoveredPin, setHoveredPin] = useState(null);
  const [focusedCountry, setFocusedCountry] = useState(null);
  const [zoomScale, setZoomScale] = useState(1);

  // Mutable animation state inside refs (zero React re-renders during 60fps frames)
  const animRef = useRef({
    rotY: -1.15, // Start centered on India / Eurasia / Middle East
    rotX: 0.34,
    targetRotY: null,
    targetRotX: null,
    zoom: 1,
    targetZoom: 1,
    dragging: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    velY: 0,
    velX: 0,
    inView: true,
    reducedMotion: false,
    time: 0,
    projectedMarkers: [],
    pulseCountry: null,
    pulseUntil: 0
  });

  // Precompute valid 3D country nodes with real dispatch counts
  const countryNodes = useMemo(() => {
    return mapCountryPins
      .map((pin) => {
        const coords = getPinLatLon(pin);
        if (!coords) return null;
        const [lat, lon] = coords;
        const unit = latLonToUnitVec(lat, lon);
        const count = countryCounts[pin.name] || 0;
        return {
          ...pin,
          lat,
          lon,
          unit,
          count
        };
      })
      .filter(Boolean);
  }, [mapCountryPins, countryCounts]);

  // Precompute REAL data connection arcs strictly from live articles co-mentioning 2+ countries
  const realArcs = useMemo(() => {
    if (!Array.isArray(articles) || articles.length === 0 || countryNodes.length === 0) {
      return [];
    }
    const nodeMap = new Map(countryNodes.map((n) => [n.name, n]));
    const pairCounts = new Map();

    for (const art of articles.slice(0, 90)) {
      const mentioned = getArticleCountries(art)
        .filter((name) => nodeMap.has(name))
        .slice(0, 3);
      for (let i = 0; i < mentioned.length; i++) {
        for (let j = i + 1; j < mentioned.length; j++) {
          const a = mentioned[i];
          const b = mentioned[j];
          const key = a < b ? `${a}|${b}` : `${b}|${a}`;
          pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
        }
      }
    }

    return [...pairCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([key, weight], idx) => {
        const [nameA, nameB] = key.split("|");
        const from = nodeMap.get(nameA);
        const to = nodeMap.get(nameB);
        if (!from || !to) return null;
        return {
          id: key,
          from,
          to,
          weight,
          phase: (idx * 0.19) % 1
        };
      })
      .filter(Boolean);
  }, [articles, countryNodes]);

  // Precompute continent polygons in unit-sphere 3D space
  const continentUnits = useMemo(() => {
    return CONTINENT_POLYGONS.map((poly) =>
      poly.map(([lat, lon]) => latLonToUnitVec(lat, lon))
    );
  }, []);

  // Precompute subtle floating orbital data nodes
  const orbitalNodes = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => ({
      angleOffset: (i / 14) * Math.PI * 2,
      ring: i % 2,
      radiusMult: i % 2 === 0 ? 1.19 : 1.27,
      speed: i % 2 === 0 ? 0.22 : -0.16,
      size: i % 3 === 0 ? 2.4 : 1.6
    }));
  }, []);

  // Smoothly focus globe when selectedCountry changes externally
  useEffect(() => {
    if (!selectedCountry || selectedCountry === "ALL") return;
    const match = countryNodes.find((n) => n.name === selectedCountry);
    if (!match) return;
    const st = animRef.current;
    st.targetRotY = -match.lon * DEG2RAD;
    st.targetRotX = Math.max(-0.85, Math.min(0.85, match.lat * DEG2RAD));
    st.pulseCountry = match.name;
    st.pulseUntil = performance.now() + 2600;
    setFocusedCountry(match);
  }, [selectedCountry, countryNodes]);

  // Keep latest props available to the render loop without restarting canvas
  const dataRef = useRef({ countryNodes, realArcs, selectedCountry, hotspotFilter, hoveredPin });
  useEffect(() => {
    dataRef.current = { countryNodes, realArcs, selectedCountry, hotspotFilter, hoveredPin };
  }, [countryNodes, realArcs, selectedCountry, hotspotFilter, hoveredPin]);

  const handleZoom = useCallback((delta) => {
    const st = animRef.current;
    const next = Math.max(0.85, Math.min(1.42, Number((st.targetZoom + delta).toFixed(2))));
    st.targetZoom = next;
    setZoomScale(next);
  }, []);

  const handleResetView = useCallback(() => {
    const st = animRef.current;
    st.targetRotY = -1.15;
    st.targetRotX = 0.34;
    st.targetZoom = 1;
    setZoomScale(1);
    setFocusedCountry(null);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const st = animRef.current;
    st.reducedMotion = Boolean(
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    );
    const isTouch = window.matchMedia?.("(hover: none), (pointer: coarse)").matches;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(260, Math.floor(rect.width));
      height = Math.max(260, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Pause animation completely when offscreen (Part 8 performance rule)
    const io = new IntersectionObserver(
      (entries) => {
        st.inView = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const drawFrame = (nowMs, dt) => {
      const { countryNodes: nodes, realArcs: arcs, selectedCountry: selCountry, hoveredPin: hover } =
        dataRef.current;

      const cx = width * 0.5;
      const cy = height * 0.51;
      const baseR = Math.min(width, height) * 0.385;
      const R = baseR * st.zoom;

      // Smooth exponential damping for camera targets & zoom
      const damp = 1 - Math.exp(-5.5 * dt);
      st.zoom += (st.targetZoom - st.zoom) * damp;

      if (!st.dragging) {
        if (st.targetRotY !== null && st.targetRotX !== null) {
          // Shortest angular delta on Y
          let dy = st.targetRotY - st.rotY;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          st.rotY += dy * damp;
          st.rotX += (st.targetRotX - st.rotX) * damp;
          if (Math.abs(dy) < 0.004 && Math.abs(st.targetRotX - st.rotX) < 0.004) {
            st.targetRotY = null;
            st.targetRotX = null;
          }
        } else {
          if (Math.abs(st.velY) > 0.0002 || Math.abs(st.velX) > 0.0002) {
            st.rotY += st.velY;
            st.rotX = Math.max(-1.05, Math.min(1.05, st.rotX + st.velX));
            st.velY *= 0.92;
            st.velX *= 0.92;
          } else if (!st.reducedMotion) {
            // Subtle calm auto-rotation
            st.rotY += 0.11 * dt;
          }
        }
      }

      st.time += st.reducedMotion ? 0 : dt;

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle deep-space radial atmosphere halo behind globe
      const haloGrad = ctx.createRadialGradient(cx, cy, R * 0.82, cx, cy, R * 1.42);
      haloGrad.addColorStop(0, "rgba(36, 124, 131, 0.24)");
      haloGrad.addColorStop(0.55, "rgba(18, 49, 58, 0.12)");
      haloGrad.addColorStop(1, "rgba(8, 14, 21, 0)");
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.42, 0, Math.PI * 2);
      ctx.fill();

      // 2. Back half of 3D Orbital Rings & floating data nodes (z < 0)
      const drawOrbitalLayer = (frontHalf) => {
        const rings = [
          { tiltX: 0.42, tiltZ: -0.26, rad: R * 1.19, color: "rgba(36, 124, 131, 0.34)" },
          { tiltX: -0.34, tiltZ: 0.38, rad: R * 1.27, color: "rgba(233, 154, 56, 0.22)" }
        ];

        rings.forEach((ring, rIdx) => {
          ctx.beginPath();
          let started = false;
          const segs = 64;
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            const ox = Math.cos(a) * ring.rad;
            const oz = Math.sin(a) * ring.rad;
            // Tilt X then Z
            const y1 = -oz * Math.sin(ring.tiltX);
            const z1 = oz * Math.cos(ring.tiltX);
            const x2 = ox * Math.cos(ring.tiltZ) - y1 * Math.sin(ring.tiltZ);
            const y2 = ox * Math.sin(ring.tiltZ) + y1 * Math.cos(ring.tiltZ);

            const isFront = z1 >= 0;
            if (isFront === frontHalf) {
              if (!started) {
                ctx.moveTo(cx + x2, cy + y2);
                started = true;
              } else {
                ctx.lineTo(cx + x2, cy + y2);
              }
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = rIdx === 0 ? 1 : 0.8;
          ctx.setLineDash(rIdx === 0 ? [4, 6] : [2, 8]);
          ctx.stroke();
          ctx.setLineDash([]);
        });

        // Floating 3D geometric data nodes along orbital rings
        for (const node of orbitalNodes) {
          const ring = rings[node.ring];
          const a = node.angleOffset + st.time * node.speed;
          const ox = Math.cos(a) * ring.rad;
          const oz = Math.sin(a) * ring.rad;
          const y1 = -oz * Math.sin(ring.tiltX);
          const z1 = oz * Math.cos(ring.tiltX);
          const x2 = ox * Math.cos(ring.tiltZ) - y1 * Math.sin(ring.tiltZ);
          const y2 = ox * Math.sin(ring.tiltZ) + y1 * Math.cos(ring.tiltZ);

          if ((z1 >= 0) !== frontHalf) continue;
          const alpha = frontHalf ? 0.82 : 0.28;
          ctx.fillStyle =
            node.ring === 0
              ? `rgba(36, 124, 131, ${alpha})`
              : `rgba(233, 154, 56, ${alpha})`;
          ctx.beginPath();
          ctx.arc(cx + x2, cy + y2, node.size, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawOrbitalLayer(false);

      // 3. Earth Sphere Base with directional atmospheric lighting
      const sphereGrad = ctx.createRadialGradient(
        cx - R * 0.34,
        cy - R * 0.32,
        R * 0.08,
        cx,
        cy,
        R
      );
      sphereGrad.addColorStop(0, "#183B47");
      sphereGrad.addColorStop(0.55, "#0D1D2A");
      sphereGrad.addColorStop(0.92, "#080E15");
      sphereGrad.addColorStop(1, "#0B2430");

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();
      ctx.clip();

      // 4. Subtle Graticule (Latitude & Longitude Lines)
      ctx.strokeStyle = "rgba(36, 124, 131, 0.16)";
      ctx.lineWidth = 0.7;

      // Parallels (latitudes)
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let pen = false;
        for (let lon = -180; lon <= 180; lon += 10) {
          const [ux, uy, uz] = latLonToUnitVec(lat, lon);
          const [rx, ry, rz] = rotatePoint(ux, uy, uz, st.rotY, st.rotX);
          if (rz > -0.05) {
            const sx = cx + rx * R;
            const sy = cy - ry * R;
            if (!pen) {
              ctx.moveTo(sx, sy);
              pen = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            pen = false;
          }
        }
        ctx.stroke();
      }

      // Meridians (longitudes)
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let pen = false;
        for (let lat = -80; lat <= 80; lat += 10) {
          const [ux, uy, uz] = latLonToUnitVec(lat, lon);
          const [rx, ry, rz] = rotatePoint(ux, uy, uz, st.rotY, st.rotX);
          if (rz > -0.05) {
            const sx = cx + rx * R;
            const sy = cy - ry * R;
            if (!pen) {
              ctx.moveTo(sx, sy);
              pen = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          } else {
            pen = false;
          }
        }
        ctx.stroke();
      }

      // 5. Real Continental Landmasses & Glowing Borders
      for (const poly of continentUnits) {
        const projected = [];
        let visibleCount = 0;
        for (const [ux, uy, uz] of poly) {
          const [rx, ry, rz] = rotatePoint(ux, uy, uz, st.rotY, st.rotX);
          if (rz > -0.08) visibleCount++;
          // Clamp slightly back-facing vertices to the sphere limb for smooth silhouette wrap
          const len = Math.hypot(rx, ry) || 1;
          const sx = rz >= 0 ? cx + rx * R : cx + (rx / len) * R;
          const sy = rz >= 0 ? cy - ry * R : cy - (ry / len) * R;
          projected.push([sx, sy, rz]);
        }
        if (visibleCount < 2) continue;

        ctx.beginPath();
        for (let i = 0; i < projected.length; i++) {
          const [sx, sy] = projected[i];
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(18, 49, 58, 0.72)";
        ctx.fill();
        ctx.strokeStyle = "rgba(60, 166, 174, 0.52)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Subtle atmospheric rim shadow + highlight inside sphere
      const rimGrad = ctx.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
      rimGrad.addColorStop(0, "rgba(0,0,0,0)");
      rimGrad.addColorStop(0.86, "rgba(36, 124, 131, 0.14)");
      rimGrad.addColorStop(1, "rgba(233, 154, 56, 0.22)");
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Outer crisp atmospheric ring border
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(36, 124, 131, 0.55)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // 6. Real-Data 3D Great-Circle Connection Arcs (ONLY from real co-mentioned articles)
      for (const arc of arcs) {
        const [ax, ay, az] = arc.from.unit;
        const [bx, by, bz] = arc.to.unit;

        const steps = 22;
        const pts = [];
        let anyFront = false;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          // Interpolate on sphere + smooth altitude lift
          const ix = ax * (1 - t) + bx * t;
          const iy = ay * (1 - t) + by * t;
          const iz = az * (1 - t) + bz * t;
          const invLen = 1 / (Math.hypot(ix, iy, iz) || 1);
          const lift = 1 + Math.sin(t * Math.PI) * 0.18;
          const [rx, ry, rz] = rotatePoint(
            ix * invLen * lift,
            iy * invLen * lift,
            iz * invLen * lift,
            st.rotY,
            st.rotX
          );
          if (rz > 0.04) anyFront = true;
          pts.push([cx + rx * R, cy - ry * R, rz]);
        }

        if (!anyFront) continue;

        const isHighlighted =
          selCountry === arc.from.name ||
          selCountry === arc.to.name ||
          hover?.name === arc.from.name ||
          hover?.name === arc.to.name;

        ctx.beginPath();
        let pen = false;
        for (const [px, py, pz] of pts) {
          if (pz > 0.02) {
            if (!pen) {
              ctx.moveTo(px, py);
              pen = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            pen = false;
          }
        }
        ctx.strokeStyle = isHighlighted
          ? "rgba(233, 154, 56, 0.78)"
          : "rgba(36, 124, 131, 0.44)";
        ctx.lineWidth = isHighlighted ? 1.5 : 1;
        ctx.stroke();

        // Moving data pulse packet traveling along the real arc
        if (!st.reducedMotion) {
          const pulsePos = ((st.time * 0.28 + arc.phase) % 1) * steps;
          const idx0 = Math.min(steps - 1, Math.floor(pulsePos));
          const frac = pulsePos - idx0;
          const p0 = pts[idx0];
          const p1 = pts[idx0 + 1];
          const pz = p0[2] * (1 - frac) + p1[2] * frac;
          if (pz > 0.08) {
            const px = p0[0] * (1 - frac) + p1[0] * frac;
            const py = p0[1] * (1 - frac) + p1[1] * frac;
            ctx.fillStyle = isHighlighted ? "#F2A64A" : "#E99A38";
            ctx.beginPath();
            ctx.arc(px, py, isHighlighted ? 2.6 : 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 7. Illuminated Real Country Location Markers (sorted back-to-front)
      const projectedMarkers = [];
      for (const node of nodes) {
        const [rx, ry, rz] = rotatePoint(
          node.unit[0],
          node.unit[1],
          node.unit[2],
          st.rotY,
          st.rotX
        );
        if (rz <= 0.06) continue;
        projectedMarkers.push({
          node,
          x: cx + rx * R,
          y: cy - ry * R,
          z: rz
        });
      }
      projectedMarkers.sort((a, b) => a.z - b.z);
      st.projectedMarkers = projectedMarkers;

      const showLabelsForAll = projectedMarkers.length <= 16;

      for (const m of projectedMarkers) {
        const isSelected = selCountry === m.node.name || st.pulseCountry === m.node.name;
        const isHovered = hover?.name === m.node.name;
        const hasLiveNews = m.node.count > 0;
        const radius = isSelected || isHovered ? 4.4 : hasLiveNews ? 3.2 : 2.3;

        // Radar pulse ring on active/selected/top hubs
        if (!st.reducedMotion && (isSelected || isHovered || (hasLiveNews && m.node.count >= 4))) {
          const pulsePhase = (st.time * 0.9 + m.node.lon * 0.02) % 1;
          const pulseR = radius + pulsePhase * (isSelected || isHovered ? 13 : 8);
          const pulseAlpha = (1 - pulsePhase) * (isSelected || isHovered ? 0.65 : 0.32);
          ctx.beginPath();
          ctx.arc(m.x, m.y, pulseR, 0, Math.PI * 2);
          ctx.strokeStyle =
            isSelected || isHovered
              ? `rgba(233, 154, 56, ${pulseAlpha})`
              : `rgba(36, 124, 131, ${pulseAlpha})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Outer halo
        ctx.beginPath();
        ctx.arc(m.x, m.y, radius + 2.2, 0, Math.PI * 2);
        ctx.fillStyle =
          isSelected || isHovered
            ? "rgba(233, 154, 56, 0.28)"
            : hasLiveNews
              ? "rgba(233, 154, 56, 0.14)"
              : "rgba(36, 124, 131, 0.14)";
        ctx.fill();

        // Core illuminated marker
        ctx.beginPath();
        ctx.arc(m.x, m.y, radius, 0, Math.PI * 2);
        ctx.fillStyle =
          isSelected || isHovered
            ? "#E99A38"
            : hasLiveNews
              ? "#F2A64A"
              : "#247C83";
        ctx.fill();
        ctx.strokeStyle = "#080E15";
        ctx.lineWidth = 1;
        ctx.stroke();

        // Crisp ISO label for selected, hovered, or high-signal countries facing front
        if (isSelected || isHovered || (m.z > 0.42 && (showLabelsForAll || m.node.count >= 3))) {
          const label = isSelected || isHovered ? m.node.name.toUpperCase() : m.node.iso2;
          ctx.font = isSelected || isHovered ? "700 10px ui-monospace, monospace" : "600 8.5px ui-monospace, monospace";
          const tw = ctx.measureText(label).width;
          const lx = m.x + 7;
          const ly = m.y - 6;

          ctx.fillStyle = isSelected || isHovered ? "rgba(8, 14, 21, 0.92)" : "rgba(8, 14, 21, 0.72)";
          ctx.fillRect(lx - 3, ly - 8, tw + 6, 12);
          ctx.strokeStyle = isSelected || isHovered ? "rgba(233, 154, 56, 0.85)" : "rgba(36, 124, 131, 0.45)";
          ctx.lineWidth = 0.75;
          ctx.strokeRect(lx - 3, ly - 8, tw + 6, 12);

          ctx.fillStyle = isSelected || isHovered ? "#F2A64A" : "#F3F2ED";
          ctx.fillText(label, lx, ly + 1);
        }
      }

      // Clear temporary pulse after expiry
      if (st.pulseCountry && nowMs > st.pulseUntil && selCountry !== st.pulseCountry) {
        st.pulseCountry = null;
      }

      // 8. Front half of 3D Orbital Rings & floating data nodes (z >= 0)
      drawOrbitalLayer(true);
    };

    let frameId = 0;
    let lastTs = performance.now();

    const loop = (ts) => {
      frameId = requestAnimationFrame(loop);
      if (!st.inView || document.hidden) {
        lastTs = ts;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      drawFrame(ts, dt);
    };

    // Draw initial frame immediately
    drawFrame(performance.now(), 0.016);
    frameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
      io.disconnect();
    };
  }, [continentUnits, orbitalNodes]);

  // Hit-testing helper for country markers on the 3D globe
  const findNearestMarker = useCallback((clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    let closest = null;
    let bestDist = 20; // Generous 20px touch/click radius
    for (const m of animRef.current.projectedMarkers) {
      const d = Math.hypot(m.x - x, m.y - y);
      if (d < bestDist) {
        bestDist = d;
        closest = m.node;
      }
    }
    return closest;
  }, []);

  const handlePointerDown = (e) => {
    const st = animRef.current;
    st.dragging = true;
    st.dragMoved = false;
    st.targetRotY = null;
    st.targetRotX = null;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.velY = 0;
    st.velX = 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const st = animRef.current;
    if (st.dragging) {
      const dx = e.clientX - st.lastX;
      const dy = e.clientY - st.lastY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) st.dragMoved = true;
      st.rotY += dx * 0.0065;
      st.rotX = Math.max(-1.05, Math.min(1.05, st.rotX + dy * 0.0055));
      st.velY = dx * 0.003;
      st.velX = dy * 0.0025;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      return;
    }

    const hit = findNearestMarker(e.clientX, e.clientY);
    setHoveredPin((prev) => (prev?.name === hit?.name ? prev : hit));
  };

  const handlePointerUp = (e) => {
    const st = animRef.current;
    const wasDrag = st.dragMoved;
    st.dragging = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (!wasDrag) {
      const hit = findNearestMarker(e.clientX, e.clientY);
      if (hit) {
        // Smooth cinematic rotation & subtle zoom toward selected country
        st.targetRotY = -hit.lon * DEG2RAD;
        st.targetRotX = Math.max(-0.85, Math.min(0.85, hit.lat * DEG2RAD));
        st.targetZoom = Math.max(st.targetZoom, 1.12);
        setZoomScale(st.targetZoom);
        st.pulseCountry = hit.name;
        st.pulseUntil = performance.now() + 2600;
        setFocusedCountry(hit);
        onSelectCountry?.(hit.name, e);
      }
    }
  };

  const activeInfo = hoveredPin || focusedCountry;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-[#080E15] select-none overflow-hidden"
    >
      {/* Subtle tactical coordinate backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 50%, rgba(36, 124, 131, 0.2) 0%, transparent 72%)"
        }}
      />

      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          animRef.current.dragging = false;
        }}
        onPointerLeave={() => {
          animRef.current.dragging = false;
          setHoveredPin(null);
        }}
        aria-label="Interactive 3D Geopolitical Intelligence Globe. Drag to rotate and click country markers for live intelligence."
        className={`block w-full h-full touch-pan-y ${
          hoveredPin ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
        }`}
      />

      {/* Top-Left Minimal Live Data Readout */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em]">
        <span className="px-2 py-0.5 bg-[#080E15]/85 border border-[#247C83]/60 text-[#F3F2ED]">
          3D INTELLIGENCE GLOBE · {countryNodes.length} NATIONS
        </span>
        {realArcs.length > 0 && (
          <span className="hidden sm:inline px-2 py-0.5 bg-[#080E15]/85 border border-[#E99A38]/45 text-[#E99A38] tabular-nums">
            {realArcs.length} LIVE WIRE LINKS
          </span>
        )}
      </div>

      {/* Top-Right Compact Zoom & Reset Controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1 font-mono text-[10px]">
        <button
          type="button"
          onClick={() => handleZoom(0.14)}
          aria-label="Zoom in globe"
          title="Zoom in"
          className="w-7 h-7 flex items-center justify-center bg-[#101923]/90 hover:bg-[#12313A] text-[#F3F2ED] border border-[#247C83]/60 hover:border-[#E99A38] transition-colors"
        >
          <ZoomIn size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-0.14)}
          aria-label="Zoom out globe"
          title="Zoom out"
          className="w-7 h-7 flex items-center justify-center bg-[#101923]/90 hover:bg-[#12313A] text-[#F3F2ED] border border-[#247C83]/60 hover:border-[#E99A38] transition-colors"
        >
          <ZoomOut size={12} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset globe view"
          title="Reset view"
          className="w-7 h-7 flex items-center justify-center bg-[#101923]/90 hover:bg-[#12313A] text-[#F3F2ED] border border-[#247C83]/60 hover:border-[#E99A38] transition-colors"
        >
          <RotateCcw size={11} aria-hidden="true" />
        </button>
      </div>

      {/* Bottom-Left Contextual Hover / Focused Country Readout */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
        {activeInfo ? (
          <div className="bg-[#080E15]/92 border border-[#E99A38]/70 px-3 py-1.5 text-[#F3F2ED] max-w-xs">
            <p className="font-mono text-[10.5px] font-bold flex items-center gap-1.5">
              <span>{activeInfo.flag}</span>
              <span className="text-[#F2A64A]">{activeInfo.name}</span>
              <span className="text-[#247C83]">· {activeInfo.iso2}</span>
            </p>
            <p className="font-mono text-[9.5px] text-[#AAB6C0] tabular-nums mt-0.5">
              {activeInfo.region} · {activeInfo.count}{" "}
              {activeInfo.count === 1 ? "live dispatch" : "live dispatches"} · Click to inspect
            </p>
          </div>
        ) : (
          <span className="font-mono text-[9.5px] text-[#AAB6C0]/85 bg-[#080E15]/75 border border-[#1E2E3B] px-2.5 py-1">
            Drag to rotate · Click any marker for Country Intelligence
          </span>
        )}

        <span className="hidden sm:inline font-mono text-[9.5px] text-[#AAB6C0]/75 tabular-nums bg-[#080E15]/75 border border-[#1E2E3B] px-2 py-1">
          {Math.round(zoomScale * 100)}%
        </span>
      </div>
    </div>
  );
}
