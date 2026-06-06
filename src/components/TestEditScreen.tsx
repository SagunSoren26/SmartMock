import { useState } from "react";
import type { Test, Difficulty, MCQQuestion } from "../types";

interface Props {
  test: Test;
  onSave: (t: Test) => void;
  onBack: () => void;
}

export default function TestEditScreen({ test, onSave, onBack }: Props) {
  const [draft, setDraft] = useState<Test>(structuredClone(test));
  const [openQ, setOpenQ] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);

  const setMeta = (patch: Partial<Test>) => {
    setDraft({ ...draft, ...patch });
    setSaved(false);
  };
  const setCfg = (patch: Partial<Test["config"]>) => {
    setDraft({ ...draft, config: { ...draft.config, ...patch } });
    setSaved(false);
  };

  const updateQuestion = (qid: number, patch: Partial<MCQQuestion>) => {
    setDraft({
      ...draft,
      questions: draft.questions.map((q) =>
        q.id === qid ? { ...q, ...patch } : q
      ),
    });
    setSaved(false);
  };

  const updateOption = (qid: number, label: string, text: string) => {
    setDraft({
      ...draft,
      questions: draft.questions.map((q) =>
        q.id === qid
          ? { ...q, options: q.options.map((o) => (o.label === label ? { ...o, text } : o)) }
          : q
      ),
    });
    setSaved(false);
  };

  const removeQuestion = (qid: number) => {
    setDraft({
      ...draft,
      questions: draft.questions
        .filter((q) => q.id !== qid)
        .map((q, i) => ({ ...q, id: i + 1 })),
    });
    setSaved(false);
  };

  const handleSave = () => {
    onSave(draft);
    setSaved(true);
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <button onClick={onBack} className="mb-4 text-sm font-medium text-slate-500 hover:text-indigo-600">
        ← Back
      </button>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">✏️ Edit Test</h1>
        <button
          onClick={handleSave}
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 font-semibold text-white shadow-lg shadow-indigo-200 hover:from-indigo-700 hover:to-violet-700"
        >
          {saved ? "✓ Saved" : "Save changes"}
        </button>
      </div>

      {/* Metadata */}
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-slate-900">Details</h3>
        <Field label="Title">
          <input value={draft.title} onChange={(e) => setMeta({ title: e.target.value })} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Exam">
            <input value={draft.examName} onChange={(e) => setMeta({ examName: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Subject">
            <input value={draft.subject} onChange={(e) => setMeta({ subject: e.target.value })} className={inputCls} />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Topic / Chapter">
            <input value={draft.topic || ""} onChange={(e) => setMeta({ topic: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Difficulty">
            <select
              value={draft.difficulty}
              onChange={(e) => setMeta({ difficulty: e.target.value as Difficulty })}
              className={inputCls}
            >
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </Field>
          <Field label="Duration (min)">
            <input
              type="number"
              min={1}
              value={draft.config.durationMinutes}
              onChange={(e) => setCfg({ durationMinutes: Math.max(1, +e.target.value) })}
              className={inputCls}
            />
          </Field>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Marks / Q">
            <input type="number" min={1} value={draft.config.marksPerQuestion} onChange={(e) => setCfg({ marksPerQuestion: Math.max(1, +e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Negative mark">
            <input type="number" step="0.25" min={0} value={draft.config.negativeMarking} onChange={(e) => setCfg({ negativeMarking: Math.max(0, +e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Visibility">
            <select value={draft.visibility} onChange={(e) => setMeta({ visibility: e.target.value as Test["visibility"] })} className={inputCls}>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </Field>
        </div>
      </div>

      {/* Questions */}
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900">Questions ({draft.questions.length})</h3>
      </div>
      <div className="space-y-3">
        {draft.questions.map((q) => {
          const open = openQ === q.id;
          return (
            <div key={q.id} className="rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-start gap-3 p-4">
                <span className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-600">
                  {q.id}
                </span>
                <p lang="bn" className="min-w-0 flex-1 font-medium text-slate-800 line-clamp-2">
                  {q.question}
                </p>
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">
                  {q.correctAnswer || "—"}
                </span>
                <button onClick={() => setOpenQ(open ? null : q.id)} className="text-xs font-medium text-indigo-600 hover:underline">
                  {open ? "Close" : "Edit"}
                </button>
                <button onClick={() => removeQuestion(q.id)} className="text-xs text-slate-400 hover:text-red-500">✕</button>
              </div>

              {open && (
                <div className="space-y-3 border-t border-slate-100 p-4">
                  <Field label="Question text">
                    <textarea
                      value={q.question}
                      onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                      rows={2}
                      className={inputCls}
                    />
                  </Field>
                  <div className="space-y-2">
                    {q.options.map((o) => (
                      <div key={o.label} className="flex items-center gap-2">
                        <button
                          onClick={() => updateQuestion(q.id, { correctAnswer: q.correctAnswer === o.label ? null : o.label })}
                          className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-sm font-bold transition ${
                            q.correctAnswer === o.label ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-emerald-100"
                          }`}
                          title="Mark correct"
                        >
                          {o.label}
                        </button>
                        <input value={o.text} onChange={(e) => updateOption(q.id, o.label, e.target.value)} className={inputCls} />
                      </div>
                    ))}
                  </div>
                  <Field label="Subject">
                    <input value={q.subject || ""} onChange={(e) => updateQuestion(q.id, { subject: e.target.value })} className={inputCls} />
                  </Field>
                  <Field label="Explanation">
                    <textarea
                      value={q.explanation || ""}
                      onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })}
                      rows={2}
                      className={inputCls}
                    />
                  </Field>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <label className="mb-1 block text-xs font-medium text-slate-500">{label}</label>
      {children}
    </div>
  );
}
