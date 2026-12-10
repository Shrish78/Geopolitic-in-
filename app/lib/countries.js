// Geopolitical Country Taxonomy, Normalization & High-Precision Mention Detection
import { COUNTRY_PROFILES, iso2ToFlag } from "./countryProfiles.js";

export const COUNTRY_CATALOG = [
  {
    code: "USA",
    name: "USA",
    region: "Americas",
    theater: "UNITED STATES",
    direct: [
      /\bUnited States\b/i,
      /\bU\.S\.A?\.?\b/,
      /\bUSA\b/,
      /\bUS\b/,
      /\bAmerican(s)?\b/i
    ],
    entities: [
      /\bWashington\b/i,
      /\bPentagon\b/i,
      /\bWhite House\b/i,
      /\bState Department\b/i,
      /\bCongress(ional)?\b/i,
      /\bCapitol Hill\b/i,
      /\bTrump\b/i,
      /\bBiden\b/i,
      /\bUS Navy\b/i,
      /\b7th Fleet\b/i,
      /\bCENTCOM\b/i,
      /\bINDOPACOM\b/i,
      /\bFederal Reserve\b/i
    ]
  },
  {
    code: "IND",
    name: "India",
    region: "Indo-Pacific",
    theater: "INDIA",
    direct: [/\bIndia\b/i, /\bIndian(s)?\b/i, /\bBharat\b/i],
    entities: [
      /\bNew Delhi\b/i,
      /\bNarendra Modi\b/i,
      /\bModi\b/i,
      /\bJaishankar\b/i,
      /\bDRDO\b/,
      /\bISRO\b/,
      /\bLok Sabha\b/i,
      /\bRajya Sabha\b/i,
      /\bMumbai\b/i,
      /\bBengaluru\b/i,
      /\bReserve Bank of India\b/i,
      /\bRBI\b/,
      /\bIndian Navy\b/i,
      /\bIndian Army\b/i,
      /\bIndian Air Force\b/i,
      /\bIndian Armed Forces\b/i
    ]
  },
  {
    code: "CHN",
    name: "China",
    region: "Indo-Pacific",
    theater: "CHINA",
    direct: [/\bChina\b/i, /\bChinese\b/i, /\bPRC\b/],
    entities: [
      /\bBeijing\b/i,
      /\bXi Jinping\b/i,
      /\bPLA\b/,
      /\bPeople's Liberation Army\b/i,
      /\bSouth China Sea\b/i,
      /\bCCP\b/
    ]
  },
  {
    code: "RUS",
    name: "Russia",
    region: "Eurasia",
    theater: "RUSSIA",
    direct: [/\bRussia\b/i, /\bRussian(s)?\b/i],
    entities: [
      /\bMoscow\b/i,
      /\bKremlin\b/i,
      /\bPutin\b/i,
      /\bLavrov\b/i,
      /\bGazprom\b/i
    ]
  },
  {
    code: "IRN",
    name: "Iran",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bIran\b/i, /\bIranian(s)?\b/i],
    entities: [
      /\bTehran\b/i,
      /\bIRGC\b/,
      /\bKhamenei\b/i,
      /\bPezeshkian\b/i,
      /\bStrait of Hormuz\b/i
    ]
  },
  {
    code: "ISR",
    name: "Israel",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bIsrael\b/i, /\bIsraeli(s)?\b/i],
    entities: [
      /\bJerusalem\b/i,
      /\bTel Aviv\b/i,
      /\bIDF\b/,
      /\bKnesset\b/i,
      /\bNetanyahu\b/i,
      /\bMossad\b/i
    ]
  },
  {
    code: "UKR",
    name: "Ukraine",
    region: "Europe",
    theater: "RUSSIA",
    direct: [/\bUkraine\b/i, /\bUkrainian(s)?\b/i],
    entities: [/\bKyiv\b/i, /\bKiev\b/i, /\bZelenskyy?\b/i, /\bDonbas\b/i, /\bCrimea\b/i]
  },
  {
    code: "PAK",
    name: "Pakistan",
    region: "Indo-Pacific",
    theater: "INDIA",
    direct: [/\bPakistan\b/i, /\bPakistani(s)?\b/i],
    entities: [/\bIslamabad\b/i, /\bRawalpindi\b/i, /\bKarachi\b/i, /\bLahore\b/i, /\bBalochistan\b/i]
  },
  {
    code: "TWN",
    name: "Taiwan",
    region: "Indo-Pacific",
    theater: "CHINA",
    direct: [/\bTaiwan\b/i, /\bTaiwanese\b/i],
    entities: [/\bTaipei\b/i, /\bTaiwan Strait\b/i, /\bTSMC\b/]
  },
  {
    code: "GBR",
    name: "United Kingdom",
    region: "Europe",
    theater: "EUROPE",
    direct: [
      /\bUnited Kingdom\b/i,
      /\bBritain\b/i,
      /\bBritish\b/i,
      /\bU\.K\.\b/,
      /\bUK\b/
    ],
    entities: [/\bLondon\b/i, /\bDowning Street\b/i, /\bWestminster\b/i, /\bStarmer\b/i, /\bRoyal Navy\b/i]
  },
  {
    code: "FRA",
    name: "France",
    region: "Europe",
    theater: "EUROPE",
    direct: [/\bFrance\b/i, /\bFrench\b/i],
    entities: [/\bParis\b/i, /\bMacron\b/i, /\bElysee\b/i, /\bÉlysée\b/i]
  },
  {
    code: "DEU",
    name: "Germany",
    region: "Europe",
    theater: "EUROPE",
    direct: [/\bGermany\b/i, /\bGerman(s)?\b/i],
    entities: [/\bBerlin\b/i, /\bBundestag\b/i, /\bBundeswehr\b/i, /\bAfD\b/]
  },
  {
    code: "JPN",
    name: "Japan",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bJapan\b/i, /\bJapanese\b/i],
    entities: [/\bTokyo\b/i, /\bOkinawa\b/i]
  },
  {
    code: "KOR",
    name: "South Korea",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bSouth Korea\b/i, /\bSouth Korean\b/i],
    entities: [/\bSeoul\b/i]
  },
  {
    code: "PRK",
    name: "North Korea",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bNorth Korea\b/i, /\bNorth Korean\b/i, /\bDPRK\b/],
    entities: [/\bPyongyang\b/i, /\bKim Jong Un\b/i]
  },
  {
    code: "SAU",
    name: "Saudi Arabia",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bSaudi Arabia\b/i, /\bSaudi\b/i],
    entities: [/\bRiyadh\b/i, /\bAramco\b/i]
  },
  {
    code: "TUR",
    name: "Turkey",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bTurkey\b/i, /\bTürkiye\b/i, /\bTurkiye\b/i, /\bTurkish\b/i],
    entities: [/\bAnkara\b/i, /\bErdogan\b/i, /\bErdoğan\b/i]
  },
  {
    code: "SYR",
    name: "Syria",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bSyria\b/i, /\bSyrian(s)?\b/i],
    entities: [/\bDamascus\b/i, /\bAleppo\b/i]
  },
  {
    code: "LBN",
    name: "Lebanon",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bLebanon\b/i, /\bLebanese\b/i],
    entities: [/\bBeirut\b/i, /\bHezbollah\b/i]
  },
  {
    code: "PSE",
    name: "Palestine",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bPalestine\b/i, /\bPalestinian(s)?\b/i, /\bGaza\b/i, /\bWest Bank\b/i],
    entities: [/\bHamas\b/i, /\bRafah\b/i, /\bRamallah\b/i]
  },
  {
    code: "YEM",
    name: "Yemen",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bYemen\b/i, /\bYemeni\b/i],
    entities: [/\bSanaa\b/i, /\bHouthi(s)?\b/i, /\bBab el-Mandeb\b/i]
  },
  {
    code: "EGY",
    name: "Egypt",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bEgypt\b/i, /\bEgyptian\b/i],
    entities: [/\bCairo\b/i, /\bSuez Canal\b/i]
  },
  {
    code: "ARE",
    name: "UAE",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bUnited Arab Emirates\b/i, /\bUAE\b/, /\bEmirati\b/i],
    entities: [/\bAbu Dhabi\b/i, /\bDubai\b/i]
  },
  {
    code: "IRQ",
    name: "Iraq",
    region: "Middle East",
    theater: "MIDDLE EAST",
    direct: [/\bIraq\b/i, /\bIraqi\b/i],
    entities: [/\bBaghdad\b/i]
  },
  {
    code: "AFG",
    name: "Afghanistan",
    region: "Indo-Pacific",
    theater: "GLOBAL",
    direct: [/\bAfghanistan\b/i, /\bAfghan\b/i],
    entities: [/\bKabul\b/i, /\bTaliban\b/i]
  },
  {
    code: "BGD",
    name: "Bangladesh",
    region: "Indo-Pacific",
    theater: "INDIA",
    direct: [/\bBangladesh\b/i, /\bBangladeshi(s)?\b/i],
    entities: [/\bDhaka\b/i, /\bChittagong\b/i, /\bMuhammad Yunus\b/i]
  },
  {
    code: "NPL",
    name: "Nepal",
    region: "Indo-Pacific",
    theater: "INDIA",
    direct: [/\bNepal\b/i, /\bNepali(s)?\b/i, /\bNepalese\b/i],
    entities: [/\bKathmandu\b/i, /\bPokhara\b/i, /\bLumbini\b/i, /\bHimalayan republic\b/i]
  },
  {
    code: "LKA",
    name: "Sri Lanka",
    region: "Indo-Pacific",
    theater: "INDIA",
    direct: [/\bSri Lanka\b/i, /\bSri Lankan(s)?\b/i],
    entities: [/\bColombo\b/i, /\bHambantota\b/i, /\bJaffna\b/i, /\bKandy\b/i, /\bTrincomalee\b/i]
  },
  {
    code: "MMR",
    name: "Myanmar",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bMyanmar\b/i, /\bBurma\b/i, /\bBurmese\b/i],
    entities: [/\bNaypyidaw\b/i, /\bYangon\b/i]
  },
  {
    code: "PHL",
    name: "Philippines",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bPhilippines\b/i, /\bPhilippine\b/i, /\bFilipino\b/i],
    entities: [/\bManila\b/i]
  },
  {
    code: "AUS",
    name: "Australia",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bAustralia\b/i, /\bAustralian\b/i],
    entities: [/\bCanberra\b/i, /\bAUKUS\b/]
  },
  {
    code: "CAN",
    name: "Canada",
    region: "Americas",
    theater: "AMERICAS",
    direct: [/\bCanada\b/i, /\bCanadian\b/i],
    entities: [/\bOttawa\b/i]
  },
  {
    code: "BRA",
    name: "Brazil",
    region: "Americas",
    theater: "BRICS",
    direct: [/\bBrazil\b/i, /\bBrazilian\b/i],
    entities: [/\bBrasilia\b/i, /\bBrasília\b/i, /\bLula\b/i]
  },
  {
    code: "ZAF",
    name: "South Africa",
    region: "Africa",
    theater: "BRICS",
    direct: [/\bSouth Africa\b/i, /\bSouth African\b/i],
    entities: [/\bPretoria\b/i, /\bJohannesburg\b/i]
  },
  {
    code: "MEX",
    name: "Mexico",
    region: "Americas",
    theater: "AMERICAS",
    direct: [/\bMexico\b/i, /\bMexican\b/i],
    entities: [/\bMexico City\b/i]
  },
  {
    code: "VEN",
    name: "Venezuela",
    region: "Americas",
    theater: "AMERICAS",
    direct: [/\bVenezuela\b/i, /\bVenezuelan\b/i],
    entities: [/\bCaracas\b/i, /\bMaduro\b/i]
  },
  {
    code: "POL",
    name: "Poland",
    region: "Europe",
    theater: "EUROPE",
    direct: [/\bPoland\b/i, /\bPolish\b/i],
    entities: [/\bWarsaw\b/i]
  },
  {
    code: "ITA",
    name: "Italy",
    region: "Europe",
    theater: "EUROPE",
    direct: [/\bItaly\b/i, /\bItalian\b/i],
    entities: [/\bRome\b/i, /\bMeloni\b/i]
  },
  {
    code: "ESP",
    name: "Spain",
    region: "Europe",
    theater: "EUROPE",
    direct: [/\bSpain\b/i, /\bSpanish\b/i],
    entities: [/\bMadrid\b/i]
  },
  {
    code: "BEL",
    name: "Belgium",
    region: "Europe",
    theater: "EUROPE",
    direct: [/\bBelgium\b/i, /\bBelgian\b/i],
    entities: [/\bBrussels\b/i]
  },
  {
    code: "CHE",
    name: "Switzerland",
    region: "Europe",
    theater: "EUROPE",
    direct: [/\bSwitzerland\b/i, /\bSwiss\b/i],
    entities: [/\bGeneva\b/i, /\bBern\b/i]
  },
  {
    code: "SDN",
    name: "Sudan",
    region: "Africa",
    theater: "AFRICA",
    direct: [/\bSudan\b/i, /\bSudanese\b/i],
    entities: [/\bKhartoum\b/i, /\bDarfur\b/i]
  },
  {
    code: "SOM",
    name: "Somalia",
    region: "Africa",
    theater: "AFRICA",
    direct: [/\bSomalia\b/i, /\bSomali\b/i],
    entities: [/\bMogadishu\b/i]
  },
  {
    code: "ETH",
    name: "Ethiopia",
    region: "Africa",
    theater: "AFRICA",
    direct: [/\bEthiopia\b/i, /\bEthiopian\b/i],
    entities: [/\bAddis Ababa\b/i]
  },
  {
    code: "NGA",
    name: "Nigeria",
    region: "Africa",
    theater: "AFRICA",
    direct: [/\bNigeria\b/i, /\bNigerian\b/i],
    entities: [/\bAbuja\b/i]
  },
  {
    code: "IDN",
    name: "Indonesia",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bIndonesia\b/i, /\bIndonesian\b/i],
    entities: [/\bJakarta\b/i]
  },
  {
    code: "VNM",
    name: "Vietnam",
    region: "Indo-Pacific",
    theater: "INDO-PACIFIC",
    direct: [/\bVietnam\b/i, /\bVietnamese\b/i],
    entities: [/\bHanoi\b/i]
  }
];

