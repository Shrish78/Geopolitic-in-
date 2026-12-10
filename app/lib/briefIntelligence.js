/**
 * Structured Geopolitical Brief Intelligence Builder for GEOPOLITIC.IN.
 *
 * Strictly grounded in verified article text (RSS summary, extracted publisher
 * metadata/lead paragraphs, corroborating database dispatches) and curated
 * country reference profiles.
 *
 * Rules enforced:
 * - Never repeats the headline as the summary.
 * - Never fabricates facts, statistics, quotes, or developments.
 * - Clearly separates Reported Facts from Geopolitical Analysis and Outlook.
 * - Explicitly notes source limitations when full publisher text is unavailable.
 * - Omits irrelevant implication domains instead of padding with filler.
 */

import { getArticleCountries, getCountryProfile } from "./countries.js";
import {
  extractOrganizationsFromArticle,
  findCorroboratingArticles,
  getSafeExternalUrl,
  isDuplicateHeadlineText
} from "./articles.js";
import { isLowValueImageUrl } from "./imageQuality.js";

const EXTRA_STAKEHOLDER_PATTERNS = [
  { name: "United Nations Security Council", re: /\bUN Security Council|UNSC\b/i },
  { name: "World Health Organization (WHO)", re: /\bWorld Health Organization|\bWHO\b/ },
  { name: "European Parliament", re: /\bEuropean Parliament\b/i },
  { name: "U.S. Congress", re: /\b(U\.?S\.?\s+Congress|Senate|House of Representatives)\b/i },
  { name: "White House", re: /\bWhite House\b/i },
  { name: "Kremlin", re: /\bKremlin\b/i },
  { name: "Knesset", re: /\bKnesset\b/i },
  { name: "Parliament of India", re: /\b(Lok Sabha|Rajya Sabha|Indian Parliament)\b/i },
  { name: "Supreme Court", re: /\bSupreme Court\b/i },
  { name: "Ministry of External Affairs (MEA)", re: /\b(Ministry of External Affairs|\bMEA\b)\b/i },
  { name: "National Human Rights Commission (NHRC)", re: /\bNHRC\b/i },
  { name: "Reserve Bank / Central Bank", re: /\b(Reserve Bank|RBI|Federal Reserve|ECB|Central Bank)\b/i }
];

