import {
  COUNTRY_CATALOG,
  INTEL_CATEGORIES,
  getCountryProfile,
  getArticleCountries,
  mapArticleToIntelCategories
} from "./countries.js";

const ESCALATION_PATTERN =
  /\b(war|conflict|strike|airstrike|missile|drone|border|clash|ceasefire|sanction|troop|military|naval|nuclear|escalat|attack|blockade|terror|insurgent|artillery|combat|hostage|frontline|deployment|retaliat)\b/i;

export const RISK_MONITOR_METHODOLOGY =
  "Signal levels are computed strictly from real-time verified news wire density (conflict, defence, sanctions, and security dispatches ingested over the live 5-minute feed). No synthetic casualty figures or speculative scores are fabricated.";

export function computeLiveRiskMonitor(articles = []) {
  const bucketMap = new Map();

  for (const article of articles) {
    const countries = getArticleCountries(article);
    const categories = mapArticleToIntelCategories(article);
    const haystack = `${article.title || ""} ${article.summary || ""}`;
    const isConflictSignal =
      ESCALATION_PATTERN.test(haystack) ||
      categories.includes("Defence") ||
      categories.includes("Security");

    for (const countryName of countries) {
      if (!bucketMap.has(countryName)) {
        const profile = getCountryProfile(countryName);
        if (!profile) continue;
        bucketMap.set(countryName, {
          name: profile.name,
          slug: profile.slug,
          flag: profile.flag,
          region: profile.region,
          theater: profile.theater,
          totalDispatches: 0,
          securityDispatches: 0,
          escalationMentions: 0,
          latestHeadline: null,
          latestTimestamp: null,
          categories: {}
        });
      }

      const entry = bucketMap.get(countryName);
      entry.totalDispatches += 1;
      if (isConflictSignal) entry.securityDispatches += 1;
      if (ESCALATION_PATTERN.test(haystack)) entry.escalationMentions += 1;

      for (const cat of categories) {
        entry.categories[cat] = (entry.categories[cat] || 0) + 1;
      }

      const ts = article.published_at || article.created_at || null;
      if (!entry.latestTimestamp && ts) {
        entry.latestTimestamp = ts;
        entry.latestHeadline = {
          id: article.id,
          title: article.title,
          source_name: article.source_name,
          published_at: ts
        };
      }
    }
  }

  const ranked = Array.from(bucketMap.values())
    .map((entry) => {
      const securityRatio =
        entry.totalDispatches > 0
          ? Math.round((entry.securityDispatches / entry.totalDispatches) * 100)
          : 0;

      // Purely wire-volume driven tier
      let signalTier = "MONITORED";
      if (entry.escalationMentions >= 4 || (entry.securityDispatches >= 5 && securityRatio >= 45)) {
        signalTier = "ELEVATED";
      } else if (entry.escalationMentions >= 2 || entry.securityDispatches >= 2) {
        signalTier = "ACTIVE";
      }

      return {
        ...entry,
        securityRatio,
        signalTier
      };
    })
    .sort(
      (a, b) =>
        b.escalationMentions - a.escalationMentions ||
        b.securityDispatches - a.securityDispatches ||
        b.totalDispatches - a.totalDispatches
    );

  return {
    methodology: RISK_MONITOR_METHODOLOGY,
    totalTrackedArticles: articles.length,
    elevatedCount: ranked.filter((r) => r.signalTier === "ELEVATED").length,
    activeCount: ranked.filter((r) => r.signalTier === "ACTIVE").length,
    countries: ranked.slice(0, 24)
  };
}

export function buildDailyIntelligenceBriefing(articles = []) {
  const theaters = [
    {
      id: "indo-pacific",
      title: "Indo-Pacific & South Asia",
      match: (a, countries) =>
        countries.some((c) =>
          ["India", "China", "Pakistan", "Nepal", "Bangladesh", "Sri Lanka", "Japan", "Taiwan", "South Korea", "Australia", "Vietnam", "Philippines"].includes(c)
        )
    },
    {
      id: "middle-east",
      title: "Middle East & Red Sea",
      match: (a, countries) =>
        countries.some((c) =>
          ["Israel", "Iran", "Saudi Arabia", "UAE", "Turkey", "Egypt", "Qatar", "Iraq", "Syria", "Yemen", "Lebanon", "Jordan"].includes(c)
        )
    },
    {
      id: "europe-eurasia",
      title: "Europe, NATO & Eurasia",
      match: (a, countries) =>
        countries.some((c) =>
          ["Russia", "Ukraine", "United Kingdom", "France", "Germany", "Poland", "Italy", "Spain", "Sweden", "Finland", "NATO"].includes(c)
        )
    },
    {
      id: "americas-global",
      title: "Americas & Global Economy",
      match: (a, countries) =>
        countries.some((c) => ["United States", "Canada", "Brazil", "Mexico", "Argentina"].includes(c)) ||
        mapArticleToIntelCategories(a).includes("Economy")
    }
  ];

  const sections = theaters.map((theater) => {
    const matched = articles.filter((article) => {
      const countries = getArticleCountries(article);
      return theater.match(article, countries);
    });
    return {
      id: theater.id,
      title: theater.title,
      count: matched.length,
      topDispatches: matched.slice(0, 4)
    };
  });

  const conflictDispatches = articles.filter((article) => {
    const text = `${article.title || ""} ${article.summary || ""}`;
    const cats = mapArticleToIntelCategories(article);
    return ESCALATION_PATTERN.test(text) || cats.includes("Defence") || cats.includes("Security");
  });

  const uniqueSources = Array.from(
    new Set(articles.map((a) => a.source_name).filter(Boolean))
  );

  return {
    generatedAt: new Date().toISOString(),
    totalWireDispatches: articles.length,
    sourceCount: uniqueSources.length,
    conflictSignalCount: conflictDispatches.length,
    leadDispatches: articles.slice(0, 5),
    sections
  };
}

