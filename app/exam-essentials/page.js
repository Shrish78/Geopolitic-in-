import { fetchLatestArticles } from "../lib/supabase";
import {
  startNewsScheduler,
  waitForInitialIngestion,
  runNewsIngestion,
  getIngestionStatus
} from "../lib/newsIngestion";
import {
  generateArticleSlug,
  extractOrganizationsFromArticle,
  getArticleLocationLabel,
  getArticlePrimaryDesk
} from "../lib/articles";
import {
  COUNTRY_CATALOG,
  getArticleCountries,
  getCountryProfile
} from "../lib/countries";
import ExamEssentialsClient from "../components/ExamEssentialsClient";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const metadata = {
  title: "Govt Exam Essentials & Daily Geopolitics Quiz — GEOPOLITIC.IN",
  description:
    "UPSC, CDS, NDA, CAPF, and competitive exam geopolitics current affairs notes and daily quiz grounded in verified international news from GEOPOLITIC.IN."
};

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle(items, seedStr) {
  return [...items]
    .map((item, idx) => ({
      item,
      weight: hashString(`${seedStr}:${idx}:${String(item)}`)
    }))
    .sort((a, b) => a.weight - b.weight)
    .map((entry) => entry.item);
}

function getTodayDateKeyIST() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata"
  });
}

function mapArticleToExamTopic(article) {
  const countries = getArticleCountries(article);
  const cat = String(article.category || "").toUpperCase();

  if (countries.includes("India")) return "India & Neighbourhood";
  if (cat === "DEFENSE" || cat === "CONFLICT") return "Defence & Security";
  if (cat === "ECONOMY" || cat === "SANCTIONS") return "Global Economy";
  return "International Relations";
}

function buildDailyQuiz(articles, dateKey) {
  const questions = [];
  const usedCountries = new Set();

  // Gather countries actively appearing in today's live wire
  const activeCountryNames = [];
  const countryToLeadArticle = new Map();
  for (const article of articles) {
    for (const country of getArticleCountries(article)) {
      if (!countryToLeadArticle.has(country)) {
        countryToLeadArticle.set(country, article);
        activeCountryNames.push(country);
      }
    }
  }

  // Fallback to catalog order if live wire is sparse
  const candidateNames = [
    ...activeCountryNames,
    ...COUNTRY_CATALOG.map((c) => c.name).filter((n) => !countryToLeadArticle.has(n))
  ];

  const validProfiles = candidateNames
    .map((name) => getCountryProfile(name))
    .filter((p) => p && p.capital && p.capital !== "—" && Array.isArray(p.blocs) && p.blocs.length > 0);

  const allCapitals = Array.from(
    new Set(
      COUNTRY_CATALOG.map((c) => getCountryProfile(c.name)?.capital).filter(
        (cap) => cap && cap !== "—"
      )
    )
  );

  const allBlocs = [
    "NATO",
    "BRICS",
    "Quad",
    "SCO",
    "G7",
    "OPEC",
    "ASEAN",
    "EU",
    "AUKUS",
    "CSTO"
  ];

  // 1. Capital & Strategic Context questions for countries in today's news (up to 3)
  for (const profile of validProfiles) {
    if (questions.length >= 3) break;
    if (usedCountries.has(profile.name)) continue;

    const leadArticle = countryToLeadArticle.get(profile.name);
    const distractors = deterministicShuffle(
      allCapitals.filter((c) => c !== profile.capital),
      `${dateKey}:cap:${profile.name}`
    ).slice(0, 3);

    if (distractors.length < 3) continue;

    const options = deterministicShuffle(
      [profile.capital, ...distractors],
      `${dateKey}:optcap:${profile.name}`
    );

    usedCountries.add(profile.name);
    questions.push({
      id: `q-cap-${profile.slug}`,
      topic: "World Geography & Capitals",
      question: leadArticle
        ? `${profile.name} is featured in current Geopolitic.in reporting ("${leadArticle.title.slice(
            0,
            78
          )}${leadArticle.title.length > 78 ? "…" : ""}"). What is the capital of ${profile.name}?`
        : `What is the capital city of ${profile.officialName}?`,
      options,
      correctIndex: options.indexOf(profile.capital),
      explanation: `${profile.capital} is the capital of ${profile.officialName}, located in ${profile.subregion} (${profile.region}). Key strategic domains include ${profile.strategicDomains
        .slice(0, 2)
        .join(" and ")}.`,
      relatedSlug: leadArticle ? generateArticleSlug(leadArticle) : null,
      relatedTitle: leadArticle ? leadArticle.title : null,
      countrySlug: profile.slug,
      countryName: profile.name
    });
  }

  // 2. Multilateral Groupings & Blocs questions (up to 3)
  for (const profile of validProfiles) {
    if (questions.length >= 6) break;
    if (usedCountries.has(profile.name)) continue;

    const knownBloc = profile.blocs.find((b) => allBlocs.includes(b));
    if (!knownBloc) continue;

    const nonMemberBlocs = deterministicShuffle(
      allBlocs.filter(
        (b) => !profile.blocs.some((pb) => pb.toLowerCase().includes(b.toLowerCase()))
      ),
      `${dateKey}:bloc:${profile.name}`
    ).slice(0, 3);

    if (nonMemberBlocs.length < 3) continue;

    const options = deterministicShuffle(
      [knownBloc, ...nonMemberBlocs],
      `${dateKey}:optbloc:${profile.name}`
    );
    const leadArticle = countryToLeadArticle.get(profile.name);

    usedCountries.add(profile.name);
    questions.push({
      id: `q-bloc-${profile.slug}`,
      topic: "International Organizations & Blocs",
      question: `Which of the following multilateral groupings or alliances includes ${profile.name} (${profile.officialName})?`,
      options,
      correctIndex: options.indexOf(knownBloc),
      explanation: `${profile.name} is a member of ${profile.blocs.join(", ")}.`,
      relatedSlug: leadArticle ? generateArticleSlug(leadArticle) : null,
      relatedTitle: leadArticle ? leadArticle.title : null,
      countrySlug: profile.slug,
      countryName: profile.name
    });
  }

  // 3. Strategic Subregion / Theater identification from live articles (up to 2)
  const allSubregions = Array.from(
    new Set(
      COUNTRY_CATALOG.map((c) => getCountryProfile(c.name)?.subregion).filter(Boolean)
    )
  );

  for (const profile of validProfiles) {
    if (questions.length >= 8) break;
    if (usedCountries.has(profile.name)) continue;

    const distractors = deterministicShuffle(
      allSubregions.filter((s) => s !== profile.subregion),
      `${dateKey}:sub:${profile.name}`
    ).slice(0, 3);

    if (distractors.length < 3) continue;

    const options = deterministicShuffle(
      [profile.subregion, ...distractors],
      `${dateKey}:optsub:${profile.name}`
    );
    const leadArticle = countryToLeadArticle.get(profile.name);

    usedCountries.add(profile.name);
    questions.push({
      id: `q-region-${profile.slug}`,
      topic: "Strategic Geography",
      question: `In international relations and strategic geography, ${profile.name} is classified under which subregion?`,
      options,
      correctIndex: options.indexOf(profile.subregion),
      explanation: `${profile.name} is located in ${profile.subregion} (${profile.region} theater). ${profile.overview}`,
      relatedSlug: leadArticle ? generateArticleSlug(leadArticle) : null,
      relatedTitle: leadArticle ? leadArticle.title : null,
      countrySlug: profile.slug,
      countryName: profile.name
    });
  }

  return questions;
}

