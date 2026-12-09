"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sun,
  Moon,
  Menu,
  X,
  GraduationCap,
  ChevronRight,
  Clock,
  Globe,
  Award,
  Search
} from "lucide-react";

const EXAM_TOPICS = [
  "All",
  "India & Neighbourhood",
  "International Relations",
  "Defence & Security",
  "Global Economy"
];

function formatDateShort(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (!Number.isFinite(d.getTime())) return "";
  return (
    d.toLocaleString("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }) + " IST"
  );
}

export default function ExamEssentialsClient({
  dateKey,
  studyNotes = [],
  quizQuestions = [],
  totalLiveArticles = 0
}) {
  const [darkMode, setDarkMode] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("notes");
  const [selectedTopic, setSelectedTopic] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Interactive Quiz State
  const [answers, setAnswers] = useState({});
  const [bestScore, setBestScore] = useState(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("geopolitic_theme_v2");
      if (savedTheme === "light") setDarkMode(false);
      else if (savedTheme === "dark") setDarkMode(true);

      const saved = localStorage.getItem(`geopolitic_quiz_${dateKey}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.bestScore === "number") {
          setBestScore(parsed.bestScore);
        }
      }
    } catch {
      // ignore localStorage errors
    }
  }, [dateKey]);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("geopolitic_theme_v2", next ? "dark" : "light");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const answeredCount = Object.keys(answers).length;
  const correctCount = useMemo(() => {
    return quizQuestions.reduce((acc, q) => {
      return answers[q.id] === q.correctIndex ? acc + 1 : acc;
    }, 0);
  }, [answers, quizQuestions]);

  useEffect(() => {
    if (quizQuestions.length > 0 && answeredCount === quizQuestions.length) {
      const nextBest = bestScore === null ? correctCount : Math.max(bestScore, correctCount);
      setBestScore(nextBest);
      try {
        localStorage.setItem(
          `geopolitic_quiz_${dateKey}`,
          JSON.stringify({ bestScore: nextBest, completedAt: new Date().toISOString() })
        );
      } catch {
        // ignore
      }
    }
  }, [answeredCount, correctCount, bestScore, dateKey, quizQuestions.length]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studyNotes.filter((note) => {
      const topicMatch = selectedTopic === "All" || note.examTopic === selectedTopic;
      const searchMatch =
        !q ||
        `${note.title} ${note.summary} ${note.countries.join(" ")} ${note.organizations.join(" ")}`
          .toLowerCase()
          .includes(q);
      return topicMatch && searchMatch;
    });
  }, [studyNotes, selectedTopic, searchQuery]);

  const handleSelectOption = (questionId, optionIndex) => {
    if (answers[questionId] !== undefined) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleResetQuiz = () => {
    setAnswers({});
  };

  const navLinks = [
    { label: "Home", href: "/" },
    { label: "World", href: "/?region=ALL" },
    { label: "India", href: "/country/india" },
    { label: "Defence", href: "/?category=DEFENSE" },
    { label: "Economy", href: "/?category=ECONOMY" },
    { label: "Govt Exam Essentials", href: "/exam-essentials", active: true }
  ];

  return (
    <div className={darkMode ? "dark" : ""}>
      <div className="min-h-screen bg-[#F4F2EC] dark:bg-[#0B1524] text-[#0B1524] dark:text-[#F1F0EB] transition-colors">
        {/* EDITORIAL HEADER */}
        <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 dark:bg-[#0B1524]/95 backdrop-blur-md border-b border-[#D5DDE6] dark:border-[#293B50]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="h-14 sm:h-16 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen((prev) => !prev)}
                  aria-label="Toggle navigation"
                  className="lg:hidden w-9 h-9 rounded-md flex items-center justify-center bg-[#EBF0F5] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#F1F0EB]"
                >
                  {mobileNavOpen ? (
                    <X size={16} strokeWidth={1.75} />
                  ) : (
                    <Menu size={16} strokeWidth={1.75} />
                  )}
                </button>

                <Link href="/" className="flex items-center gap-2 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-[#9E762A] dark:bg-[#E6BD72]" />
                  <span className="text-lg sm:text-xl font-black tracking-tight text-[#0B1524] dark:text-[#F1F0EB]">
                    GEOPOLITIC<span className="text-[#9E762A] dark:text-[#E6BD72]">.IN</span>
                  </span>
                </Link>
              </div>

              <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5">
                {navLinks.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`text-[13px] font-medium whitespace-nowrap transition-colors ${
                      item.active
                        ? "text-[#9E762A] dark:text-[#E6BD72] font-semibold"
                        : "text-[#475A72] dark:text-[#B2BDCA] hover:text-[#9E762A] dark:hover:text-[#E6BD72]"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                  className="w-9 h-9 rounded-md flex items-center justify-center bg-[#EBF0F5] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#E6BD72] hover:border-[#9E762A] dark:hover:border-[#E6BD72] transition-colors"
                >
                  {darkMode ? (
                    <Sun size={15} strokeWidth={1.75} />
                  ) : (
                    <Moon size={15} strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            {mobileNavOpen && (
              <nav
                aria-label="Mobile navigation"
                className="lg:hidden py-3 border-t border-[#D5DDE6] dark:border-[#293B50] flex flex-wrap gap-2"
              >
                {navLinks.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className={`px-3 py-1.5 rounded-md font-mono text-xs border ${
                      item.active
                        ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] border-[#9E762A] dark:border-[#E6BD72] font-semibold"
                        : "bg-[#EBF0F5] dark:bg-[#132238] border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#F1F0EB]"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {/* TOP BACK BAR */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72] text-xs font-mono font-semibold text-[#0B1524] dark:text-[#F1F0EB] transition-colors"
            >
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              Back to Geopolitic.in News
            </Link>

            <span className="font-mono text-[11px] text-[#475A72] dark:text-[#779AB8]">
              Edition: {dateKey} · Grounded in {totalLiveArticles} live dispatches
            </span>
          </div>

          {/* HERO BANNER */}
          <section className="p-6 sm:p-8 rounded-lg bg-[#132238] text-[#F1F0EB] border border-[#293B50] mb-8 shadow-card">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-[#E6BD72] uppercase mb-2">
                  <GraduationCap size={14} strokeWidth={1.75} aria-hidden="true" />
                  GEOPOLITIC.IN · UPSC · CDS · NDA · CAPF · SSC
                </p>
                <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#F1F0EB] tracking-tight leading-tight">
                  Govt Exam Essentials &amp; Daily Geopolitics Quiz
                </h1>
                <p className="text-sm text-[#B2BDCA] mt-3 leading-relaxed">
                  Structured international relations notes, multilateral institutions, strategic
                  geography, and daily multiple-choice practice derived directly from live global
                  news coverage on GEOPOLITIC.IN.
                </p>
              </div>

              <div className="inline-flex items-center p-1 rounded-md bg-[#0B1524] border border-[#293B50] shrink-0 self-start lg:self-end">
                <button
                  type="button"
                  onClick={() => setActiveTab("notes")}
                  className={`px-4 py-2 rounded font-mono text-xs font-semibold transition-colors ${
                    activeTab === "notes"
                      ? "bg-[#E6BD72] text-[#0B1524]"
                      : "text-[#B2BDCA] hover:text-[#F1F0EB]"
                  }`}
                >
                  Study Notes ({studyNotes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("quiz")}
                  className={`px-4 py-2 rounded font-mono text-xs font-semibold transition-colors ${
                    activeTab === "quiz"
                      ? "bg-[#E6BD72] text-[#0B1524]"
                      : "text-[#B2BDCA] hover:text-[#F1F0EB]"
                  }`}
                >
                  Daily Quiz ({quizQuestions.length} Qs)
                </button>
              </div>
            </div>
          </section>

          {activeTab === "notes" ? (
            /* CURRENT AFFAIRS STUDY NOTES */
            <section className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 md:pb-0">
                  {EXAM_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setSelectedTopic(topic)}
                      className={`shrink-0 px-3 py-1.5 rounded-md border font-mono text-[11px] font-semibold transition-colors ${
                        selectedTopic === topic
                          ? "bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] border-[#9E762A] dark:border-[#E6BD72]"
                          : "bg-[#FFFFFF] dark:bg-[#132238] text-[#0B1524] dark:text-[#B2BDCA] border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72]"
                      }`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-64 shrink-0">
                  <Search
                    size={13}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475A72] dark:text-[#779AB8]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter notes by country, bloc..."
                    aria-label="Filter exam study notes"
                    className="w-full h-9 pl-8 pr-3 rounded-md bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] focus:border-[#9E762A] dark:focus:border-[#E6BD72] focus:outline-none font-mono text-xs text-[#0B1524] dark:text-[#F1F0EB] placeholder:text-[#475A72] dark:placeholder:text-[#779AB8]"
                  />
                </div>
              </div>

              {filteredNotes.length === 0 ? (
                <div className="p-8 rounded-lg bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] text-center">
                  <p className="font-serif text-lg font-bold mb-1">
                    No study briefs match this filter
                  </p>
                  <p className="text-xs text-[#475A72] dark:text-[#B2BDCA]">
                    Switch back to All topics or clear the search query to view all live
                    current-affairs notes.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredNotes.map((note) => (
                    <article
                      key={note.id}
                      className="editorial-card p-5 rounded-lg bg-[#FFFFFF] dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] hover:border-[#9E762A] dark:hover:border-[#E6BD72]/55 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mb-2">
                          <span className="text-[#9E762A] dark:text-[#E6BD72] font-bold uppercase">
                            {note.examTopic}
                          </span>
                          {note.published_at && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock size={11} strokeWidth={1.75} aria-hidden="true" />
                              {formatDateShort(note.published_at)}
                            </span>
                          )}
                        </div>

                        <h2 className="font-serif text-lg font-bold leading-snug text-[#0B1524] dark:text-[#F1F0EB] mb-2">
                          <Link
                            href={`/news/${note.slug}`}
                            className="hover:text-[#9E762A] dark:hover:text-[#E6BD72] transition-colors"
                          >
                            {note.title}
                          </Link>
                        </h2>

                        {note.summary && (
                          <p className="text-xs sm:text-[13px] text-[#475A72] dark:text-[#B2BDCA] leading-relaxed mb-3">
                            {note.summary}
                          </p>
                        )}

                        {note.takeaways.length > 0 && (
                          <ul className="space-y-1.5 mb-3 pt-2.5 border-t border-[#D5DDE6]/70 dark:border-[#293B50]">
                            {note.takeaways.slice(0, 2).map((point, idx) => (
                              <li
                                key={idx}
                                className="flex items-start gap-2 text-xs text-[#24364B] dark:text-[#D5DEE8] leading-relaxed"
                              >
                                <span className="font-mono text-[#9E762A] dark:text-[#E6BD72] font-bold shrink-0">
                                  0{idx + 1}.
                                </span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="pt-3 mt-2 border-t border-[#D5DDE6]/70 dark:border-[#293B50] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#475A72] dark:text-[#779AB8]">
                          <Globe size={11} strokeWidth={1.75} aria-hidden="true" />
                          <span>{note.location}</span>
                          {note.organizations.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#0B1524] dark:text-[#F1F0EB] font-semibold">
                                {note.organizations.slice(0, 2).join(", ")}
                              </span>
                            </>
                          )}
                        </div>

                        <Link
                          href={`/news/${note.slug}`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#9E762A] dark:text-[#E6BD72] hover:underline"
                        >
                          <span>Read Full Report</span>
                          <ChevronRight size={13} strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : (
            /* INTERACTIVE DAILY GEOPOLITICS QUIZ */
            <section className="max-w-3xl mx-auto space-y-5">
              {/* Scoreboard */}
              <div className="p-4 sm:p-5 rounded-lg bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] flex items-center justify-center shrink-0">
                    <Award size={18} strokeWidth={1.85} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#475A72] dark:text-[#779AB8]">
                      Daily Geopolitics Quiz · {dateKey}
                    </p>
                    <p className="font-mono text-sm font-bold text-[#0B1524] dark:text-[#F1F0EB] tabular-nums">
                      Score: {correctCount} / {quizQuestions.length}
                      <span className="text-[#475A72] dark:text-[#779AB8] font-normal ml-2">
                        ({answeredCount} answered)
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {bestScore !== null && (
                    <span className="font-mono text-[11px] text-[#9E762A] dark:text-[#E6BD72] font-semibold tabular-nums">
                      Today&apos;s Best: {bestScore}/{quizQuestions.length}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleResetQuiz}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5] dark:bg-[#192B40] hover:border-[#9E762A] dark:hover:border-[#E6BD72] font-mono text-xs font-semibold transition-colors"
                  >
                    <RotateCcw size={13} strokeWidth={1.75} aria-hidden="true" />
                    Reset Quiz
                  </button>
                </div>
              </div>

              {/* Quiz Question Cards */}
              {quizQuestions.map((q, qIdx) => {
                const selectedIdx = answers[q.id];
                const isAnswered = selectedIdx !== undefined;
                const isCorrect = selectedIdx === q.correctIndex;

                return (
                  <div
                    key={q.id}
                    className="p-5 sm:p-6 rounded-lg bg-[#FFFFFF] dark:bg-[#132238] border border-[#D5DDE6] dark:border-[#293B50] space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
                      <span className="text-[#9E762A] dark:text-[#E6BD72] font-bold">
                        Question 0{qIdx + 1} · {q.topic}
                      </span>
                      {isAnswered && (
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isCorrect
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {isCorrect ? (
                            <>
                              <CheckCircle2 size={13} strokeWidth={2} /> Correct
                            </>
                          ) : (
                            <>
                              <XCircle size={13} strokeWidth={2} /> Incorrect
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    <h2 className="font-serif text-lg sm:text-xl font-bold text-[#0B1524] dark:text-[#F1F0EB] leading-snug">
                      {q.question}
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isThisSelected = selectedIdx === optIdx;
                        const isThisCorrect = optIdx === q.correctIndex;

                        let btnStyle =
                          "bg-[#EBF0F5]/70 dark:bg-[#192B40] border-[#D5DDE6] dark:border-[#293B50] text-[#0B1524] dark:text-[#F1F0EB] hover:border-[#9E762A] dark:hover:border-[#E6BD72]";
                        if (isAnswered) {
                          if (isThisCorrect) {
                            btnStyle =
                              "bg-emerald-50 dark:bg-emerald-950/45 border-emerald-500/60 text-emerald-900 dark:text-emerald-200 font-semibold";
                          } else if (isThisSelected && !isThisCorrect) {
                            btnStyle =
                              "bg-rose-50 dark:bg-rose-950/45 border-rose-400/60 text-rose-900 dark:text-rose-200";
                          } else {
                            btnStyle =
                              "bg-[#EBF0F5]/40 dark:bg-[#0B1524]/50 border-[#D5DDE6]/70 dark:border-[#293B50]/60 text-[#475A72] dark:text-[#779AB8] opacity-75";
                          }
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={isAnswered}
                            onClick={() => handleSelectOption(q.id, optIdx)}
                            className={`px-3.5 py-2.5 rounded-md border text-left text-xs sm:text-sm transition-colors flex items-center gap-2.5 ${btnStyle}`}
                          >
                            <span className="font-mono text-[11px] font-bold opacity-70 shrink-0">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {isAnswered && (
                      <div className="p-3.5 rounded-md bg-[#EBF0F5]/70 dark:bg-[#192B40] border border-[#D5DDE6] dark:border-[#293B50] space-y-2">
                        <p className="text-xs sm:text-[13px] text-[#24364B] dark:text-[#D5DEE8] leading-relaxed">
                          <strong className="text-[#9E762A] dark:text-[#E6BD72]">
                            Explanation:
                          </strong>{" "}
                          {q.explanation}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                          {q.relatedSlug && (
                            <Link
                              href={`/news/${q.relatedSlug}`}
                              className="text-[#9E762A] dark:text-[#E6BD72] font-semibold hover:underline"
                            >
                              Read Related Geopolitic.in Report →
                            </Link>
                          )}
                          {q.countrySlug && (
                            <Link
                              href={`/country/${q.countrySlug}`}
                              className="text-[#3B6282] dark:text-[#779AB8] font-semibold hover:text-[#9E762A] dark:hover:text-[#E6BD72]"
                            >
                              Open {q.countryName} Intelligence Hub →
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setActiveTab("notes")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#9E762A] dark:bg-[#E6BD72] text-[#FFFFFF] dark:text-[#0B1524] font-mono text-xs font-bold hover:opacity-90 transition-opacity"
                >
                  <BookOpen size={14} strokeWidth={1.75} aria-hidden="true" />
                  Browse Full Current Affairs Study Notes
                </button>
              </div>
            </section>
          )}
        </main>

        {/* FOOTER */}
        <footer className="mt-12 border-t border-[#D5DDE6] dark:border-[#293B50] bg-[#EBF0F5]/70 dark:bg-[#132238]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <Link
                href="/"
                className="text-lg font-black tracking-tight text-[#0B1524] dark:text-[#F1F0EB]"
              >
                GEOPOLITIC<span className="text-[#9E762A] dark:text-[#E6BD72]">.IN</span>
              </Link>
              <p className="font-mono text-[10px] text-[#475A72] dark:text-[#779AB8] mt-1">
                © {new Date().getFullYear()} GEOPOLITIC.IN. All rights reserved.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[#475A72] dark:text-[#B2BDCA]">
              <Link href="/" className="hover:text-[#9E762A] dark:hover:text-[#E6BD72]">
                Home
              </Link>
              <Link href="/country/india" className="hover:text-[#9E762A] dark:hover:text-[#E6BD72]">
                India Desk
              </Link>
              <Link href="/brief-scroll" className="hover:text-[#9E762A] dark:hover:text-[#E6BD72]">
                Brief Scroll
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
