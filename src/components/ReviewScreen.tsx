import { useRef, useState } from "react";
import type {
  MCQQuestion,
  ExamConfig,
  Difficulty,
} from "../types";
import { fallbackEvaluate, geminiEvaluate, geminiOcrAnswerKey } from "../utils/gemini";
import { generateExplanations } from "../utils/aiExplain";
import {
  parseUploadedAnswerKey,
  applyAnswerKey,
  fileToDataUrl,
} from "../utils/answerKey";

export interface KeyAsset {
  name: string;
  type: string;
  dataUrl: string;
}

export interface TestMeta {
  examName: string;
  subject: string;
  difficulty: Difficulty;
}

interface Props {
  questions: MCQQuestion[];
  onUpdateQuestions: (q: MCQQuestion[]) => void;
  onStart: (config: ExamConfig, meta: TestMeta, keyAsset?: KeyAsset) => void;
  onBack: () => void;
  parseDiagnostics?: {
    totalQuestionStarts: number;
    detected: number;
    missed: { line: number; text: string; reason: string }[];
    rawText: string;
  } | null;
}

export default function ReviewScreen({
  questions,
  onUpdateQuestions,
  onStart,
  onBack,
  parseDiagnostics,
}: Props) {
  const [config, setConfig] = useState<ExamConfig>({
    title: "My AI Practice Test",
    durationMinutes: Math.max(5, Math.ceil(questions.length * 1.2)),
    shuffleQuestions: false,
    shuffleOptions: false,
    evaluationMode: "auto",
    negativeMarking: 0.25,
    marksPerQuestion: 1,
  });
  const [meta, setMeta] = useState<TestMeta>({
    examName: "Custom",
    subject: "General",
    difficulty: "Medium",
  });
  const [expanded, setExpanded] = useState<number | null>(null);
  const [keyStatus, setKeyStatus] = useState<string | null>(null);
  const [keyAsset, setKeyAsset] = useState<KeyAsset | undefined>(undefined);
  const [keyImage, setKeyImage] = useState<string | null>(null);
  const [keyImageAsset, setKeyImageAsset] = useState<
    { name: string; mimeType: string; base64: string; dataUrl: string } | undefined
  >(undefined);
  const [geminiKey, setGeminiKey] = useState<string>("");
  const [geminiModel, setGeminiModel] = useState<string>("gemini-2.0-flash");
  const [geminiProgress, setGeminiProgress] = useState<string | null>(null);
  const [geminiBusy, setGeminiBusy] = useState(false);
  const keyInputRef = useRef<HTMLInputElement>(null);
  const keyImageRef = useRef<HTMLInputElement>(null);
  const [showMissed, setShowMissed] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [answerText, setAnswerText] = useState<string>("");

  const withAnswer = questions.filter((q) => q.correctAnswer).length;

  const setAnswer = (id: number, label: string) => {
    onUpdateQuestions(
      questions.map((q) =>
        q.id === id
          ? { ...q, correctAnswer: q.correctAnswer === label ? null : label }
          : q
      )
    );
  };

  const removeQuestion = (id: number) =>
    onUpdateQuestions(
      questions.filter((q) => q.id !== id).map((q, i) => ({ ...q, id: i + 1 }))
    );

  async function runGeminiEvaluate() {
    if (!geminiKey) {
      setKeyStatus("Enter a Gemini API key first.");
      return;
    }
    const total = questions.filter((q) => !q.correctAnswer).length;
    if (total === 0) {
      setKeyStatus("All questions already have an answer key.");
      return;
    }
    setGeminiBusy(true);
    setGeminiProgress(`Sending ${total} unanswered questions to ${geminiModel}…`);
    try {
      const results = await geminiEvaluate(geminiKey, questions, {
        model: geminiModel,
        onProgress: (done, tot) => setGeminiProgress(`Evaluated ${done}/${tot}…`),
      });
      const updated = questions.map((q, i) => {
        const r = results[i];
        if (!r) return q;
        return {
          ...q,
          correctAnswer: q.correctAnswer ?? r.label,
          explanation: q.explanation ?? (r.explanation || q.explanation),
        };
      });
      onUpdateQuestions(updated);
      const newKeys =
        updated.filter((q) => q.correctAnswer).length - withAnswer;
      setGeminiProgress(null);
      setKeyStatus(`✨ Gemini filled ${newKeys} answers + explanations. Please review.`);
    } catch (e: any) {
      setGeminiProgress(null);
      setKeyStatus(`Gemini failed: ${e.message || e}`);
    } finally {
      setGeminiBusy(false);
    }
  }

  function runLocalFallback() {
    setGeminiBusy(true);
    setGeminiProgress("Running local heuristic…");
    try {
      const results = fallbackEvaluate(questions);
      const updated = questions.map((q, i) => {
        const r = results[i];
        if (!r || q.correctAnswer) return q;
        return { ...q, correctAnswer: r.label, explanation: q.explanation ?? r.explanation };
      });
      onUpdateQuestions(updated);
      const newKeys = updated.filter((q) => q.correctAnswer).length - withAnswer;
      setGeminiProgress(null);
      setKeyStatus(`🪶 Heuristic filled ${newKeys} best-guess answers. Verify before exam.`);
    } finally {
      setGeminiBusy(false);
    }
  }

  const writeExplanations = () => {
    onUpdateQuestions(generateExplanations(questions));
    setKeyStatus("📝 Generated explanations for all questions.");
  };

  const handleKeyUpload = async (file: File) => {
    setKeyStatus("Reading answer key PDF…");
    try {
      const dataUrl = await fileToDataUrl(file);
      setKeyAsset({ name: file.name, type: file.type, dataUrl });
      const res = await parseUploadedAnswerKey(file);
      if (res.matched > 0) {
        onUpdateQuestions(applyAnswerKey(questions, res.map));
        setKeyStatus(`📄 Matched ${res.matched} answers from the uploaded PDF.`);
      } else {
        setKeyStatus("Couldn't detect answers in that PDF. Try an image key with Gemini OCR instead.");
      }
      } catch {
      setKeyStatus("Failed to read that file.");
    }
  };

  const handleImageKey = async (file: File) => {
    if (!geminiKey) {
      setKeyStatus("Enter a Gemini API key first to use image OCR evaluation.");
      return;
    }
    setKeyStatus("Reading image…");
    try {
      const dataUrl = await fileToDataUrl(file);
      const mimeType =
        file.type === "image/jpeg"
          ? "image/jpeg"
          : file.type === "image/png"
          ? "image/png"
          : file.type === "image/webp"
          ? "image/webp"
          : "image/jpeg";
      // strip the "data:image/xxx;base64," prefix for Gemini's inline_data field
      const commaIdx = dataUrl.indexOf(",");
      const base64 = commaIdx === -1 ? dataUrl : dataUrl.slice(commaIdx + 1);
      setKeyImage(dataUrl);
      setKeyImageAsset({ name: file.name, mimeType, base64, dataUrl });
      setKeyStatus("Image loaded. Tap 'Run Gemini OCR' to extract the answer key.");
    } catch {
      setKeyStatus("Failed to read that image.");
    }
  };

  async function runGeminiOcrImageKey() {
    if (!keyImageAsset || !geminiKey) {
      setKeyStatus("Upload an image + enter a Gemini API key first.");
      return;
    }
    setGeminiBusy(true);
    setGeminiProgress("Sending image to Gemini for OCR…");
    try {
      const map = await geminiOcrAnswerKey(
        geminiKey,
        { mimeType: keyImageAsset.mimeType, data: keyImageAsset.base64 },
        geminiModel
      );
      const matched = Object.keys(map).length;
      if (matched === 0) {
        setGeminiProgress(null);
        setKeyStatus("Gemini didn't return any {question: letter} entries. Try a clearer image.");
        return;
      }
      const labels = ["A", "B", "C", "D", "E", "F", "G", "H"];
      const updated = questions.map((q) => {
        const letter = map[q.id];
        if (!letter) return q;
        const normalized = labels.includes(letter) ? letter : letter.toUpperCase();
        if (!q.options.some((o) => o.label === normalized)) return q;
        return { ...q, correctAnswer: q.correctAnswer ?? normalized };
      });
      onUpdateQuestions(updated);
      const newKeys = updated.filter((q) => q.correctAnswer).length - withAnswer;
      setGeminiProgress(null);
      setKeyStatus(`🔍 Gemini OCR: detected ${matched} entries, filled ${newKeys} new answer keys. Verify below.`);
    } catch (e: any) {
      setGeminiProgress(null);
      setKeyStatus(`Gemini OCR failed: ${e.message || e}`);
    } finally {
      setGeminiBusy(false);
    }
  }

  /**
   * Parse a pasted answer key (plain text) and apply it to questions.
   * Accepts formats like "1. C / 2. A / ...", "C, A, D, B, ...", and "CABDBCAB...".
   */
  function applyTextAnswerKey() {
    const text = answerText.trim();
    if (!text) {
      setKeyStatus("Paste an answer key first (e.g. '1. C, 2. A, 3. D…' or just 'C,A,D,…').");
      return;
    }
    const map: Record<number, string> = {};

    // explicit "num. letter" / "num) letter" / "num: letter"
    const lineRegex = /(\d{1,4})\s*[.)|:]\s*\(?([A-Ha-hক-ঙচ])\)?/gi;
    let m: RegExpExecArray | null;
    while ((m = lineRegex.exec(text)) !== null) {
      const num = parseInt(m[1], 10);
      const letter = m[2].toUpperCase();
      if (!Number.isNaN(num) && /^[A-H]$/.test(letter)) map[num] = letter;
    }

    // comma-separated letters like "C, A, D, B, ..."
    if (Object.keys(map).length === 0) {
      const lettersOnly = text
        .toUpperCase()
        .split(/[,\s\n;|\t]+/)
        .map((s: string) => s.trim())
        .filter((s: string) => /^[A-H]$/.test(s));
      if (lettersOnly.length >= 2) {
        lettersOnly.forEach((letter: string, idx: number) => {
          map[idx + 1] = letter;
        });
      }
    }

    // compact "CABDBCAB..." -> one char per question
    if (Object.keys(map).length === 0) {
      const compact = text.toUpperCase().replace(/[^A-H]/g, "");
      if (compact.length >= 2) {
        for (let i = 0; i < compact.length; i++) map[i + 1] = compact[i];
      }
    }

    const entries = Object.keys(map).length;
    if (entries === 0) {
      setKeyStatus(
        "Could not detect any {question: letter} entries. Try '1. C, 2. A, ...' or 'C,A,D,...' format."
      );
      return;
    }

    const labels = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const updated = questions.map((q) => {
      const letter = map[q.id];
      if (!letter) return q;
      const normalized = labels.includes(letter) ? letter : letter.toUpperCase();
      if (!q.options.some((o) => o.label === normalized)) return q;
      return { ...q, correctAnswer: q.correctAnswer ?? normalized };
    });
    onUpdateQuestions(updated);
    const newKeys =
      updated.filter((q) => q.correctAnswer).length - withAnswer;
    setKeyStatus(`📝 Text key parsed: ${entries} entries, filled ${newKeys} new answer keys. Verify below.`);
  }

  const start = () =>
    onStart({ ...config, title: config.title }, meta, keyAsset);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <button
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-indigo-600"
      >
        ← Back
      </button>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Questions */}
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-slate-900">Review questions</h2>
            <div className="flex gap-2 text-sm">
              <span className="rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-700">
                {questions.length} questions
              </span>
              <span className="rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700">
                {withAnswer} with key
              </span>
            </div>
          </div>

          {/* Parser diagnostics */}
          {parseDiagnostics && (
            <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <h3 className="font-bold text-slate-800">Parser diagnostics</h3>
                <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                  Detected {questions.length} questions
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-600">
                  Found {parseDiagnostics.totalQuestionStarts} potential question starts
                </span>
                {parseDiagnostics.missed.length > 0 && (
                  <span className="rounded-full bg-amber-50 px-3 py-0.5 text-xs font-semibold text-amber-700">
                    {parseDiagnostics.missed.length} missed
                  </span>
                )}
                <div className="ml-auto flex gap-2">
                  <button
                    onClick={() => setShowMissed((s) => !s)}
                    className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                  >
                    {showMissed ? "Hide missed" : `Show missed (${parseDiagnostics.missed.length})`}
                  </button>
                  <button
                    onClick={() => setShowRaw((s) => !s)}
                    className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                  >
                    {showRaw ? "Hide raw text" : "Show raw PDF text"}
                  </button>
                </div>
              </div>
              {parseDiagnostics.totalQuestionStarts > questions.length && (
                <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                  ⚠ The parser found {parseDiagnostics.totalQuestionStarts} potential question-start lines
                  but only converted {questions.length} to questions. This usually happens when
                  question numbers wrap to the next line, a question has fewer than 2 options, or
                  the PDF has unusual formatting. Use "Show missed" below to inspect the missing
                  lines and manually add the questions.
                </p>
              )}
              {showMissed && (
                <div className="mt-2 max-h-80 overflow-y-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  {parseDiagnostics.missed.length === 0 ? (
                    <p className="text-slate-400">Nothing missed.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {parseDiagnostics.missed.slice(0, 30).map((m, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="flex-none text-slate-400">line {m.line}:</span>
                          <span className="text-slate-700">{m.text}</span>
                          <span className="flex-none text-[10px] text-slate-400">[{m.reason}]</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {showRaw && (
                <pre className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-3 text-xs leading-relaxed text-slate-200">
                  {parseDiagnostics.rawText || "empty"}
                </pre>
              )}
            </div>
          )}

          <div className="space-y-3">
            {questions.map((q) => (
              <div key={q.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-start gap-3 p-4">
                  <span className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-600">
                    {q.id}
                  </span>
                  <div className="min-w-0 flex-1">
                    {q.instruction && (
                      <p className="mb-1 text-sm font-semibold italic text-indigo-600">
                        {q.instruction}
                      </p>
                    )}
                    <p lang="bn" className="font-medium text-slate-800">{q.question}</p>
                    <button
                      onClick={() => setExpanded(expanded === q.id ? null : q.id)}
                      className="mt-1 text-xs font-medium text-indigo-600 hover:underline"
                    >
                      {expanded === q.id ? "Hide options" : `Show ${q.options.length} options`}
                    </button>
                    {expanded === q.id && (
                      <div className="mt-3 space-y-1.5">
                        {q.options.map((o) => (
                          <button
                            key={o.label}
                            onClick={() => setAnswer(q.id, o.label)}
                            className={`flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${
                              q.correctAnswer === o.label
                                ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                                : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
                            }`}
                          >
                            <span className="font-bold">{o.label}.</span>
                            <span lang="bn">{o.text}</span>
                            {q.correctAnswer === o.label && (
                              <span className="ml-auto text-xs font-semibold">✓</span>
                            )}
                          </button>
                        ))}
                        {q.explanation && (
                          <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
                            <b>Explanation:</b> {q.explanation}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-none flex-col items-end gap-1">
                    {q.correctAnswer ? (
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        {q.correctAnswer}
                      </span>
                    ) : (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-400">
                        no key
                      </span>
                    )}
                    <button onClick={() => removeQuestion(q.id)} className="text-xs text-slate-400 hover:text-red-500">
                      remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Side panel */}
        <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          {/* AI / Gemini tools */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-lg font-bold text-slate-900">AI evaluation (Gemini)</h3>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  Gemini API key
                  <span className="ml-1 text-slate-400">(stays in your browser)</span>
                </label>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">Model</label>
                <select value={geminiModel} onChange={(e) => setGeminiModel(e.target.value)} className={inputCls}>
                  <option value="gemini-2.0-flash">gemini-2.0-flash (default · works with API key)</option>
                  <option value="gemini-1.5-flash">gemini-1.5-flash (works with API key)</option>
                  <option value="gemini-1.5-pro">gemini-1.5-pro (works with API key)</option>
                  <option value="gemini-2.5-flash">gemini-2.5-flash (newest · requires Vertex AI auth)</option>
                  <option value="gemini-2.5-flash-lite-preview-02-05">gemini-2.5-flash-lite (preview · requires Vertex AI auth)</option>
                  <option value="gemini-2.5-pro-preview-03-25">gemini-2.5-pro-preview (requires Vertex AI auth)</option>
                </select>
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-700">
                  🔑 <b>gemini-2.5-*</b> models require Google Cloud Vertex AI authentication (access token + project/region).
                  Paste a free <b>aistudio.google.com</b> key and use the <b>gemini-2.0-flash</b> or <b>gemini-1.5-*</b> models for API-key auth.
                </p>
              </div>
            </div>

            {geminiProgress && (
              <p className="mt-3 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700">
                {geminiProgress}
              </p>
            )}
            {keyStatus && (
              <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{keyStatus}</p>
            )}

            <div className="mt-4 space-y-2">
              <button
                disabled={geminiBusy || !geminiKey}
                onClick={runGeminiEvaluate}
                className="w-full rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                ✨ Predict answers + explanations with Gemini
              </button>
              <button
                disabled={geminiBusy}
                onClick={runLocalFallback}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
              >
                🪶 Quick offline heuristic (no key needed)
              </button>
              <button
                onClick={writeExplanations}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
              >
                📝 Generate explanations only
              </button>
            </div>
          </div>

          {/* Answer-key upload */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-lg font-bold text-slate-900">Uploaded answer key</h3>

            <input
              ref={keyInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleKeyUpload(f);
              }}
            />
            <button
              onClick={() => keyInputRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/50 px-4 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
            >
              ⬆ Upload answer key (PDF)
            </button>

            {/* Paste answer key as text */}
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Paste answer key as text
              </label>
              <textarea
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder={'1. C\n2. A\n3. D\n4. B\n...\n\nor:\n\nC, A, D, B, ...\n\nor just:\nCABDBCAB...'}
                rows={6}
                className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
              <button
                onClick={applyTextAnswerKey}
                className="mt-2 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                ✅ Apply text answer key
              </button>
            </div>

            <p className="mt-3 text-center text-xs text-slate-400">— or read an image key with Gemini OCR —</p>

            <input
              ref={keyImageRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImageKey(f);
              }}
            />
            <button
              disabled={!geminiKey}
              onClick={() => keyImageRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-cyan-300 bg-cyan-50/50 px-4 py-3 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              🖼 Upload answer image + OCR with Gemini
            </button>
            {!geminiKey && (
              <p className="mt-2 text-center text-[11px] text-slate-400">
                (Requires a Gemini API key above)
              </p>
            )}

            {keyImage && (
              <div className="mt-4">
                <img
                  src={keyImage}
                  alt="answer key preview"
                  className="max-h-52 w-full rounded-lg border border-slate-200 object-contain"
                />
                {keyImageAsset && (
                  <button
                    disabled={geminiBusy || !geminiKey}
                    onClick={runGeminiOcrImageKey}
                    className="mt-3 w-full rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    🔍 Run Gemini OCR on this image
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Meta + settings */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-lg font-bold text-slate-900">Test details</h3>

            <Field label="Test title">
              <input value={config.title} onChange={(e) => setConfig({ ...config, title: e.target.value })} className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Exam">
                <input value={meta.examName} onChange={(e) => setMeta({ ...meta, examName: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Subject">
                <input value={meta.subject} onChange={(e) => setMeta({ ...meta, subject: e.target.value })} className={inputCls} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Difficulty">
                <select
                  value={meta.difficulty}
                  onChange={(e) => setMeta({ ...meta, difficulty: e.target.value as Difficulty })}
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
                  value={config.durationMinutes}
                  onChange={(e) => setConfig({ ...config, durationMinutes: Math.max(1, +e.target.value) })}
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Marks / Q">
                <input
                  type="number"
                  min={1}
                  value={config.marksPerQuestion}
                  onChange={(e) => setConfig({ ...config, marksPerQuestion: Math.max(1, +e.target.value) })}
                  className={inputCls}
                />
              </Field>
              <Field label="Negative mark">
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  value={config.negativeMarking}
                  onChange={(e) => setConfig({ ...config, negativeMarking: Math.max(0, +e.target.value) })}
                  className={inputCls}
                />
              </Field>
            </div>

            <label className="mb-2 mt-1 flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={config.shuffleQuestions} onChange={(e) => setConfig({ ...config, shuffleQuestions: e.target.checked })} className="h-4 w-4 rounded accent-indigo-600" />
              Shuffle questions
            </label>
            <label className="mb-4 flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={config.shuffleOptions} onChange={(e) => setConfig({ ...config, shuffleOptions: e.target.checked })} className="h-4 w-4 rounded accent-indigo-600" />
              Shuffle options
            </label>

            <button
              onClick={start}
              disabled={questions.length === 0}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-200 transition hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save & start exam →
            </button>
          </div>
        </div>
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
