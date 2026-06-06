import { useMemo, useState } from "react";
import type { MCQQuestion, UserAnswer, ExamConfig } from "../types";
import {
  computeResult,
  aiPerformanceAnalysis,
  generateStudyPlan,
} from "../utils/analytics";

interface Props {
  questions: MCQQuestion[];
  answers: UserAnswer[];
  config: ExamConfig;
  onRetake: () => void;
  onDashboard: () => void;
}

const fmtT = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
};

export default function ResultsScreen({
  questions,
  answers,
  config,
  onRetake,
  onDashboard,
}: Props) {
  const [filter, setFilter] = useState<"all" | "correct" | "wrong" | "skipped">("all");
  const [view, setView] = useState<"report" | "review" | "plan">("report");

  const result = useMemo(
    () => computeResult(questions, answers, config),
    [questions, answers, config]
  );
  const ai = useMemo(() => aiPerformanceAnalysis(result), [result]);
  const plan = useMemo(() => generateStudyPlan(result), [result]);
  const passed = result.percentage >= 50;

  const filtered = questions.filter((q) => {
    const a = answers.find((x) => x.questionId === q.id);
    const status = !q.correctAnswer
      ? "unscored"
      : !a?.selected
      ? "skipped"
      : a.selected === q.correctAnswer
      ? "correct"
      : "wrong";
    return filter === "all" || status === filter;
  });

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      {/* Hero */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <div className={`p-8 text-center ${passed ? "bg-gradient-to-br from-emerald-500 to-teal-600" : "bg-gradient-to-br from-rose-500 to-orange-500"}`}>
          <p className="text-sm font-medium uppercase tracking-wide text-white/80">{config.title} · Result</p>
          <div className="mt-3 text-6xl font-bold text-white">{result.percentage}%</div>
          <p className="mt-2 text-lg font-medium text-white/90">{ai.verdict}</p>
          <p className="mt-1 text-sm text-white/80">
            Score: {result.score} / {result.maxScore} · Accuracy {result.accuracy}%
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-slate-100 sm:grid-cols-4">
          {[
            { label: "Correct", value: result.correct, color: "text-emerald-600" },
            { label: "Incorrect", value: result.incorrect, color: "text-red-500" },
            { label: "Skipped", value: result.skipped, color: "text-slate-500" },
            { label: "Avg / Q", value: fmtT(result.avgTime), color: "text-indigo-600" },
          ].map((s) => (
            <div key={s.label} className="px-4 py-5 text-center">
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs uppercase tracking-wide text-slate-400">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* View tabs */}
      <div className="mt-6 flex gap-1 rounded-xl bg-slate-100 p-1">
        {([
          { id: "report", label: "📊 Report" },
          { id: "review", label: "📝 Review" },
          { id: "plan", label: "🗓️ Study Plan" },
        ] as const).map((v) => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition ${view === v.id ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"}`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* REPORT */}
      {view === "report" && (
        <div className="mt-6 space-y-6">
          <Section title="Subject-wise Analysis">
            <div className="space-y-3">
              {result.subjects.map((s) => (
                <div key={s.subject}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{s.subject}</span>
                    <span className="text-slate-500">{s.correct}/{s.total} · {s.percentage}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${s.percentage >= 70 ? "bg-emerald-500" : s.percentage >= 50 ? "bg-amber-400" : "bg-rose-500"}`}
                      style={{ width: `${s.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="🤖 AI Performance Analysis">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-emerald-50 p-4">
                <h4 className="mb-2 text-sm font-bold text-emerald-700">Strengths</h4>
                {ai.strengths.length ? (
                  <ul className="space-y-1 text-sm text-emerald-800">
                    {ai.strengths.map((s) => <li key={s}>✓ {s}</li>)}
                  </ul>
                ) : <p className="text-sm text-emerald-700/70">Keep practicing to build strengths.</p>}
              </div>
              <div className="rounded-xl bg-rose-50 p-4">
                <h4 className="mb-2 text-sm font-bold text-rose-700">Weak Areas</h4>
                {ai.weaknesses.length ? (
                  <ul className="space-y-1 text-sm text-rose-800">
                    {ai.weaknesses.map((s) => <li key={s}>✗ {s}</li>)}
                  </ul>
                ) : <p className="text-sm text-rose-700/70">No major weak areas — great!</p>}
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-indigo-50 p-4">
              <h4 className="mb-2 text-sm font-bold text-indigo-700">Recommendations</h4>
              <ul className="space-y-1 text-sm text-indigo-800">
                {ai.recommendations.map((r, i) => <li key={i}>→ {r}</li>)}
              </ul>
            </div>
          </Section>

          <Section title="⏱ Slowest Questions">
            <div className="flex flex-wrap gap-2">
              {result.slowest.map((s) => (
                <span key={s.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-600">
                  Q{s.id} — {fmtT(s.time)}
                </span>
              ))}
            </div>
          </Section>
        </div>
      )}

      {/* REVIEW */}
      {view === "review" && (
        <div className="mt-6">
          <div className="mb-4 flex flex-wrap justify-end gap-1.5">
            {(["all", "correct", "wrong", "skipped"] as const).map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${filter === f ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
                {f}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {filtered.map((q) => {
              const a = answers.find((x) => x.questionId === q.id);
              const userSel = a?.selected ?? null;
              return (
                <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="mb-2 flex items-center justify-between">
                    {q.instruction ? <span className="text-xs font-semibold italic text-indigo-600">{q.instruction}</span> : <span />}
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">⏱ {fmtT(a?.timeSpent ?? 0)}</span>
                  </div>
                  <p lang="bn" className="mb-3 font-medium text-slate-800">
                    <span className="mr-2 text-slate-400">{q.id}.</span>{q.question}
                  </p>
                  <div className="space-y-2">
                    {q.options.map((o) => {
                      const isC = q.correctAnswer === o.label;
                      const isU = userSel === o.label;
                      let cls = "border-slate-200 bg-white text-slate-600";
                      if (isC) cls = "border-emerald-400 bg-emerald-50 text-emerald-800";
                      else if (isU) cls = "border-red-400 bg-red-50 text-red-700";
                      return (
                        <div key={o.label} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${cls}`}>
                          <span className="font-bold">{o.label}.</span>
                          <span lang="bn">{o.text}</span>
                          {isC && <span className="ml-auto text-xs font-semibold">✓ correct</span>}
                          {isU && !isC && <span className="ml-auto text-xs font-semibold">your answer</span>}
                        </div>
                      );
                    })}
                  </div>
                  {q.explanation && (
                    <p className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-800">
                      <span className="font-semibold">Explanation: </span>{q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PLAN */}
      {view === "plan" && (
        <div className="mt-6">
          <Section title="🗓️ 7-Day AI Study Plan">
            <div className="space-y-2">
              {plan.map((d) => (
                <div key={d.day} className="flex gap-3 rounded-xl border border-slate-200 p-3">
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
                    {d.day}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800">Focus: {d.focus}</p>
                    <ul className="mt-1 space-y-0.5 text-sm text-slate-500">
                      {d.tasks.map((t, i) => <li key={i}>• {t}</li>)}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <button onClick={onRetake} className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700">
          Retake exam
        </button>
        <button onClick={onDashboard} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-600 hover:bg-slate-50">
          Back to dashboard
        </button>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="mb-4 text-lg font-bold text-slate-900">{title}</h3>
      {children}
    </div>
  );
}
