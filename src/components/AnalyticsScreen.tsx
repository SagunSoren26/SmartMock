import { useMemo } from "react";
import type { AttemptResult, AppUser } from "../types";

interface Props {
  user: AppUser;
  attempts: AttemptResult[];
  onBack: () => void;
}

export default function AnalyticsScreen({ user, attempts, onBack }: Props) {
  const mine = useMemo(
    () => attempts.filter((a) => a.userId === user.id).slice(0, 30),
    [attempts, user.id]
  );

  const overall = useMemo(() => {
    if (!mine.length) return null;
    const avg = Math.round(mine.reduce((s, a) => s + a.percentage, 0) / mine.length);
    const acc = Math.round(mine.reduce((s, a) => s + a.accuracy, 0) / mine.length);
    const best = Math.max(...mine.map((a) => a.percentage));
    const subj: Record<string, { c: number; t: number }> = {};
    for (const a of mine)
      for (const [s, v] of Object.entries(a.subjectBreakdown)) {
        if (!subj[s]) subj[s] = { c: 0, t: 0 };
        subj[s].c += v.correct;
        subj[s].t += v.total;
      }
    const subjects = Object.entries(subj)
      .map(([s, v]) => ({ subject: s, pct: v.t ? Math.round((v.c / v.t) * 100) : 0 }))
      .sort((a, b) => b.pct - a.pct);
    return { avg, acc, best, subjects };
  }, [mine]);

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <button onClick={onBack} className="mb-4 text-sm font-medium text-slate-500 hover:text-indigo-600">← Back to dashboard</button>
      <h1 className="mb-6 text-2xl font-bold text-slate-900">📊 Performance Analytics</h1>

      {!overall ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-10 text-center text-slate-400">
          No attempts yet. Take a test to see your analytics.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Tests Taken", value: mine.length },
              { label: "Avg Score", value: `${overall.avg}%` },
              { label: "Best Score", value: `${overall.best}%` },
              { label: "Avg Accuracy", value: `${overall.acc}%` },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4 text-center">
                <div className="text-2xl font-bold text-indigo-600">{s.value}</div>
                <div className="text-xs text-slate-400">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Trend */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-lg font-bold text-slate-900">Score Trend</h3>
            <div className="flex h-40 items-end gap-2">
              {[...mine].reverse().map((a) => (
                <div key={a.id} className="flex flex-1 flex-col items-center gap-1" title={`${a.testTitle}: ${a.percentage}%`}>
                  <div
                    className={`w-full rounded-t ${a.percentage >= 50 ? "bg-indigo-500" : "bg-rose-400"}`}
                    style={{ height: `${Math.max(4, a.percentage)}%` }}
                  />
                  <span className="text-[9px] text-slate-400">{a.percentage}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Subject mastery */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-lg font-bold text-slate-900">Subject Mastery</h3>
            <div className="space-y-3">
              {overall.subjects.map((s) => (
                <div key={s.subject}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{s.subject}</span>
                    <span className="text-slate-500">{s.pct}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${s.pct >= 70 ? "bg-emerald-500" : s.pct >= 50 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${s.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* History */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-lg font-bold text-slate-900">Recent Attempts</h3>
            <div className="space-y-2">
              {mine.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{a.testTitle}</p>
                    <p className="text-xs text-slate-400">{a.examName} · {new Date(a.date).toLocaleDateString()}</p>
                  </div>
                  <span className={`rounded-lg px-3 py-1 text-sm font-bold ${a.percentage >= 50 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"}`}>
                    {a.percentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
