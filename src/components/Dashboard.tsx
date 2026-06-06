import { useMemo, useState } from "react";
import type { Test, AppUser, AttemptResult } from "../types";

interface Props {
  user: AppUser;
  tests: Test[];
  attempts: AttemptResult[];
  onAttempt: (t: Test) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onAnalytics: () => void;
  onPlanner: () => void;
  onAdmin: () => void;
  onBrowseExam: (examName: string) => void;
  onOpenSeries: (examName: string) => void;
}

/* ================= Popular Indian Exam Categories ================= */

interface ExamCategory {
  name: string;
  logo: string; // emoji or short text placeholder
  color: string; // tailwind gradient classes
  short: string;
}

const POPULAR_EXAMS: ExamCategory[] = [
  { name: "ISRO Technical", short: "ISRO", logo: "🛰️", color: "from-orange-500 to-amber-600" },
  { name: "DRDO STA", short: "DRDO", logo: "🔬", color: "from-blue-500 to-sky-600" },
  { name: "UPPSC Polytechnic", short: "UPPSC", logo: "📚", color: "from-rose-500 to-pink-600" },
  { name: "RRB JE", short: "RRB JE", logo: "🚂", color: "from-red-500 to-rose-600" },
  { name: "CIL MT", short: "CIL", logo: "⚒️", color: "from-slate-600 to-slate-800" },
  { name: "IBPS SO", short: "IBPS SO", logo: "🏦", color: "from-cyan-500 to-blue-600" },
  { name: "RRB SSE", short: "RRB SSE", logo: "🚆", color: "from-red-500 to-rose-600" },
  { name: "RBI Assistant", short: "RBI", logo: "🏛️", color: "from-yellow-500 to-amber-600" },
  { name: "WBPSC Clerkship", short: "WBPSC", logo: "📝", color: "from-violet-500 to-purple-600" },
  { name: "Kolkata Police", short: "KP", logo: "🚓", color: "from-sky-500 to-indigo-600" },
  { name: "SBI Clerk", short: "SBI", logo: "🏧", color: "from-blue-600 to-indigo-700" },
  { name: "IBPS Clerk", short: "IBPS", logo: "🏦", color: "from-cyan-600 to-teal-600" },
  { name: "SSC CGL", short: "SSC", logo: "🎓", color: "from-indigo-500 to-violet-600" },
  { name: "SSC CHSL", short: "CHSL", logo: "📋", color: "from-emerald-500 to-teal-600" },
  { name: "GATE CS", short: "GATE", logo: "🧠", color: "from-fuchsia-500 to-violet-600" },
  { name: "Banking", short: "Bank", logo: "💰", color: "from-teal-500 to-emerald-600" },
];

const DIFF_COLOR: Record<string, string> = {
  Easy: "bg-emerald-50 text-emerald-700",
  Medium: "bg-amber-50 text-amber-700",
  Hard: "bg-rose-50 text-rose-700",
};

