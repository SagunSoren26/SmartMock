import { useMemo, useState } from "react";
import type { Test, TestKind, AppUser } from "../types";

interface Props {
  examName: string;
  tests: Test[];
  user: AppUser;
  onBack: () => void;
  onAttempt: (t: Test) => void;
  onRegister?: (t: Test) => void;
}

/** Heuristic classification of a given test slot inside a test series. */
function classify(t: Test): TestKind {
  const n = t.questions.length;
  const title = (t.title + " " + t.examName + " " + (t.subject || "")).toLowerCase();
  if (/live/.test(title)) return "Live";
  if (/full|mock|complete|grand|all in|complete|mega/.test(title) || n >= 40) return "Full";
  if (/chapter|topic|per chapter|part of|section of/.test(title) || n <= 10) return "Chapter";
  if (/subject|quiz/.test(title)) return "Subject";
  if (/sectional|section/.test(title) || n <= 25) return "Sectional";
  return "Subject";
}

export default function TestSeriesPage({
  examName,
  tests,
  onBack,
  onAttempt,
  onRegister,
}: Props) {
  const [tab, setTab] = useState<"mocks" | "pyps">("mocks");
  const [kind, setKind] = useState<TestKind>("Live");
  const [filterState, setFilterState] = useState("");

  const relevant = useMemo(
    () =>
      tab === "mocks"
        ? tests.filter((t) => t.examName === examName && t.visibility === "public")
        : // PYPs: we treat tests whose title contains previous/year/pyp/20 as "PYPs"
          tests.filter(
            (t) =>
              t.visibility === "public" &&
              /previous|year|pyp|20\d\d|past\s*paper/i.test(t.title)
          ),
    [tests, examName, tab]
  );

  const kindBuckets = useMemo(() => {
    const m: Record<TestKind, Test[]> = {
      Live: [],
      Chapter: [],
      Subject: [],
      Sectional: [],
      Full: [],
    };
    for (const t of relevant) m[classify(t)].push(t);
    // add tests without exam-match as "Full" fallback
    return m;
  }, [relevant]);

  const kinds = (Object.keys(kindBuckets) as TestKind[]).filter(
    (k) => kindBuckets[k].length > 0
  );
  // If "Live" tab has no items, default to first available
  const activeKind = kindBuckets[kind]?.length ? kind : kinds[0] ?? "Full";
  const visible = filterState
    ? kindBuckets[activeKind].filter((t) =>
        t.title.toLowerCase().includes(filterState.toLowerCase())
      )
    : kindBuckets[activeKind];

  const total = relevant.length;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <button onClick={onBack} className="mb-3 text-sm font-medium text-slate-500 hover:text-indigo-600">
          ← Back
        </button>

        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              {examName} Mock Test Series 2026 All Tests ({total})
            </h1>
            <p className="text-sm text-slate-400">
              {tab === "mocks" ? "Freshly curated mocks for this exam" : "Previous year papers & memory-based tests"}
            </p>
          </div>
          <input
            value={filterState}
            onChange={(e) => setFilterState(e.target.value)}
            placeholder="Search test…"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        {/* Top Tabs: Mock Tests / PYPs */}
        <div className="mb-5 flex gap-2">
          {([
            { id: "mocks", label: "Mock Tests", count: tests.filter((t) => t.examName === examName && t.visibility === "public").length },
            { id: "pyps", label: "PYPs", count: 0 },
          ] as { id: "mocks" | "pyps"; label: string; count: number }[]).map((t, idx) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                }}
                className={`flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition ${
                  active ? "bg-sky-500 text-white shadow shadow-sky-200" : "bg-white text-slate-600 hover:bg-sky-50"
                }`}
              >
                {t.label}
                {idx === 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      active ? "bg-white/20 text-white" : "bg-sky-100 text-sky-700"
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Sub Tabs by Test Kind with counts */}
        <div className="mb-3 rounded-xl bg-white">
          <div className="flex flex-wrap gap-4 border-b border-slate-100 px-3">
            {kinds.map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`relative py-3 text-sm font-semibold transition ${
                  activeKind === k ? "text-sky-600" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {k} Test ({kindBuckets[k].length})
                {activeKind === k && (
                  <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-sky-500" />
                )}
              </button>
            ))}
          </div>
          {/* overall progress bar (active tab) */}
          <div className="px-3 pb-3 pt-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-indigo-500"
                style={{ width: `${Math.min(100, 20 + kindBuckets[activeKind].length * 12)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Test list */}
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-400">
            No {activeKind.toLowerCase()} tests yet for {examName}.
          </div>
        ) : (
          <div className="space-y-3">
            {visible.map((t, i) => (
              <div
                key={t.id}
                className="group rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow-md sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">
                        🔴 LIVE TEST
                      </span>
                      <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-bold text-white">
                        FREE
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                        {activeKind}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
                        #{i + 1}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-800">{t.title}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
                      <span>ⓘ {t.questions.length} Questions</span>
                      <span>ⓘ {t.questions.length * t.config.marksPerQuestion} Marks</span>
                      <span>ⓘ {t.config.durationMinutes} Mins</span>
                      {t.config.negativeMarking > 0 && (
                        <span className="text-rose-500">ⓘ -{t.config.negativeMarking} neg marking</span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      <a className="text-sky-600 hover:underline">📋 Syllabus</a>
                      <span>🗣️ English, Hindi</span>
                      <span>
                        📅 Live on {formatLiveDate(i)} · {formatLiveTime(i)}
                      </span>
                    </div>
                  </div>

                  <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                    <button
                      onClick={() => onRegister?.(t)}
                      className="min-w-[140px] rounded-xl bg-emerald-500 px-5 py-2.5 font-semibold text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-600"
                    >
                      Register
                    </button>
                    <button
                      onClick={() => onAttempt(t)}
                      className="rounded-xl border border-sky-500 px-5 py-2.5 text-sm font-semibold text-sky-600 hover:bg-sky-50"
                    >
                      Start →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ===== small helpers for demo dates ===== */
function formatLiveDate(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + 3 + offset);
  return `${d.getDate()} ${d.toLocaleString("en-US", { month: "short" })}`;
}
function formatLiveTime(offset: number) {
  const start = 9 + (offset % 6);
  return `${start}:00 to ${start + 2}:00`;
}