function cleanSentence(raw = "") {
  return String(raw || "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoSentences(text = "") {
  const cleaned = cleanSentence(text);
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘'])/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25);
}

function dedupeTexts(items, headline = "") {
  const out = [];
  const seen = new Set();
  for (const raw of items || []) {
    const text = cleanSentence(raw);
    if (!text || text.length < 28) continue;
    if (headline && isDuplicateHeadlineText(headline, text)) continue;
    const key = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 80);
    if (!key || seen.has(key)) continue;
    // Also skip if virtually identical to an earlier kept item
    const isNearDup = out.some((prev) => isDuplicateHeadlineText(prev, text) || isDuplicateHeadlineText(text, prev));
    if (isNearDup) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

function extractStakeholderOrgs(article, extraText = "") {
  const base = extractOrganizationsFromArticle(article);
  const combined = `${article?.title || ""} ${article?.summary || ""} ${extraText}`;
  const found = new Set(base);
  for (const pat of EXTRA_STAKEHOLDER_PATTERNS) {
    if (pat.re.test(combined)) {
      found.add(pat.name);
    }
  }
  return Array.from(found).slice(0, 8);
}

function buildImplications(article, combinedText, profiles, regionLabel, category) {
  const implications = [];
  const countryNames = profiles.map((p) => p.name);
  const actorLabel =
    countryNames.length > 0
      ? countryNames.slice(0, 3).join(", ")
      : `${regionLabel} actors`;
  const blocs = Array.from(new Set(profiles.flatMap((p) => p.blocs || []))).slice(0, 3);

  const hasEconomicSignal =
    category === "Economy" ||
    category === "Sanctions" ||
    /\b(trade|tariff|tariffs|oil|gas|energy|lng|opec|market|markets|bank|inflation|gdp|budget|investment|export|import|sanction|sanctions|supply chain|semiconductor|mineral|minerals|currency|fta|economic|economy|crore|billion|million|shipping|tanker)\b/i.test(
      combinedText
    );

  const hasSecuritySignal =
    category === "Conflict" ||
    category === "Defense" ||
    /\b(war|military|defense|defence|missile|drone|strike|airstrike|troops|navy|maritime|border|security|cyber|hack|nuclear|ceasefire|hostage|attack|clash|nato|pentagon|insurgent|terror|weapons|arms|strait|hormuz)\b/i.test(
      combinedText
    );

  const hasDiplomaticSignal =
    category === "Diplomacy" ||
    category === "Elections" ||
    category === "Geopolitics" ||
    countryNames.length >= 2 ||
    /\b(diplomat|diplomacy|summit|treaty|embassy|foreign minister|prime minister|president|envoy|bilateral|talks|negotiation|alliance|un|united nations|eu|european union|g20|g7|brics|parliament|coalition|election|sanction|partnership|agreement)\b/i.test(
      combinedText
    );

  if (hasDiplomaticSignal) {
    implications.push({
      domain: "Diplomatic",
      detail:
        countryNames.length >= 2
          ? `Directly engages bilateral or multilateral ties involving ${actorLabel}${
              blocs.length > 0 ? `, intersecting frameworks such as ${blocs.join(", ")}` : ""
            }. Official communiqués and reciprocal state responses will shape the next phase.`
          : `Tests diplomatic positioning and institutional alignment within the ${regionLabel} theater${
              blocs.length > 0 ? ` (${blocs.join(", ")})` : ""
            }.`
    });
  }

  if (hasSecuritySignal) {
    implications.push({
      domain: "Security",
      detail: `Carries defense, deterrence, or operational security implications for ${actorLabel} and neighboring corridors in the ${regionLabel} theater, warranting close monitoring of force posture and escalation signals.`
    });
  }

  if (hasEconomicSignal) {
    implications.push({
      domain: "Economic",
      detail: `Affects trade flows, energy or commodity supply chains, or fiscal and investment conditions connected to ${actorLabel}${
        regionLabel !== "Global" ? ` across the ${regionLabel} economic corridor` : ""
      }.`
    });
  }

  return implications.slice(0, 3);
}

function buildWhyItMatters(article, profiles, category, regionLabel, organizations) {
  const names = profiles.map((p) => p.name);
  const domains = Array.from(new Set(profiles.flatMap((p) => p.strategicDomains || []))).slice(0, 3);
  const blocs = Array.from(new Set(profiles.flatMap((p) => p.blocs || []))).slice(0, 3);
  const catLower = (category || "Geopolitics").toLowerCase();

  if (names.length >= 2) {
    const domainClause =
      domains.length > 0 ? ` across key strategic arenas including ${domains.join(", ")}` : "";
    const blocClause =
      blocs.length > 0 ? ` Multilateral alignment within ${blocs.join(", ")} is also in focus.` : "";
    return `This ${catLower} development brings ${names.slice(0, 3).join(", ")} into direct policy focus within the ${regionLabel} theater${domainClause}.${blocClause}`;
  }

  if (names.length === 1) {
    const p = profiles[0];
    const domainClause =
      domains.length > 0 ? `—particularly around ${domains.slice(0, 2).join(" and ")}` : "";
    const orgClause =
      organizations.length > 0 ? ` Institutions referenced include ${organizations.slice(0, 3).join(", ")}.` : "";
    return `For ${p.name}, this ${catLower} dispatch intersects national priorities in the ${regionLabel} theater${domainClause}.${orgClause}`;
  }

  return `This ${catLower} development in the ${regionLabel} theater is tracked for its potential impact on regional stability, diplomatic coordination, and international policy alignment.`;
}

function buildWhatToWatch(article, profiles, category, regionLabel, organizations, hasCorroboration) {
  const names = profiles.map((p) => p.name);
  const actorLabel = names.length > 0 ? names.slice(0, 3).join(" and ") : `${regionLabel} officials`;
  const watch = [];

  if (category === "Conflict" || category === "Defense") {
    watch.push(`Official defense ministry briefings, operational updates, or de-escalation signals from ${actorLabel}.`);
  } else if (category === "Economy" || category === "Sanctions") {
    watch.push(`Formal policy texts, tariff or trade implementation timelines, and market or central-bank reactions involving ${actorLabel}.`);
  } else if (category === "Elections") {
    watch.push(`Coalition negotiations, legislative votes, and official electoral statements in ${actorLabel}.`);
  } else {
    watch.push(`Follow-on official statements, diplomatic meetings, or policy commitments from ${actorLabel}.`);
  }

  if (organizations.length > 0) {
    watch.push(`Responses or coordinated action from ${organizations.slice(0, 2).join(" and ")} as details develop.`);
  } else if (hasCorroboration) {
    watch.push(`Additional independent reporting from international wires to verify scope and implementation details.`);
  } else {
    watch.push(`Independent corroboration and fuller primary documentation as additional dispatches arrive from the ${regionLabel} desk.`);
  }

  return watch.slice(0, 3);
}

/**
 * Builds a complete, verified 9-part structured Brief for any article.
 * Strictly preserves article-to-image mapping and never fabricates details.
 */
export function buildStructuredBrief(article, allArticles = [], pageMeta = null) {
  const meta = pageMeta || article?._pageMeta || null;
  const headline = cleanSentence(article?.title || "");
  const category = article?.category || "Geopolitics";
  const regionLabel = article?.region || article?.theater || "Global";
  const countries = getArticleCountries(article);
  const profiles = countries.map((c) => getCountryProfile(c)).filter(Boolean);
  const corroborating = findCorroboratingArticles(article, allArticles, 3);

  // Verified genuine hero photograph strictly belonging to THIS article
  const verifiedHeroImage =
    article?.image_url && !isLowValueImageUrl(article.image_url)
      ? article.image_url
      : meta?.imageUrl && !isLowValueImageUrl(meta.imageUrl)
        ? meta.imageUrl
        : null;

  // Gather strictly verified factual text from this article (rejecting headline duplicates)
  const rawSummary = cleanSentence(article?.summary || "");
  const cleanSummary = rawSummary && !isDuplicateHeadlineText(headline, rawSummary) ? rawSummary : "";
  const cleanMetaDesc =
    meta?.description && !isDuplicateHeadlineText(headline, meta.description)
      ? cleanSentence(meta.description)
      : "";
  const cleanLeadParas = dedupeTexts(meta?.leadParagraphs || [], headline);
  const cleanTakeaways = dedupeTexts(Array.isArray(article?.takeaways) ? article.takeaways : [], headline);

  const verifiedFactPool = dedupeTexts(
    [cleanMetaDesc, cleanSummary, ...cleanLeadParas],
    headline
  );

  const hasSubstantiveBody = cleanLeadParas.length > 0 || verifiedFactPool.join(" ").length >= 160;
  const hasAnyDistinctSummary = verifiedFactPool.length > 0;

  // 2. Executive Summary (2-3 meaningful sentences, NEVER repeating the headline)
  const summarySentences = [];
  for (const para of verifiedFactPool) {
    for (const sent of splitIntoSentences(para)) {
      if (!isDuplicateHeadlineText(headline, sent) && summarySentences.length < 3) {
        const dup = summarySentences.some(
          (prev) => isDuplicateHeadlineText(prev, sent) || isDuplicateHeadlineText(sent, prev)
        );
        if (!dup) summarySentences.push(sent);
      }
    }
    if (summarySentences.length >= 2) break;
  }

  let executiveSummary = "";
  if (summarySentences.length >= 2) {
    executiveSummary = summarySentences.slice(0, 3).join(" ");
  } else if (summarySentences.length === 1) {
    const contextTail =
      profiles.length > 0
        ? `Reported by ${article?.source_name || "an international wire"}, the ${category.toLowerCase()} dispatch involves ${profiles
            .slice(0, 3)
            .map((p) => p.name)
            .join(", ")} in the ${regionLabel} theater.`
        : `Reported by ${article?.source_name || "an international wire"}, this ${category.toLowerCase()} dispatch is tracked under the ${regionLabel} desk.`;
    executiveSummary = `${summarySentences[0]} ${contextTail}`;
  } else {
    // Honest zero-fabrication overview when the upstream feed provided only a headline
    const actorStr =
      profiles.length > 0
        ? `involving ${profiles
            .slice(0, 3)
            .map((p) => p.name)
            .join(", ")}`
        : `in the ${regionLabel} theater`;
    const corrStr =
      corroborating.length > 0
        ? ` Related reporting from ${corroborating[0].source_name || "corroborating wires"} is tracking parallel developments on this issue.`
        : "";
    executiveSummary = `A ${category.toLowerCase()} report published by ${
      article?.source_name || "the original publisher"
    } ${actorStr} is currently being monitored on the ${regionLabel} desk.${corrStr}`;
  }

  // 3. What Happened (strictly verified reported facts, clearly separated from analysis)
  const whatHappened = [];
  for (const fact of verifiedFactPool) {
    if (whatHappened.length >= 3) break;
    // Avoid exact repetition if the executive summary already used the exact same single sentence
    if (
      verifiedFactPool.length > 1 &&
      whatHappened.length === 0 &&
      isDuplicateHeadlineText(executiveSummary, fact)
    ) {
      continue;
    }
    whatHappened.push(fact);
  }
  // If executiveSummary already absorbed the only paragraph, still show it cleanly if we have lead details or corroboration
  if (whatHappened.length === 0 && verifiedFactPool.length > 0) {
    whatHappened.push(verifiedFactPool[0]);
  }

  // Add distinct corroborating reported facts if available
  const corroboratingFacts = [];
  for (const corr of corroborating.slice(0, 2)) {
    const cSum = cleanSentence(corr.summary || "");
    if (cSum && !isDuplicateHeadlineText(corr.title, cSum) && !isDuplicateHeadlineText(headline, cSum)) {
      corroboratingFacts.push(`${corr.source_name || "Corroborating wire"}: ${cSum}`);
    } else if (corr.title && !isDuplicateHeadlineText(headline, corr.title)) {
      corroboratingFacts.push(`Related coverage (${corr.source_name || "Wire"}): ${corr.title}`);
    }
  }

  // Transparent limitation notice when full source article text was not retrievable
  let contentLimitation = null;
  if (!hasAnyDistinctSummary) {
    contentLimitation =
      "Full article text was not accessible from the publisher feed; only verified headline metadata and cross-referenced wire context are shown. Open the original link below for the complete report.";
  } else if (!hasSubstantiveBody) {
    contentLimitation =
      "Briefing based on verified publisher wire excerpt; full article body was restricted or abbreviated at source. Use the original link below to read the complete dispatch.";
  }

  // 4. Key Developments (verified factual bullets, zero headline repetition)
  const candidateBullets = [
    ...cleanTakeaways,
    ...cleanLeadParas.flatMap((p) => splitIntoSentences(p)),
    ...corroboratingFacts
  ];
  const keyDevelopments = [];
  for (const bullet of dedupeTexts(candidateBullets, headline)) {
    if (isDuplicateHeadlineText(executiveSummary, bullet)) continue;
    if (whatHappened.some((w) => isDuplicateHeadlineText(w, bullet))) continue;
    keyDevelopments.push(bullet);
    if (keyDevelopments.length >= 4) break;
  }

  // 5. Stakeholders (Countries + Verified Organizations)
  const organizations = extractStakeholderOrgs(
    article,
    [...verifiedFactPool, ...corroboratingFacts].join(" ")
  );

  // 6. Why It Matters (Geopolitical Analysis)
  const combinedText = `${headline} ${verifiedFactPool.join(" ")} ${corroboratingFacts.join(" ")}`;
  const whyItMatters = buildWhyItMatters(article, profiles, category, regionLabel, organizations);

  // 7. Relevant Implications (Economic / Diplomatic / Security — ONLY when relevant)
  const implications = buildImplications(article, combinedText, profiles, regionLabel, category);

  // 8. What to Watch Next (Analytical Outlook & Uncertainties)
  const whatToWatch = buildWhatToWatch(
    article,
    profiles,
    category,
    regionLabel,
    organizations,
    corroborating.length > 0
  );

  // 9. Original News Sources & Direct Links
  const sources = [];
  const seenUrls = new Set();
  const pushSource = (srcArticle, role) => {
    const url = getSafeExternalUrl(srcArticle?.source_url || srcArticle?.canonical_url);
    const key = url || `${srcArticle?.source_name}:${srcArticle?.title}`;
    if (!key || seenUrls.has(key)) return;
    seenUrls.add(key);
    sources.push({
      publisher: srcArticle?.source_name || "International Wire",
      title: srcArticle?.title || "",
      url,
      publishedAt: srcArticle?.published_at || srcArticle?.created_at || null,
      role
    });
  };
  pushSource(article, "Primary Source");
  for (const corr of corroborating.slice(0, 2)) {
    pushSource(corr, "Corroborating Source");
  }

  return {
    headline,
    heroImage: verifiedHeroImage,
    executiveSummary,
    whatHappened,
    corroboratingFacts,
    contentLimitation,
    whyItMatters,
    keyDevelopments,
    countries: profiles.map((p) => ({
      name: p.name,
      slug: p.slug,
      flag: p.flag,
      region: p.region
    })),
    organizations,
    implications,
    whatToWatch,
    sources
  };
}