export function buildCountryComparison(slugA, slugB, articles = []) {
  const profileA = getCountryProfile(slugA) || getCountryProfile("india");
  const profileB = getCountryProfile(slugB) || getCountryProfile("china");

  const statsFor = (profile) => {
    const matched = articles.filter((a) => getArticleCountries(a).includes(profile.name));
    const categoryCounts = {};
    for (const cat of INTEL_CATEGORIES) categoryCounts[cat] = 0;

    let securityCount = 0;
    for (const a of matched) {
      const cats = mapArticleToIntelCategories(a);
      for (const c of cats) {
        if (categoryCounts[c] !== undefined) categoryCounts[c] += 1;
      }
      if (
        ESCALATION_PATTERN.test(`${a.title || ""} ${a.summary || ""}`) ||
        cats.includes("Defence") ||
        cats.includes("Security")
      ) {
        securityCount += 1;
      }
    }

    return {
      profile,
      totalDispatches: matched.length,
      securityDispatches: securityCount,
      categoryCounts,
      latestDispatches: matched.slice(0, 4)
    };
  };

  const a = statsFor(profileA);
  const b = statsFor(profileB);

  const sharedDispatches = articles
    .filter((article) => {
      const countries = getArticleCountries(article);
      return countries.includes(profileA.name) && countries.includes(profileB.name);
    })
    .slice(0, 6);

  const sharedBlocs = (profileA.blocs || []).filter((bloc) =>
    (profileB.blocs || []).includes(bloc)
  );

  return { a, b, sharedDispatches, sharedBlocs };
}

export const HISTORICAL_GEOPOLITICAL_TIMELINE = [
  {
    id: "hist-1945",
    year: "1945",
    era: "Post-War Order",
    region: "Global",
    title: "United Nations Charter Enters into Force",
    summary:
      "51 founding nations established the United Nations and the UN Security Council framework governing sovereign diplomacy, peacekeeping, and international law."
  },
  {
    id: "hist-1949",
    year: "1949",
    era: "Cold War Architecture",
    region: "Europe & North America",
    title: "North Atlantic Treaty (NATO) Signed",
    summary:
      "Twelve founding states signed the Washington Treaty establishing Article 5 collective defence across the North Atlantic."
  },
  {
    id: "hist-1961",
    year: "1961",
    era: "Decolonization",
    region: "Global South",
    title: "Belgrade Summit Launches the Non-Aligned Movement",
    summary:
      "Led by India, Yugoslavia, Egypt, Ghana, and Indonesia, newly independent states articulated strategic autonomy outside Cold War military blocs."
  },
  {
    id: "hist-1968",
    year: "1968",
    era: "Arms Control",
    region: "Global",
    title: "Treaty on the Non-Proliferation of Nuclear Weapons (NPT)",
    summary:
      "Opened for signature to curb the spread of nuclear weapons while advancing peaceful nuclear energy cooperation and disarmament frameworks."
  },
  {
    id: "hist-1992",
    year: "1992",
    era: "Multipolar Transition",
    region: "Europe",
    title: "Maastricht Treaty Founds the European Union",
    summary:
      "Created the modern European Union single-market and monetary architecture, reshaping European economic and diplomatic integration."
  },
  {
    id: "hist-2009",
    year: "2009",
    era: "Emerging Powers",
    region: "Global South",
    title: "First BRIC Summit Convened in Yekaterinburg",
    summary:
      "Brazil, Russia, India, and China launched a formal coordination forum (joined by South Africa in 2010) to reform multilateral financial governance."
  },
  {
    id: "hist-2013",
    year: "2013",
    era: "Connectivity & Trade",
    region: "Eurasia & Indo-Pacific",
    title: "Belt and Road Initiative Announced",
    summary:
      "China unveiled transcontinental rail, port, and energy corridor financing across Eurasia, East Africa, and the Indian Ocean."
  },
  {
    id: "hist-2017",
    year: "2017",
    era: "Indo-Pacific",
    region: "Indo-Pacific",
    title: "Revival of the Quadrilateral Security Dialogue (QUAD)",
    summary:
      "India, Japan, Australia, and the United States re-established strategic coordination on maritime domain awareness, supply chains, and critical technology."
  },
  {
    id: "hist-2023",
    year: "2023",
    era: "Multipolar Diplomacy",
    region: "Global",
    title: "G20 New Delhi Declaration & African Union Permanent Membership",
    summary:
      "Under India's G20 Presidency, the 55-member African Union was admitted as a permanent G20 member alongside the announcement of the IMEC corridor."
  },
  {
    id: "hist-2024",
    year: "2024",
    era: "Multipolar Diplomacy",
    region: "Global South",
    title: "BRICS+ Expansion Takes Effect",
    summary:
      "Egypt, Ethiopia, Iran, and the United Arab Emirates formally joined BRICS, expanding the bloc's footprint across energy and Red Sea corridors."
  }
];

