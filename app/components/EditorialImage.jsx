"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  normalizeImageUrl,
  upgradePublisherImageUrl,
  buildResponsiveSrcSet,
  isLowValueImageUrl,
  resolveRenderableImageUrl
} from "../lib/imageQuality";

const VARIANT_CONFIG = {
  hero: {
    targetWidth: 1200,
    sizes: "(max-width: 1024px) 100vw, 880px",
    minFullBleedWidth: 520,
    defaultAspect: "aspect-[16/9]"
  },
  article: {
    targetWidth: 1200,
    sizes: "(max-width: 1024px) 100vw, 840px",
    minFullBleedWidth: 520,
    defaultAspect: "aspect-[16/9]"
  },
  feature: {
    targetWidth: 1000,
    sizes: "(max-width: 1024px) 100vw, 720px",
    minFullBleedWidth: 440,
    defaultAspect: "aspect-[16/9]"
  },
  card: {
    targetWidth: 800,
    sizes: "(max-width: 768px) 100vw, 440px",
    minFullBleedWidth: 320,
    defaultAspect: "aspect-[16/10]"
  },
  thumbnail: {
    targetWidth: 480,
    sizes: "(max-width: 640px) 100vw, 200px",
    minFullBleedWidth: 180,
    defaultAspect: ""
  },
  thumb: {
    targetWidth: 480,
    sizes: "(max-width: 640px) 100vw, 200px",
    minFullBleedWidth: 180,
    defaultAspect: "aspect-[4/3]"
  },
  brief: {
    targetWidth: 800,
    sizes: "(max-width: 480px) 100vw, 448px",
    minFullBleedWidth: 220,
    defaultAspect: ""
  }
};

/**
 * EditorialImage — High-resolution, distortion-free image renderer for GEOPOLITIC.IN.
 *
 * - Automatically upgrades unsigned publisher CDN thumbnail URLs to crisp resolutions.
 * - Uses responsive srcSet + sizes where the publisher CDN supports multi-width delivery.
 * - Falls back automatically to the exact original URL if an upgraded variant errors.
 * - Inspects naturalWidth/naturalHeight on load so small/low-res images are NEVER
 *   stretched past their natural sharpness into blurry hero/banner containers.
 * - Removes loading skeleton cleanly upon load so placeholders never linger.
 */