export default function Dashboard({
  user,
  tests,
  attempts,
  onAttempt,
  onCreate,
  onDelete,
  onAnalytics,
  onPlanner,
  onAdmin,
  onBrowseExam,
  onOpenSeries,
}: Props) {
  const [tab, setTab] = useState<"public" | "private">("public");
  const [exam, setExam] = useState<string>("All");
  const [seriesOffset, setSeriesOffset] = useState(0);

  const publicTests = tests.filter((t) => t.visibility === "public");
  const privateTests = tests.filter(
    (t) => t.visibility === "private" && t.createdBy === user.id
  );

  const examNames = useMemo(
    () => ["All", ...Array.from(new Set(publicTests.map((t) => t.examName)))],
    [publicTests]
  );

  const shown = (tab === "public" ? publicTests : privateTests).filter(
    (t) => exam === "All" || t.examName === exam
  );

  const myAttempts = attempts.filter((a) => a.userId === user.id);
  const avgScore = myAttempts.length
    ? Math.round(myAttempts.reduce((s, a) => s + a.percentage, 0) / myAttempts.length)
    : 0;

  // For the test-series cards, show public tests enriched with pseudo-progress
  const seriesCards = publicTests.map((t, i) => {
    const attempt = myAttempts.find((a) => a.testId === t.id);
    const progress = attempt?.percentage ?? 0;
    const totalQs = t.questions.length * 25;
    const students = [1240, 34_700, 491_700, 6500, 92_300, 7_800, 432_100, 15_200, 68_400, 2100, 842_000, 12_300, 38_900][i % 13];
    return {
      test: t,
      progress,
      totalQs,
      students,
      attempted: !!attempt,
    };
  });

  const visibleSeries = seriesCards.slice(seriesOffset, seriesOffset + 3);
  const maxOffset = Math.max(0, seriesCards.length - 3);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Greeting + quick stats */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {user.name.split(" ")[0]} 👋
          </h1>
          <p className="text-slate-500">
            {user.role === "user"
              ? "Browse exams, attempt mocks, or create your own AI test."
              : "Manage and publish examination content."}
          </p>
        </div>
        <button
          onClick={onCreate}
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-200 transition hover:from-indigo-700 hover:to-violet-700"
        >
          + Create AI Test
        </button>
      </div>

      {/* Top stat cards */}
      <div className="mb-8 grid gap-3 sm:grid-cols-4">
        {[
          { label: "Tests Taken", value: myAttempts.length, icon: "📝" },
          { label: "Avg Score", value: `${avgScore}%`, icon: "🎯" },
          { label: "Public Tests", value: publicTests.length, icon: "🌐" },
          { label: "My Tests", value: privateTests.length, icon: "🔒" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xl">{s.icon}</div>
            <div className="mt-1 text-2xl font-bold text-slate-800">{s.value}</div>
            <div className="text-xs text-slate-400">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Quick links */}
      <div className="mb-8 flex flex-wrap gap-3">
        <button
          onClick={onAnalytics}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
        >
          📊 Performance Analytics
        </button>
        <button
          onClick={onPlanner}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
        >
          🗓️ AI Study Planner
        </button>
        {(user.role === "super" || user.role === "sub") && (
          <button
            onClick={onAdmin}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
          >
            ⚙️ Admin Dashboard
          </button>
        )}
      </div>

      {/* ===================== YOUR EXAMS ===================== */}
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Your Exams</h2>
          <p className="text-sm text-slate-400">Popular Indian competitive exam categories</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => alert("Exam editor coming soon — tap any exam to browse its tests.")}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + Add More Exams
          </button>
          <button
            onClick={() => onBrowseExam("All")}
            className="rounded-lg bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-700 hover:bg-cyan-100"
          >
            View All
          </button>
        </div>
      </div>
      <div className="mb-10 -mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="flex min-w-max gap-3">
          {POPULAR_EXAMS.map((ex) => (
            <button
              key={ex.short}
              onClick={() => onBrowseExam(ex.name)}
              className="group flex min-w-[220px] items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-left transition hover:border-indigo-300 hover:shadow-md"
            >
              <div
                className={`flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-gradient-to-br ${ex.color} text-xl text-white shadow`}
              >
                {ex.logo}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-800">{ex.name}</p>
                <p className="text-xs text-slate-400">Browse mock tests →</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ===================== YOUR RECENT TEST SERIES ===================== */}
      {seriesCards.length > 0 && (
        <div className="mb-10">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Your Recent Test Series</h2>
              <p className="text-sm text-slate-400">Continue your progress</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setSeriesOffset((o) => Math.max(0, o - 1))}
                disabled={seriesOffset === 0}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sky-700 transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous"
              >
                ←
              </button>
              <button
                onClick={() => setSeriesOffset((o) => Math.min(maxOffset, o + 1))}
                disabled={seriesOffset >= maxOffset}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sky-700 transition hover:bg-sky-200 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next"
              >
                →
              </button>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleSeries.map(({ test, progress, students, attempted }) => (
              <div
                key={test.id}
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="relative h-28 bg-gradient-to-br from-fuchsia-200 via-violet-200 to-indigo-200">
                  <div className="absolute left-4 top-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-xl shadow">
                    🎯
                  </div>
                  <div className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm">
                    ⚡ {students.toLocaleString("en-IN")} Students
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-semibold leading-snug text-slate-800">
                    {test.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {test.examName} · {test.subject}
                  </p>
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs text-slate-500">
                      <span>
                        {attempted ? `${progress}% attempted` : "0% attempted"}
                      </span>
                      <span>{attempted ? "Resume" : "Not started"}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-500"
                        style={{ width: `${Math.max(1, progress)}%` }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => onOpenSeries(test.examName)}
                    className="mt-4 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow shadow-sky-200 transition hover:from-cyan-600 hover:to-sky-600"
                  >
                    Go To Test Series →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================== TABS: Public/Private tests ===================== */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {(["public", "private"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold capitalize transition ${
                tab === t ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"
              }`}
            >
              {tab === t ? (t === "public" ? "🌐 Public Tests" : "🔒 My Private Tests") : t}
            </button>
          ))}
        </div>
        {tab === "public" && (
          <select
            value={exam}
            onChange={(e) => setExam(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
          >
            {examNames.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-10 text-center text-slate-400">
          {tab === "private"
            ? "No private tests yet — click '+ Create AI Test' to build one from a PDF."
            : "No tests in this category."}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((t) => (
            <div
              key={t.id}
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="mb-2 flex items-start justify-between gap-2">
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                  {t.examName}
                </span>
                <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${DIFF_COLOR[t.difficulty]}`}>
                  {t.difficulty}
                </span>
              </div>
              <h3 className="font-semibold text-slate-800">{t.title}</h3>
              <p className="mt-0.5 text-xs text-slate-500">{t.subject}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                <span className="rounded-full bg-slate-100 px-2.5 py-1">📋 {t.questions.length} Qs</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1">⏱ {t.config.durationMinutes}m</span>
                {t.config.negativeMarking > 0 && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">−{t.config.negativeMarking}</span>
                )}
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button
                  onClick={() => onAttempt(t)}
                  className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  {t.attempts > 0 ? "Re-attempt" : "Start"} →
                </button>
                {t.visibility === "private" && t.createdBy === user.id && (
                  <button
                    onClick={() => onDelete(t.id)}
                    className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-400 transition hover:text-red-500"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
