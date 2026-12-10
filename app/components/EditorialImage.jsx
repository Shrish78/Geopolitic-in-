"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  normalizeImageUrl,
  upgradePublisherImageUrl,
  buildResponsiveSrcSet,
  isLowValueImageUrl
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
    minFullBleedWidth: 320,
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
  fallbackTitle = "",
  className = "",
  imgClassName = "",
  onUnavailable,
  children
}) {
  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.card;
  const imgRef = useRef(null);

  const { originalUrl, upgradedUrl, srcSet } = useMemo(() => {
    const clean = normalizeImageUrl(src);
    if (!clean || isLowValueImageUrl(clean)) {
      return { originalUrl: null, upgradedUrl: null, srcSet: undefined };
    }
    const upgraded = upgradePublisherImageUrl(clean, cfg.targetWidth) || clean;
    const computedSrcSet = buildResponsiveSrcSet(clean);
    return {
      originalUrl: clean,
      upgradedUrl: upgraded,
      srcSet: computedSrcSet
    };
  }, [src, cfg.targetWidth]);

  // 0 = upgraded high-res URL, 1 = original raw URL fallback, 2 = editorial placeholder
  const [stage, setStage] = useState(originalUrl ? 0 : 2);
  const [isLoaded, setIsLoaded] = useState(false);
  const [naturalDims, setNaturalDims] = useState({ width: 0, height: 0 });

  // Reset cleanly whenever the source image changes
  useEffect(() => {
    setStage(originalUrl ? 0 : 2);
    setIsLoaded(false);
    setNaturalDims({ width: 0, height: 0 });
  }, [originalUrl]);

  const activeSrc = stage === 0 ? upgradedUrl : stage === 1 ? originalUrl : null;
  const activeSrcSet = stage === 0 ? srcSet : undefined;

  const inspectLoadedImage = useCallback(
    (imgEl) => {
      if (!imgEl) return;
      const nw = imgEl.naturalWidth || 0;
      const nh = imgEl.naturalHeight || 0;
      if (nw === 0 || nh === 0) return;

      // Reject tiny tracking pixels, favicons, or micro-badges
      if (nw < 120 || nh < 75) {
        if (stage === 0 && originalUrl && upgradedUrl !== originalUrl) {
          setStage(1);
          setIsLoaded(false);
        } else {
          setStage(2);
          setIsLoaded(true);
          if (typeof onUnavailable === "function") onUnavailable();
        }
        return;
      }

      setNaturalDims({ width: nw, height: nh });
      setIsLoaded(true);
    },
    [stage, originalUrl, upgradedUrl, onUnavailable]
  );

  // Handle images that are already cached/complete on initial hydration
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      inspectLoadedImage(el);
    }
  }, [activeSrc, inspectLoadedImage]);

  const handleError = useCallback(() => {
    if (stage === 0 && originalUrl && upgradedUrl !== originalUrl) {
      setStage(1);
      setIsLoaded(false);
    } else {
      setStage(2);
      setIsLoaded(true);
      if (typeof onUnavailable === "function") onUnavailable();
    }
  }, [stage, originalUrl, upgradedUrl, onUnavailable]);

  // Prevent stretching genuinely small source images across large containers
  const isSmallForSlot =
    isLoaded &&
    naturalDims.width > 0 &&
    naturalDims.width < cfg.minFullBleedWidth;

  const resolvedAspect = aspectClass !== undefined ? aspectClass : cfg.defaultAspect;
  const wrapperClass = `relative block w-full overflow-hidden bg-[#F3F3F2] dark:bg-[#101923] isolate ${resolvedAspect} ${className}`.trim();

  if (stage === 2 || !activeSrc) {
    return (
      <div className={wrapperClass}>
        <div className="w-full h-full bg-[#F5F5F4] dark:bg-[#101923] border-b border-[#E5E7EB] dark:border-[#12313A] p-5 sm:p-6 flex flex-col justify-between text-[#111111] dark:text-[#F3F2ED]">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] text-[#C81E1E] dark:text-[#E99A38] uppercase font-semibold">
            <span className="truncate">{fallbackKicker}</span>
            <span className="shrink-0 text-[#525252] dark:text-[#AAB6C0]">{fallbackRegion}</span>
          </div>

          {fallbackTitle ? (
            <p className="font-serif text-lg sm:text-xl font-bold leading-snug text-[#111111] dark:text-[#F3F2ED] line-clamp-3 max-w-xl my-2">
              {fallbackTitle}
            </p>
          ) : (
            <div className="w-10 h-[2px] bg-[#C81E1E] dark:bg-[#E99A38] my-auto" />
          )}

          <div className="flex items-center justify-between font-mono text-[9.5px] tracking-[0.16em] text-[#525252] dark:text-[#AAB6C0] uppercase">
            <span>GEOPOLITIC.IN</span>
            <span className="text-[#111111] dark:text-[#247C83]">VERIFIED BRIEF</span>
          </div>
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
          className="absolute inset-0 bg-[#EFEFED] dark:bg-[#101923] animate-pulse"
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
            onError={handleError}
            style={{ maxWidth: `${naturalDims.width}px`, maxHeight: "100%" }}
            className={`w-auto h-auto max-h-full object-contain border border-[#E5E7EB] dark:border-[#12313A] transition-opacity duration-300 ${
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
          onError={handleError}
          className={`editorial-photo w-full h-full object-cover object-center transition-opacity duration-300 ${
            isLoaded ? "opacity-100" : "opacity-0"
          } ${imgClassName}`.trim()}
        />
      )}

      {children}
    </div>
  );
}