export default function EditorialImage({
  src,
  alt = "",
  variant = "card",
  aspectClass,
  sizes,
  priority = false,
  fallbackKicker = "GEOPOLITIC.IN · INTELLIGENCE DISPATCH",
  fallbackRegion = "GLOBAL",
  fallbackTitle = "", // Retained in props signature for backwards compatibility; never rendered as an image replacement
  className = "",
  imgClassName = "",
  onUnavailable,
  children
}) {
  void fallbackTitle;
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.card;
  const isBrief = variant === "brief";
  const imgRef = useRef(null);

  const onUnavailableRef = useRef(onUnavailable);
  useEffect(() => {
    onUnavailableRef.current = onUnavailable;
  }, [onUnavailable]);

  const { originalUrl, upgradedUrl, proxiedUrl, srcSet } = useMemo(() => {
    const clean = normalizeImageUrl(src);
    if (!clean || isLowValueImageUrl(clean)) {
      return { originalUrl: null, upgradedUrl: null, proxiedUrl: null, srcSet: undefined };
    }
    const upgraded = upgradePublisherImageUrl(clean, cfg.targetWidth) || clean;
    const renderOriginal = resolveRenderableImageUrl(clean);
    const renderUpgraded = resolveRenderableImageUrl(upgraded);
    const isAlreadyProxied = renderUpgraded?.startsWith("/api/image-proxy");
    const fallbackProxy = !isAlreadyProxied
      ? `/api/image-proxy?url=${encodeURIComponent(clean)}`
      : null;
    const computedSrcSet = isAlreadyProxied ? undefined : buildResponsiveSrcSet(clean);
    return {
      originalUrl: renderOriginal,
      upgradedUrl: renderUpgraded,
      proxiedUrl: fallbackProxy,
      srcSet: computedSrcSet
    };
  }, [src, cfg.targetWidth]);

  // 0 = upgraded high-res URL, 1 = original raw URL, 2 = server proxy fallback, 3 = branded fallback
  const [stage, setStage] = useState(originalUrl ? 0 : 3);
  const [isLoaded, setIsLoaded] = useState(false);
  const [naturalDims, setNaturalDims] = useState({ width: 0, height: 0 });

  // Reset cleanly whenever the source image changes
  useEffect(() => {
    setStage(originalUrl ? 0 : 3);
    setIsLoaded(false);
    setNaturalDims({ width: 0, height: 0 });
  }, [originalUrl]);

  const activeSrc =
    stage === 0 ? upgradedUrl : stage === 1 ? originalUrl : stage === 2 ? proxiedUrl : null;
  const activeSrcSet = stage === 0 ? srcSet : undefined;

  const advanceFallbackStage = useCallback(() => {
    if (stage === 0 && originalUrl && (upgradedUrl !== originalUrl || Boolean(srcSet))) {
      setStage(1);
      setIsLoaded(false);
    } else if (stage < 2 && proxiedUrl) {
      setStage(2);
      setIsLoaded(false);
    } else {
      setStage(3);
      setIsLoaded(true);
      if (typeof onUnavailableRef.current === "function") {
        onUnavailableRef.current();
      }
    }
  }, [stage, originalUrl, upgradedUrl, proxiedUrl, srcSet]);

  const inspectLoadedImage = useCallback(
    (imgEl) => {
      if (!imgEl) return;
      const nw = imgEl.naturalWidth || 0;
      const nh = imgEl.naturalHeight || 0;
      if (nw === 0 || nh === 0) return;

      // Reject tiny tracking pixels, favicons, or micro-badges
      if (nw < 120 || nh < 75) {
        advanceFallbackStage();
        return;
      }

      setNaturalDims((prev) => (prev.width === nw && prev.height === nh ? prev : { width: nw, height: nh }));
      setIsLoaded(true);
    },
    [advanceFallbackStage]
  );

  // Handle images that already loaded OR already errored before React hydration completed
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete) return;
    if (el.naturalWidth > 0) {
      inspectLoadedImage(el);
    } else {
      advanceFallbackStage();
    }
  }, [activeSrc, activeSrcSet, inspectLoadedImage, advanceFallbackStage]);

  // Prevent stretching genuinely small source images across large containers
  const isSmallForSlot =
    !isBrief &&
    isLoaded &&
    naturalDims.width > 0 &&
    naturalDims.width < cfg.minFullBleedWidth;

  const resolvedAspect = aspectClass !== undefined ? aspectClass : cfg.defaultAspect;
  const surfaceBg = isBrief ? "bg-[#080E15]" : "bg-[#F3F3F2] dark:bg-[#101923]";
  const wrapperClass = `relative block w-full overflow-hidden ${surfaceBg} isolate ${resolvedAspect} ${className}`.trim();

  if (stage === 3 || !activeSrc) {
    return (
      <div className={wrapperClass}>
        <div
          className={`w-full h-full ${
            isBrief
              ? "bg-[#101923] border-b border-[#1E2E3B] text-[#F3F2ED]"
              : "bg-[#F5F5F4] dark:bg-[#101923] border-b border-[#E5E7EB] dark:border-[#12313A] text-[#111111] dark:text-[#F3F2ED]"
          } p-4 sm:p-5 flex flex-col justify-between relative`}
        >
          <div
            className={`flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] uppercase font-semibold ${
              isBrief ? "text-[#E99A38]" : "text-[#C81E1E] dark:text-[#E99A38]"
            }`}
          >
            <span className="truncate">{fallbackKicker}</span>
            <span
              className={`shrink-0 ${
                isBrief ? "text-[#AAB6C0]" : "text-[#525252] dark:text-[#AAB6C0]"
              }`}
            >
              {fallbackRegion}
            </span>
          </div>

          <div className="my-auto flex items-center justify-center py-2" aria-hidden="true">
            <svg
              viewBox="0 0 64 64"
              fill="none"
              className={`w-10 h-10 sm:w-12 sm:h-12 ${
                isBrief ? "text-[#247C83]/45" : "text-[#9CA3AF]/55 dark:text-[#247C83]/45"
              }`}
            >
              <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="1.5" />
              <ellipse cx="32" cy="32" rx="10" ry="22" stroke="currentColor" strokeWidth="1.25" />
              <line x1="10" y1="32" x2="54" y2="32" stroke="currentColor" strokeWidth="1.25" />
              <line x1="14" y1="22" x2="50" y2="22" stroke="currentColor" strokeWidth="1" />
              <line x1="14" y1="42" x2="50" y2="42" stroke="currentColor" strokeWidth="1" />
            </svg>
          </div>

          {isBrief ? (
            <div className="h-6" aria-hidden="true" />
          ) : (
            <div className="flex items-center justify-between font-mono text-[9.5px] tracking-[0.16em] text-[#525252] dark:text-[#AAB6C0] uppercase">
              <span>GEOPOLITIC.IN</span>
              <span className="text-[#111111] dark:text-[#247C83]">VERIFIED DISPATCH</span>
            </div>
          )}
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className={wrapperClass}>
      {/* Clean subtle loading shimmer that unmounts completely once image finishes loading */}
      {!isLoaded && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${
            isBrief ? "bg-[#101923]" : "bg-[#EFEFED] dark:bg-[#101923]"
          } geo-skeleton-shimmer`}
        />
      )}

      {isSmallForSlot ? (
        /* Framed native-resolution presentation so small photos stay crisp and are NEVER stretched */
        <div className="w-full h-full bg-[#F5F5F4] dark:bg-[#080E15] flex items-center justify-center p-3 sm:p-4">
          <img
            ref={imgRef}
            src={activeSrc}
            alt={alt}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={(e) => inspectLoadedImage(e.currentTarget)}
            onError={advanceFallbackStage}
            style={{ maxWidth: `${naturalDims.width}px`, maxHeight: "100%" }}
            className={`w-auto h-auto max-h-full object-contain border border-[#E5E7EB] dark:border-[#12313A] transition-opacity duration-200 ease-out ${
              isLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>
      ) : (
        <img
          ref={imgRef}
          src={activeSrc}
          srcSet={activeSrcSet}
          sizes={sizes || cfg.sizes}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => inspectLoadedImage(e.currentTarget)}
          onError={advanceFallbackStage}
          className={`editorial-photo w-full h-full object-cover object-center ${
            isLoaded ? "opacity-100" : "opacity-0"
          } ${imgClassName}`.trim()}
        />
      )}

      {children}
    </div>
  );
}
