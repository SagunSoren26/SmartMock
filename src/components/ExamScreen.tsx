import { useEffect, useRef, useState } from "react";
import type { MCQQuestion, ExamConfig, UserAnswer } from "../types";

interface Props {
  questions: MCQQuestion[];
  config: ExamConfig;
  answers: UserAnswer[];
  setAnswers: (a: UserAnswer[]) => void;
  onSubmit: () => void;
}

function fmt(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${p(h)}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}

export default function ExamScreen({
  questions,
  config,
  answers,
  setAnswers,
  onSubmit,
}: Props) {
  const [current, setCurrent] = useState(0);
  const [timeLeft, setTimeLeft] = useState(config.durationMinutes * 60);
  const [qTimer, setQTimer] = useState(0);
  const [confirm, setConfirm] = useState(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const currentRef = useRef(current);
  currentRef.current = current;

  // mark current question visited
  useEffect(() => {
    const id = questions[current].id;
    setAnswers(
      answersRef.current.map((a) =>
        a.questionId === id ? { ...a, visited: true } : a
      )
    );
    setQTimer(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  useEffect(() => {
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          onSubmit();
          return 0;
        }
        return prev - 1;
      });
      setQTimer((s) => s + 1);
      const id = questions[currentRef.current].id;
      setAnswers(
        answersRef.current.map((a) =>
          a.questionId === id ? { ...a, timeSpent: a.timeSpent + 1 } : a
        )
      );
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enterFullscreen = () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  const q = questions[current];
  const ans = answers.find((a) => a.questionId === q.id)!;

  const update = (patch: Partial<UserAnswer>) =>
    setAnswers(answers.map((a) => (a.questionId === q.id ? { ...a, ...patch } : a)));

  const go = (i: number) => setCurrent(Math.max(0, Math.min(questions.length - 1, i)));

  const answeredCount = answers.filter((a) => a.selected).length;
  const flaggedCount = answers.filter((a) => a.flagged).length;
  const notVisited = answers.filter((a) => !a.visited).length;
  const lowTime = timeLeft <= 60;

  const paletteState = (a: UserAnswer) => {
    if (a.selected && a.flagged) return "answered-flagged";
    if (a.flagged) return "flagged";
    if (a.selected) return "answered";
    if (a.visited) return "visited";
    return "not-visited";
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Exam header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div>
            <h1 className="font-bold text-slate-900">{config.title}</h1>
            <p className="text-xs text-slate-500">
              {answeredCount}/{questions.length} answered · {flaggedCount} marked
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={enterFullscreen} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50">
              ⛶ Full screen
            </button>
            <div className="rounded-xl bg-slate-100 px-3 py-2 text-center">
              <div className="font-mono text-sm font-bold text-slate-700">{fmt(qTimer)}</div>
              <div className="text-[10px] uppercase text-slate-400">this Q</div>
            </div>
            <div className={`rounded-xl px-4 py-2 text-center ${lowTime ? "animate-pulse bg-red-50" : "bg-indigo-50"}`}>
              <div className={`font-mono text-lg font-bold ${lowTime ? "text-red-600" : "text-indigo-700"}`}>{fmt(timeLeft)}</div>
              <div className="text-[10px] uppercase text-slate-400">time left</div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[1fr_270px]">
        {/* Question */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <span className="rounded-lg bg-slate-100 px-3 py-1 text-sm font-bold text-slate-600">
              Question {current + 1} / {questions.length}
            </span>
            {q.subject && (
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                {q.subject}
              </span>
            )}
          </div>

          {q.instruction && (
            <p className="mb-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold italic text-indigo-700">
              {q.instruction}
            </p>
          )}
          <p lang="bn" className="mb-6 text-lg font-medium leading-relaxed text-slate-800">
            {q.question}
          </p>

          <div className="space-y-3">
            {q.options.map((o) => {
              const sel = ans.selected === o.label;
              return (
                <button
                  key={o.label}
                  onClick={() => update({ selected: sel ? null : o.label })}
                  className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                    sel ? "border-indigo-500 bg-indigo-50" : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"
                  }`}
                >
                  <span className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-sm font-bold ${sel ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                    {o.label}
                  </span>
                  <span lang="bn" className={sel ? "text-indigo-900" : "text-slate-700"}>{o.text}</span>
                </button>
              );
            })}
          </div>

          {/* Controls */}
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <button onClick={() => update({ flagged: !ans.flagged })} className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${ans.flagged ? "bg-amber-100 text-amber-700" : "bg-amber-50 text-amber-600 hover:bg-amber-100"}`}>
              {ans.flagged ? "🚩 Unmark" : "⚐ Mark for review"}
            </button>
            <button onClick={() => update({ selected: null })} className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-200">
              Clear
            </button>
            <div className="ml-auto flex gap-2">
              <button onClick={() => go(current - 1)} disabled={current === 0} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40">
                ← Previous
              </button>
              {current < questions.length - 1 ? (
                <button onClick={() => go(current + 1)} className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
                  Save & Next →
                </button>
              ) : (
                <button onClick={() => setConfirm(true)} className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700">
                  Submit
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Palette */}
        <div className="lg:sticky lg:top-5 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-700">Question Palette</h3>
            <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-5">
              {questions.map((qq, i) => {
                const a = answers.find((x) => x.questionId === qq.id)!;
                const st = paletteState(a);
                const map: Record<string, string> = {
                  "answered": "bg-emerald-500 text-white",
                  "answered-flagged": "bg-emerald-500 text-white ring-2 ring-amber-400",
                  "flagged": "bg-amber-400 text-white",
                  "visited": "bg-rose-400 text-white",
                  "not-visited": "bg-slate-100 text-slate-500",
                };
                return (
                  <button
                    key={qq.id}
                    onClick={() => go(i)}
                    className={`flex h-9 items-center justify-center rounded-lg text-sm font-semibold transition ${map[st]} ${i === current ? "ring-2 ring-indigo-600 ring-offset-1" : ""}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-1.5 text-xs text-slate-500">
              <Legend c="bg-emerald-500" t={`Answered (${answeredCount})`} />
              <Legend c="bg-amber-400" t={`Marked (${flaggedCount})`} />
              <Legend c="bg-rose-400" t="Not answered" />
              <Legend c="bg-slate-100" t={`Not visited (${notVisited})`} />
            </div>
            <button onClick={() => setConfirm(true)} className="mt-4 w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-emerald-700 hover:to-teal-700">
              Submit Exam
            </button>
          </div>
        </div>
      </div>

      {/* Confirm modal */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center">
            <h3 className="text-lg font-bold text-slate-900">Submit exam?</h3>
            <p className="mt-2 text-sm text-slate-500">
              {answeredCount} answered · {questions.length - answeredCount} unanswered · {flaggedCount} marked
            </p>
            <div className="mt-5 flex gap-2">
              <button onClick={() => setConfirm(false)} className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 font-medium text-slate-600 hover:bg-slate-50">
                Keep going
              </button>
              <button onClick={onSubmit} className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700">
                Submit now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-3 w-3 rounded ${c}`} /> {t}
    </div>
  );
}