export const DAILY_GEOPOLITICAL_QUIZ = [
  {
    id: "q1",
    topic: "Maritime Chokepoints",
    question:
      "Which narrow waterway connects the Persian Gulf to the Gulf of Oman and carries roughly one-fifth of global petroleum liquids transit?",
    options: [
      "Strait of Malacca",
      "Strait of Hormuz",
      "Bab el-Mandeb Strait",
      "Bosphorus Strait"
    ],
    correctIndex: 1,
    explanation:
      "The Strait of Hormuz lies between Iran and Oman/UAE and is the world's most critical oil transit chokepoint."
  },
  {
    id: "q2",
    topic: "Multilateral Blocs",
    question:
      "Which regional union was admitted as a permanent member of the G20 during the 2023 New Delhi Summit?",
    options: [
      "ASEAN",
      "Arab League",
      "African Union",
      "Mercosur"
    ],
    correctIndex: 2,
    explanation:
      "The African Union (AU), representing 55 African states, became a permanent G20 member alongside the European Union at New Delhi in September 2023."
  },
  {
    id: "q3",
    topic: "Strategic Geography",
    question:
      "The Bab el-Mandeb Strait connects the Red Sea to which body of water?",
    options: [
      "Mediterranean Sea",
      "Gulf of Aden",
      "Black Sea",
      "Caspian Sea"
    ],
    correctIndex: 1,
    explanation:
      "Bab el-Mandeb lies between Yemen on the Arabian Peninsula and Djibouti/Eritrea in the Horn of Africa, linking the Red Sea to the Gulf of Aden and Indian Ocean."
  },
  {
    id: "q4",
    topic: "Indo-Pacific",
    question:
      "Which four nations make up the Quadrilateral Security Dialogue (QUAD)?",
    options: [
      "India, US, UK, Australia",
      "India, Japan, Australia, United States",
      "Japan, South Korea, US, Philippines",
      "India, France, Japan, Australia"
    ],
    correctIndex: 1,
    explanation:
      "QUAD comprises India, Japan, Australia, and the United States (whereas AUKUS comprises Australia, the UK, and the US)."
  },
  {
    id: "q5",
    topic: "International Treaties",
    question:
      "Which international convention defines Territorial Seas (12 nautical miles) and Exclusive Economic Zones (200 nautical miles)?",
    options: [
      "Geneva Conventions",
      "UNCLOS (1982)",
      "Vienna Convention on Diplomatic Relations",
      "Montreux Convention"
    ],
    correctIndex: 1,
    explanation:
      "The 1982 United Nations Convention on the Law of the Sea (UNCLOS) establishes global legal maritime boundaries including EEZs and continental shelves."
  },
  {
    id: "q6",
    topic: "Strategic Corridors",
    question:
      "What does the acronym IMEC stand for in global trade and connectivity diplomacy?",
    options: [
      "Indo-Mediterranean Energy Council",
      "India–Middle East–Europe Economic Corridor",
      "International Maritime Enforcement Coalition",
      "Indo-Pacific Manufacturing & Export Compact"
    ],
    correctIndex: 1,
    explanation:
      "IMEC (India–Middle East–Europe Economic Corridor) was announced at the 2023 G20 Summit to link Indian ports with the UAE, Saudi Arabia, Jordan, Israel, and Europe."
  },
  {
    id: "q7",
    topic: "Defence & Security",
    question:
      "Which treaty grants Turkey control over the Bosphorus and Dardanelles straits and regulates naval warship transit into the Black Sea?",
    options: [
      "Treaty of Lausanne",
      "Montreux Convention (1936)",
      "Helsinki Accords",
      "Treaty of Westphalia"
    ],
    correctIndex: 1,
    explanation:
      "The 1936 Montreux Convention governs maritime passage through the Turkish Straits and restricts non-Black Sea naval tonnage and stay duration."
  },
  {
    id: "q8",
    topic: "Global Economy",
    question:
      "Where is the headquarters of the New Development Bank (NDB) established by the BRICS nations located?",
    options: [
      "New Delhi, India",
      "Shanghai, China",
      "Johannesburg, South Africa",
      "Brasilia, Brazil"
    ],
    correctIndex: 1,
    explanation:
      "The New Development Bank (NDB) is headquartered in Shanghai, China, with regional offices including in GIFT City (India) and Johannesburg."
  }
];

export function getCountryOptionsList() {
  return COUNTRY_CATALOG.map((entry) => {
    const profile = getCountryProfile(entry.name);
    return {
      name: profile.name,
      slug: profile.slug,
      flag: profile.flag,
      region: profile.region
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