export const FEATURED_COUNTRIES = [
  "India",
  "USA",
  "United Kingdom",
  "China",
  "Russia",
  "Pakistan",
  "Israel",
  "Iran",
  "Ukraine",
  "France",
  "Germany",
  "Japan",
  "South Korea",
  "North Korea",
  "Saudi Arabia",
  "UAE",
  "Turkey",
  "Afghanistan",
  "Bangladesh",
  "Nepal",
  "Sri Lanka",
  "Australia",
  "Canada",
  "Brazil",
  "South Africa",
  "Taiwan",
  "Palestine",
  "Syria"
];

const NORMALIZE_MAP = new Map();
for (const entry of COUNTRY_CATALOG) {
  NORMALIZE_MAP.set(entry.name.toLowerCase(), entry.name);
  NORMALIZE_MAP.set(entry.code.toLowerCase(), entry.name);
}

// Explicit synonym lookup for UI labels, AI outputs, and user inputs
const EXTRA_SYNONYMS = {
  "united states": "USA",
  "united states of america": "USA",
  us: "USA",
  "u.s.": "USA",
  "u.s.a.": "USA",
  america: "USA",
  washington: "USA",
  "new delhi": "India",
  beijing: "China",
  moscow: "Russia",
  tehran: "Iran",
  jerusalem: "Israel",
  "tel aviv": "Israel",
  kyiv: "Ukraine",
  kiev: "Ukraine",
  islamabad: "Pakistan",
  taipei: "Taiwan",
  uk: "United Kingdom",
  "u.k.": "United Kingdom",
  britain: "United Kingdom",
  "great britain": "United Kingdom",
  england: "United Kingdom",
  london: "United Kingdom",
  paris: "France",
  berlin: "Germany",
  tokyo: "Japan",
  seoul: "South Korea",
  pyongyang: "North Korea",
  riyadh: "Saudi Arabia",
  ankara: "Turkey",
  türkiye: "Turkey",
  turkiye: "Turkey",
  damascus: "Syria",
  beirut: "Lebanon",
  gaza: "Palestine",
  "palestinian territories": "Palestine",
  "united arab emirates": "UAE",
  dubai: "UAE",
  "abu dhabi": "UAE",
  kabul: "Afghanistan",
  dhaka: "Bangladesh",
  kathmandu: "Nepal",
  colombo: "Sri Lanka",
  canberra: "Australia",
  sydney: "Australia",
  ottawa: "Canada",
  brasilia: "Brazil",
  pretoria: "South Africa",
  brussels: "Belgium",
  geneva: "Switzerland"
};

