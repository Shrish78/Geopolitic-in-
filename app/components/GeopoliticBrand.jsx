import React from "react";

/**
 * Original text-only GEOPOLITIC.IN editorial wordmark.
 * Strictly preserves original typography and identity with NO added logo icon.
 */
export default function GeopoliticBrand({
  size = "md",
  showTagline = false,
  taglineClassName = "",
  as = "span",
  forceDark = false,
  className = ""
}) {
  const sizes = {
    sm: {
      text: "text-lg sm:text-xl",
      tagline: "text-[8.5px] tracking-[0.16em]"
    },
    md: {
      text: "text-xl sm:text-2xl",
      tagline: "text-[9px] tracking-[0.18em]"
    },
    lg: {
      text: "text-2xl sm:text-[26px]",
      tagline: "text-[10px] tracking-[0.18em]"
    }
  };

  const cfg = sizes[size] || sizes.md;
  const HeadingTag = as;

  const mainTextClass = forceDark
    ? "text-[#F3F2ED]"
    : "text-[#111111] dark:text-[#F3F2ED]";
  const accentClass = forceDark
    ? "text-[#E99A38]"
    : "text-[#C81E1E] dark:text-[#E99A38]";
  const taglineColorClass = forceDark
    ? "text-[#AAB6C0]"
    : "text-[#555555] dark:text-[#AAB6C0]";

  return (
    <div className={`min-w-0 ${className}`.trim()}>
      <HeadingTag
        className={`font-serif font-bold tracking-[0.02em] leading-none whitespace-nowrap ${cfg.text} ${mainTextClass}`}
      >
        GEOPOLITIC<span className={accentClass}>.IN</span>
      </HeadingTag>
      {showTagline && (
        <p
          className={`mt-1 font-mono uppercase truncate leading-none ${cfg.tagline} ${taglineColorClass} ${taglineClassName}`.trim()}
        >
          BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
        </p>
      )}
    </div>
  );
}