export default async function ExamEssentialsPage() {
  startNewsScheduler();

  let articles = [];
  const status = getIngestionStatus();

  try {
    articles = await fetchLatestArticles({ limit: 120 });

    if (articles.length === 0) {
      let timer;
      const budgetWait = (p) =>
        Promise.race([
          Promise.resolve(p).catch(() => null),
          new Promise((resolve) => {
            timer = setTimeout(() => resolve(null), 3000);
          })
        ]).finally(() => clearTimeout(timer));

      if (status.isRunning) {
        await budgetWait(waitForInitialIngestion());
      } else if (!status.lastRunAt) {
        await budgetWait(runNewsIngestion({ trigger: "exam-essentials-cold-boot" }));
      }
      articles = await fetchLatestArticles({ limit: 120 });
    }
  } catch (err) {
    console.error("[SSR /exam-essentials] Recoverable error:", err?.message || err);
  }

  const dateKey = getTodayDateKeyIST();
  const quizQuestions = buildDailyQuiz(articles, dateKey);

  const studyNotes = articles.slice(0, 24).map((article) => {
    const countries = getArticleCountries(article);
    const organizations = extractOrganizationsFromArticle(article);
    return {
      id: article.id,
      slug: generateArticleSlug(article),
      title: article.title,
      summary: article.summary || "",
      takeaways: Array.isArray(article.takeaways) ? article.takeaways : [],
      examTopic: mapArticleToExamTopic(article),
      desk: getArticlePrimaryDesk(article),
      location: getArticleLocationLabel(article),
      countries,
      organizations,
      published_at: article.published_at || article.created_at || null
    };
  });

  return (
    <ExamEssentialsClient
      dateKey={dateKey}
      studyNotes={studyNotes}
      quizQuestions={quizQuestions}
      totalLiveArticles={articles.length}
    />
  );
}
