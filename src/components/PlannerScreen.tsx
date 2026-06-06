import { useMemo } from "react";
import type { AttemptResult, AppUser } from "../types";

interface Props {
  user: AppUser;
  attempts: AttemptResult[];
  onBack: () => void;
}

export default function PlannerScreen({ user, attempts, onBack }: Props) {
  const weak = useMemo(() => {
    const mine = attempts.filter((a) => a.userId === user.id);
    const subj: Record<string, { c: number; t: number }> = {};
    for (const a of mine)
      for (const [s, v] of Object.entries(a.subjectBreakdown)) {
        if (!subj[s]) subj[s] = { c: 0, t: 0 };
        subj[s].c += v.correct;
        subj[s].t += v.total;
      }
    const arr = Object.entries(subj)
      .map(([s, v]) => ({ subject: s, pct: v.t ? Math.round((v.c / v.t) * 100) : 0 }))
      .sort((a, b) => a.pct - b.pct);
    return arr;
  }, [attempts, user.id]);

  const targets = weak.length
    ? weak.slice(0, 4).map((w) => w.subject)
    : ["General Awareness", "Reasoning", "Quantitative Aptitude", "English"];

  const weekly = Array.from({ length: 7 }, (_, i) => {
    const subject = targets[i % targets.length];
    return {
      day: `Day ${i + 1}`,
      subject,
      tasks: [
        `Concept revision: ${subject} (45 min)`,
        `Solve 25 ${subject} MCQs`,
        i % 2 === 0 ? "Timed mini-mock (15 min)" : "Error log review",
      ],
    };
  });

  const monthly = [
    { week: "Week 1", goal: `Build fundamentals in ${targets[0]}` },
    { week: "Week 2", goal: `Strengthen ${targets[1] ?? targets[0]} + speed drills` },
    { week: "Week 3", goal: "Full-length mocks + analysis" },
    { week: "Week 4", goal: "Revision, weak-area focus & final mocks" },
  ];

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <button onClick={onBack} className="mb-4 text-sm font-medium text-slate-500 hover:text-indigo-600">← Back to dashboard</button>
      <h1 className="mb-2 text-2xl font-bold text-slate-900">🗓️ AI Study Planner</h1>
      <p className="mb-6 text-slate-500">
        Personalized plan generated from your performance{weak.length ? "" : " (take tests for tailored plans)"}.
      </p>

      {weak.length > 0 && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="mb-2 text-sm font-bold text-amber-800">Priority weak areas</h3>
          <div className="flex flex-wrap gap-2">
            {weak.slice(0, 4).map((w) => (
              <span key={w.subject} className="rounded-full bg-white px-3 py-1 text-sm font-medium text-amber-700">
                {w.subject} · {w.pct}%
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-slate-900">7-Day Weekly Plan</h3>
        <div className="space-y-2">
          {weekly.map((d) => (
            <div key={d.day} className="flex gap-3 rounded-xl border border-slate-100 p-3">
              <div className="flex h-9 w-16 flex-none items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                {d.day}
              </div>
              <div>
                <p className="font-semibold text-slate-800">{d.subject}</p>
                <ul className="mt-0.5 space-y-0.5 text-sm text-slate-500">
                  {d.tasks.map((t, i) => <li key={i}>• {t}</li>)}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-slate-900">Monthly Roadmap</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {monthly.map((m) => (
            <div key={m.week} className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-bold text-indigo-600">{m.week}</p>
              <p className="text-sm text-slate-600">{m.goal}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
