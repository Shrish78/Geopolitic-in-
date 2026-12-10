import React from "react";

const HIGHLIGHT_REGEX =
  /\b(India|China|Russia|Ukraine|United States|U\.S\.|US|Israel|Iran|Gaza|Taiwan|Japan|Europe|EU|NATO|BRICS|UN|QUAD|G7|G20|OPEC|IMF|Pakistan|North Korea|South Korea|Middle East|Indo-Pacific|Red Sea|South China Sea|Sanctions|Tariffs|Ceasefire|Nuclear|Treaty|Summit|Missile|Defence|Defense|Border|Trade War|Oil|Energy|Security|Diplomacy|Alliance|Conflict|Elections?|Parliament)\b/i;

/**
 * Renders a crisp editorial serif headline with a single restrained yellow
 * rectangular highlight on the most salient geopolitical keyword (White Mode)
 * or warm amber highlight in Night Mode.
 */
export default function HighlightedHeadline({ text = "", enabled = true }) {
  const str = String(text || "");
  if (!enabled || !str) return str;

  const match = str.match(HIGHLIGHT_REGEX);
  if (!match || match.index === undefined) return str;

  const start = match.index;
  const end = start + match[0].length;

  return (
    <>
      {str.slice(0, start)}
      <mark className="bg-[#FDE047] text-[#111111] dark:bg-[#E99A38]/25 dark:text-[#F2A64A] px-1 py-0 rounded-none font-bold [box-decoration-break:clone]">
        {str.slice(start, end)}
      </mark>
      {str.slice(end)}
    </>
  );
}