for (const [alias, canonical] of Object.entries(EXTRA_SYNONYMS)) {
  NORMALIZE_MAP.set(alias, canonical);
}

export function normalizeCountryName(input) {
  if (!input || typeof input !== "string") return null;
  const cleaned = input.trim().toLowerCase();
  if (!cleaned || cleaned === "all" || cleaned === "global" || cleaned === "world" || cleaned === "none") {
    return null;
  }
  if (NORMALIZE_MAP.has(cleaned)) {
    return NORMALIZE_MAP.get(cleaned);
  }
  for (const entry of COUNTRY_CATALOG) {
    if (entry.direct.some((re) => re.test(input))) {
      return entry.name;
    }
  }
  return null;
}

export function getCountryMeta(countryName) {
  const normalized = normalizeCountryName(countryName);
  if (!normalized) return null;
  return COUNTRY_CATALOG.find((c) => c.name === normalized) || null;
}

function countMatches(text, regexes) {
  if (!text) return 0;
  let total = 0;
  for (const re of regexes) {
    const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
    const globalRe = new RegExp(re.source, flags);
    const matches = text.match(globalRe);
    if (matches) total += matches.length;
  }
  return total;
}

/**
 * High-precision country extractor that distinguishes primary subjects & major
 * participants from passing/incidental mentions.
 */
