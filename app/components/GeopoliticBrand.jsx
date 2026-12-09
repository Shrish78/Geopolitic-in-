import React from "react";

/**
 * Custom cartographic globe emblem for GEOPOLITIC.IN.
 * Precision compass ring, latitude/longitude meridians, and champagne-gold
 * strategic coordinate node — crisp at every viewport size with zero neon clutter.
 */
export function GeopoliticEmblem({ size = 32, className = "", forceDark = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      {/* Outer compass bezel */}
      <circle
        cx="18"
        cy="18"
        r="16.25"
        className={
          forceDark
            ? "stroke-[#293B50] fill-[#0B1524]"
            : "stroke-[#C4CEDB] dark:stroke-[#293B50] fill-[#F4F2EC] dark:fill-[#0B1524]"
        }
        strokeWidth="1.2"
      />

      {/* Four subtle cardinal compass ticks */}
      <path
        d="M18 1.5V3.9M18 32.1V34.5M1.5 18H3.9M32.1 18H34.5"
        className={
          forceDark
            ? "stroke-[#E6BD72]"
            : "stroke-[#9E762A] dark:stroke-[#E6BD72]"
        }
        strokeWidth="1.25"
        strokeLinecap="round"
      />

      {/* Inner globe sphere */}
      <circle
        cx="18"
        cy="18"
        r="11.2"
        className={
          forceDark
            ? "fill-[#132238] stroke-[#779AB8]"
            : "fill-[#EBF0F5] dark:fill-[#132238] stroke-[#3B6282] dark:stroke-[#779AB8]"
        }
        strokeWidth="1.15"
      />

      {/* Prime meridian & longitude ellipse */}
      <ellipse
        cx="18"
        cy="18"
        rx="5.4"
        ry="11.1"
        className={
          forceDark
            ? "stroke-[#779AB8]/80"
            : "stroke-[#3B6282]/75 dark:stroke-[#779AB8]/80"
        }
        strokeWidth="1"
      />
      <line
        x1="18"
        y1="6.9"
        x2="18"
        y2="29.1"
        className={
          forceDark
            ? "stroke-[#779AB8]/55"
            : "stroke-[#3B6282]/50 dark:stroke-[#779AB8]/55"
        }
        strokeWidth="0.9"
      />

      {/* Equatorial & tropic latitude parallels */}
      <line
        x1="6.9"
        y1="18"
        x2="29.1"
        y2="18"
        className={
          forceDark
            ? "stroke-[#779AB8]/80"
            : "stroke-[#3B6282]/75 dark:stroke-[#779AB8]/80"
        }
        strokeWidth="1"
      />
      <path
        d="M8.8 12.6C11.6 13.7 14.7 14.3 18 14.3C21.3 14.3 24.4 13.7 27.2 12.6"
        className={
          forceDark
            ? "stroke-[#779AB8]/65"
            : "stroke-[#3B6282]/60 dark:stroke-[#779AB8]/65"
        }
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <path
        d="M8.8 23.4C11.6 22.3 14.7 21.7 18 21.7C21.3 21.7 24.4 22.3 27.2 23.4"
        className={
          forceDark
            ? "stroke-[#779AB8]/65"
            : "stroke-[#3B6282]/60 dark:stroke-[#779AB8]/65"
        }
        strokeWidth="0.9"
        strokeLinecap="round"
      />

      {/* Strategic gold meridian arc & coordinate beacon */}
      <path
        d="M10.5 25.5C14.8 21.2 19.8 16.5 24.8 11.4"
        className={
          forceDark
            ? "stroke-[#E6BD72]/90"
            : "stroke-[#9E762A] dark:stroke-[#E6BD72]/90"
        }
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle
        cx="25.2"
        cy="11"
        r="2.2"
        className={
          forceDark
            ? "fill-[#E6BD72] stroke-[#0B1524]"
            : "fill-[#9E762A] dark:fill-[#E6BD72] stroke-white dark:stroke-[#0B1524]"
        }
        strokeWidth="1"
      />
    </svg>
  );
}

/**
 * Unified editorial wordmark + custom globe emblem for GEOPOLITIC.IN.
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
      emblem: 26,
      text: "text-[16px] sm:text-[18px]",
      gap: "gap-2",
      tagline: "text-[8.5px] tracking-[0.15em]"
    },
    md: {
      emblem: 32,
      text: "text-[17px] sm:text-[21px] lg:text-[22px]",
      gap: "gap-2.5",
      tagline: "text-[9px] tracking-[0.17em]"
    },
    lg: {
      emblem: 38,
      text: "text-xl sm:text-2xl",
      gap: "gap-3",
      tagline: "text-[10px] tracking-[0.18em]"
    }
  };

  const cfg = sizes[size] || sizes.md;
  const HeadingTag = as;

  const mainTextClass = forceDark
    ? "text-[#F1F0EB]"
    : "text-[#0B1524] dark:text-[#F1F0EB]";
  const goldAccentClass = forceDark
    ? "text-[#E6BD72]"
    : "text-[#9E762A] dark:text-[#E6BD72]";
  const taglineColorClass = forceDark
    ? "text-[#779AB8]"
    : "text-[#5C6E85] dark:text-[#779AB8]";

  return (
    <div className={`inline-flex items-center ${cfg.gap} min-w-0 ${className}`.trim()}>
      <GeopoliticEmblem size={cfg.emblem} forceDark={forceDark} />
      <div className="min-w-0">
        <HeadingTag
          className={`font-serif font-bold tracking-[0.04em] leading-none whitespace-nowrap ${cfg.text} ${mainTextClass}`}
        >
          GEOPOLITIC<span className={goldAccentClass}>.IN</span>
        </HeadingTag>
        {showTagline && (
          <p
            className={`mt-1 font-mono uppercase truncate leading-none ${cfg.tagline} ${taglineColorClass} ${taglineClassName}`.trim()}
          >
            BEYOND THE HEADLINES. INTO THE INTELLIGENCE.
          </p>
        )}
      </div>
    </div>
  );
}