export function detectArticleCountries(title = "", summary = "") {
  const safeTitle = String(title || "");
  const safeSummary = String(summary || "");
  const leadSummary = safeSummary.slice(0, 240);
  const restSummary = safeSummary.slice(240);

  const scored = [];

  for (const country of COUNTRY_CATALOG) {
    const titleDirect = countMatches(safeTitle, country.direct);
    const titleEntity = countMatches(safeTitle, country.entities);
    const leadDirect = countMatches(leadSummary, country.direct);
    const leadEntity = countMatches(leadSummary, country.entities);
    const restDirect = countMatches(restSummary, country.direct);
    const restEntity = countMatches(restSummary, country.entities);

    const score =
      titleDirect * 6 +
      titleEntity * 4.5 +
      Math.min(leadDirect, 2) * 3 +
      Math.min(leadEntity, 2) * 2 +
      Math.min(restDirect, 2) * 1.5 +
      Math.min(restEntity, 1) * 1;

    // Threshold >= 4 requires headline presence OR strong multi-signal prominence in summary
    if (score >= 4) {
      scored.push({
        name: country.name,
        region: country.region,
        theater: country.theater,
        score,
        inTitle: titleDirect > 0 || titleEntity > 0
      });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.inTitle !== b.inTitle) return a.inTitle ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const topCountries = scored.slice(0, 6);
  const primary = topCountries[0] || null;

  return {
    primaryCountry: primary ? primary.name : null,
    countries: topCountries.map((c) => c.name),
    region: primary ? primary.region : "Global",
    theater: primary ? primary.theater : "GLOBAL"
  };
}

const ARTICLE_COUNTRIES_CACHE = new Map();
const ARTICLE_INTEL_CATS_CACHE = new Map();
const COUNTRY_PROFILE_CACHE = new Map();
let CACHED_MAP_COUNTRY_PINS = null;
const MAX_ARTICLE_MEMO_CACHE = 1200;

function setBoundedCache(map, key, value) {
  if (map.size >= MAX_ARTICLE_MEMO_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

/**
 * Returns the canonical list of countries associated with an article,
 * combining stored DB fields with on-the-fly fallback for legacy rows.
 * Memoized per article to avoid repeating 90+ country regexes on every request/render.
 */
export function getArticleCountries(article) {
  if (!article) return [];

  const cacheKey = article.id
    ? `${article.id}|${article.primary_country || ""}|${Array.isArray(article.countries) ? article.countries.length : 0}`
    : `${article.title || ""}|${article.primary_country || ""}`;

  const cached = ARTICLE_COUNTRIES_CACHE.get(cacheKey);
  if (cached) return cached;

  const collected = new Set();

  if (article.primary_country) {
    const norm = normalizeCountryName(article.primary_country);
    if (norm) collected.add(norm);
  }

  if (Array.isArray(article.countries) && article.countries.length > 0) {
    for (const c of article.countries) {
      const norm = normalizeCountryName(c);
      if (norm) collected.add(norm);
    }
  }

  // Fallback for legacy Supabase rows inserted before country columns existed
  if (collected.size === 0) {
    const detected = detectArticleCountries(article.title, article.summary);
    for (const c of detected.countries) {
      collected.add(c);
    }
  }

  const result = Array.from(collected);
  setBoundedCache(ARTICLE_COUNTRIES_CACHE, cacheKey, result);
  return result;
}

export function articleMatchesCountry(article, selectedCountry) {
  const target = normalizeCountryName(selectedCountry);
  if (!target) return true;
  const countries = getArticleCountries(article);
  return countries.includes(target);
}

// ============================================================================
// COUNTRY INTELLIGENCE HELPERS (Slugs, Profiles, Categories, Related Nations)
// ============================================================================

export const INTEL_CATEGORIES = [
  "Politics",
  "Defence",
  "Economy",
  "Diplomacy",
  "Security",
  "Technology",
  "Society"
];

export function getCountrySlug(countryName) {
  const canonical = normalizeCountryName(countryName) || String(countryName || "").trim();
  return canonical
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getCountryBySlug(rawSlug) {
  if (!rawSlug || typeof rawSlug !== "string") return null;
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  const cleaned = decoded.trim().toLowerCase();
  if (!cleaned) return null;

  // Match slug directly against catalog
  for (const entry of COUNTRY_CATALOG) {
    if (getCountrySlug(entry.name) === cleaned || entry.code.toLowerCase() === cleaned) {
      return entry;
    }
  }

  // Fallback to canonical synonym normalization (e.g., "united-states" -> "united states" -> "USA")
  const normalized = normalizeCountryName(cleaned.replace(/-/g, " "));
  if (normalized) {
    return COUNTRY_CATALOG.find((c) => c.name === normalized) || null;
  }

  return null;
}

export function getCountryProfile(countryNameOrSlug) {
  if (!countryNameOrSlug || typeof countryNameOrSlug !== "string") return null;
  const key = countryNameOrSlug.trim().toLowerCase();
  if (COUNTRY_PROFILE_CACHE.has(key)) {
    return COUNTRY_PROFILE_CACHE.get(key);
  }

  const meta =
    getCountryBySlug(countryNameOrSlug) ||
    getCountryMeta(countryNameOrSlug);

  if (!meta) {
    COUNTRY_PROFILE_CACHE.set(key, null);
    return null;
  }

  const extra = COUNTRY_PROFILES[meta.name] || {};
  const iso2 = extra.iso2 || meta.code.slice(0, 2);

  const profile = {
    name: meta.name,
    code: meta.code,
    slug: getCountrySlug(meta.name),
    iso2,
    flag: iso2ToFlag(iso2),
    region: meta.region,
    theater: meta.theater,
    officialName: extra.officialName || meta.name,
    capital: extra.capital || "—",
    subregion: extra.subregion || meta.region,
    blocs: extra.blocs || [],
    strategicDomains: extra.strategicDomains || [meta.region],
    overview:
      extra.overview ||
      `Geopolitical intelligence coverage tracking politics, defence, economy, diplomacy, and security developments involving ${meta.name}.`,
    mapPos: extra.mapPos || null
  };

  COUNTRY_PROFILE_CACHE.set(key, profile);
  return profile;
}

export function getMapCountryPins() {
  if (!CACHED_MAP_COUNTRY_PINS) {
    CACHED_MAP_COUNTRY_PINS = COUNTRY_CATALOG.map((entry) => getCountryProfile(entry.name)).filter(
      (profile) => profile && profile.mapPos
    );
  }
  return CACHED_MAP_COUNTRY_PINS;
}

/**
 * Maps an article to one or more of the 5 Country Intelligence categories:
 * Politics, Defence, Economy, Diplomacy, Security.
 */
export function mapArticleToIntelCategories(article) {
  if (!article) return ["Politics"];
  const cacheKey = article.id
    ? `${article.id}|${article.category || ""}`
    : `${article.title || ""}|${article.category || ""}`;
  const cached = ARTICLE_INTEL_CATS_CACHE.get(cacheKey);
  if (cached) return cached;
  const cats = new Set();
  const baseCat = String(article.category || "").toLowerCase();
  const text = `${article.title || ""} ${article.summary || ""}`;

  if (baseCat === "elections" || baseCat === "geopolitics") {
    cats.add("Politics");
  }
  if (baseCat === "defense" || baseCat === "defence") {
    cats.add("Defence");
    cats.add("Security");
  }
  if (baseCat === "economy") {
    cats.add("Economy");
  }
  if (baseCat === "sanctions") {
    cats.add("Economy");
    cats.add("Security");
  }
  if (baseCat === "diplomacy") {
    cats.add("Diplomacy");
  }
  if (baseCat === "conflict") {
    cats.add("Security");
  }

  // Secondary text-based precision signals
  if (/\b(election|parliament|congress|president|prime minister|minister|coalition|vote|ballot|party|government|court|law|legislation|protest|cabinet|governor|referendum|political)\b/i.test(text)) {
    cats.add("Politics");
  }
  if (/\b(military|army|navy|air force|defence|defense|missile|fighter jet|submarine|carrier|nato|pentagon|troops|weapons|arms|nuclear|drdo|pla|idf|irgc|drone)\b/i.test(text)) {
    cats.add("Defence");
  }
  if (/\b(economy|economic|trade|tariff|sanction|oil|gas|energy|lng|opec|central bank|imf|world bank|gdp|inflation|currency|supply chain|semiconductor|market|debt|export|import|investment)\b/i.test(text)) {
    cats.add("Economy");
  }
  if (/\b(diplomat|diplomacy|summit|treaty|embassy|foreign minister|bilateral|un|united nations|peace talks|negotiations|alliance|brics|g7|g20|envoy|visit|accord|ceasefire talks)\b/i.test(text)) {
    cats.add("Diplomacy");
  }
  if (/\b(war|conflict|security|strike|airstrike|attack|ceasefire|border|terror|espionage|intelligence|maritime|strait|chokepoint|insurgent|houthi|hamas|hezbollah|clash|shelling|hostage|crisis)\b/i.test(text)) {
    cats.add("Security");
  }
  if (/\b(technology|tech|ai|artificial intelligence|semiconductor|chip|chips|space|isro|nasa|satellite|cyber|cyberattack|telecom|5g|digital|software|startup|quantum|robotics|electric vehicle|ev)\b/i.test(text)) {
    cats.add("Technology");
  }
  if (/\b(society|education|health|climate|environment|migration|refugee|humanitarian|rights|court|supreme court|public|infrastructure|transport|aviation|weather|flood|earthquake|disaster|population|culture)\b/i.test(text)) {
    cats.add("Society");
  }

  if (cats.size === 0) {
    cats.add("Politics");
  }

  const result = INTEL_CATEGORIES.filter((c) => cats.has(c));
  setBoundedCache(ARTICLE_INTEL_CATS_CACHE, cacheKey, result);
  return result;
}

/**
 * Computes real co-mentioned related countries strictly from the provided
 * country-filtered articles (zero fabricated relationships).
 */
export function getRelatedCountriesForArticles(articles, currentCountryName, limit = 8) {
  const canonicalCurrent = normalizeCountryName(currentCountryName) || currentCountryName;
  const counts = new Map();

  for (const article of articles || []) {
    const mentioned = getArticleCountries(article);
    for (const c of mentioned) {
      if (c === canonicalCurrent) continue;
      counts.set(c, (counts.get(c) || 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, sharedArticles]) => {
      const profile = getCountryProfile(name);
      return {
        name,
        slug: profile?.slug || getCountrySlug(name),
        flag: profile?.flag || "🌐",
        iso2: profile?.iso2 || "",
        region: profile?.region || "Global",
        sharedArticles
      };
    });
}

