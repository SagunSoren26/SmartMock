import type { MCQQuestion } from "../types";

/**
 * Gemini-based AI evaluation + vision OCR.
 *
 * If the user provides a Gemini API key, we send questions to Gemini to get
 * the best answer + explanation. For image-based answer keys, we send the
 * image as base64 to Gemini vision and ask it to return a JSON key of
 * question-number -> answer-letter.
 */

export interface GeminiResult {
  label: string; // A, B, C, D...
  explanation: string;
  raw?: string;
}

const API_ENDPOINT =
  (model: string) =>
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

/** Build a compact JSON-ish summary of the questions so Gemini can read them. */
function buildPrompt(questions: MCQQuestion[]): string {
  const header =
    "You are an expert exam evaluator. The user has a set of multiple-choice questions. For every question below, output ONLY a JSON array of objects. Each object MUST have two string fields: `label` (one of A, B, C, D, E, F... — exactly the label of the best option) and `explanation` (one short paragraph in English). Do NOT add any surrounding text, markdown, or code fences — only valid JSON. Keep explanations concise.\n\nQuestions:\n";

  const body = questions
    .map((q, i) => {
      const opts = q.options
        .map((o) => `${o.label}) ${o.text}`)
        .join("  |  ");
      return `[Q${i + 1}] ${q.instruction ? `[instr: ${q.instruction}] ` : ""}${q.question}  —  ${opts}`;
    })
    .join("\n\n");

  return header + body;
}

async function callGeminiRaw(
  apiKey: string,
  prompt: string,
  model = "gemini-2.0-flash"
): Promise<string> {
  const url = API_ENDPOINT(model) + `?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        topP: 0.9,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Gemini ${res.status}: ${text || res.statusText}`);
  }
  const data = await res.json();
  // Response shape: {candidates:[{content:{parts:[{text}]}}]}
  const firstText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof firstText !== "string") throw new Error("Empty Gemini response.");
  return firstText;
}

/** Extract a JSON array from a string that may have surrounding text or backticks. */
function extractJsonArray(text: string): any[] {
  // Try direct parse
  const tryParse = (s: string) => {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return v;
    } catch {}
    return null;
  };

  let parsed = tryParse(text);
  if (parsed) return parsed;

  // Strip ```json / ``` fences
  const fences = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fences?.[1]) parsed = tryParse(fences[1]);
  if (parsed) return parsed;

  // Find first [ and last ]
  const open = text.indexOf("[");
  const close = text.lastIndexOf("]");
  if (open !== -1 && close > open) {
    parsed = tryParse(text.slice(open, close + 1));
    if (parsed) return parsed;
  }

  // Fallback: look for label/answer patterns line by line
  const fallback: any[] = [];
  const re = /(?:answer|label)["\s:]+([A-H])/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    fallback.push({ label: match[1].toUpperCase(), explanation: "" });
  }
  if (fallback.length) return fallback;

  throw new Error("Could not parse Gemini response as JSON.");
}

/**
 * Run AI evaluation on a list of questions. Returns a parallel array of
 * {label, explanation} — index-matched to `questions`. Any items that fail to
 * receive a verdict get `null` instead.
 */
export async function geminiEvaluate(
  apiKey: string,
  questions: MCQQuestion[],
  opts?: {
    model?: string;
    /** Called with (done, total) for progress UX. */
    onProgress?: (progress: number, total: number) => void;
    /** Process in batches of this many questions per call. */
    batchSize?: number;
  }
): Promise<(GeminiResult | null)[]> {
  if (!apiKey) throw new Error("A Gemini API key is required.");
  const total = questions.length;
  if (total === 0) return [];

  const batchSize = opts?.batchSize ?? 20;
  const out: (GeminiResult | null)[] = new Array(total).fill(null);

  for (let start = 0; start < total; start += batchSize) {
    const end = Math.min(total, start + batchSize);
    const slice = questions.slice(start, end);
    const prompt = buildPrompt(slice);
    let raw: string;
    try {
      raw = await callGeminiRaw(apiKey, prompt, opts?.model ?? "gemini-2.0-flash");
    } catch (e: any) {
      throw new Error(`Gemini batch [${start + 1}-${end}] failed: ${e.message}`);
    }
    let parsed: any[] = [];
    try {
      parsed = extractJsonArray(raw);
    } catch (e: any) {
      console.warn("Gemini JSON parse failed, batch skipped:", e.message, raw);
      continue;
    }
    for (let i = 0; i < slice.length; i++) {
      const item = parsed[i];
      if (!item) continue;
      const label = String(item.label ?? "").trim().toUpperCase();
      if (/^[A-H]$/.test(label)) {
        out[start + i] = {
          label,
          explanation: String(item.explanation ?? "").trim(),
          raw,
        };
      }
    }
    opts?.onProgress?.(Math.min(total, end), total);
  }
  return out;
}

/**
 * Gemini Vision OCR for an uploaded answer-key image. Returns a map of
 * question number -> answer letter (A, B, C, D...). Falls back to empty map
 * if the image can't be parsed.
 */
export async function geminiOcrAnswerKey(
  apiKey: string,
  image: { mimeType: string; data: string /* base64 (no prefix) */ },
  model = "gemini-2.0-flash"
): Promise<Record<number, string>> {
  if (!apiKey) throw new Error("A Gemini API key is required.");
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt =
    "This is an answer key for an MCQ exam. Read every entry. Return ONLY a JSON object whose keys are question numbers (integers) and whose values are the uppercase letter of the answer (A, B, C, D, E, F, G or H). Example: {\"1\": \"C\", \"2\": \"A\"}. Ignore any lines you cannot parse as a question->answer pair. Output only valid JSON — no fences, no prose.";

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: image.mimeType, data: image.data } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Gemini OCR ${res.status}: ${text || res.statusText}`);
  }
  const data = await res.json();
  const raw: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!raw) return {};

  // Try to parse JSON; if that fails, look for "num -> letter" pairs.
  try {
    const obj = JSON.parse(raw);
    const out: Record<number, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      const num = parseInt(String(k).trim(), 10);
      const letter = String(v ?? "").trim().toUpperCase();
      if (!Number.isNaN(num) && /^[A-H]$/.test(letter)) out[num] = letter;
    }
    return out;
  } catch {
    const out: Record<number, string> = {};
    const re = /(\d{1,3})\s*[.)\]:-]?\s*\(?([A-Ha-h])\)?/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(raw)) !== null) {
      const num = parseInt(match[1], 10);
      const letter = match[2].toUpperCase();
      out[num] = letter;
    }
    return out;
  }
}

/**
 * Lightweight on-device fallback evaluator (used when no API key is given).
 * Uses simple lexical overlap heuristics — results are transparent guesses,
 * never presented as the "correct" answer unless the user explicitly accepts.
 */
export function fallbackEvaluate(questions: MCQQuestion[]): (GeminiResult | null)[] {
  const STOP = new Set([
    "the", "a", "an", "is", "are", "was", "were", "to", "of", "in", "on",
    "and", "or", "for", "with", "by", "at", "as", "be", "this", "that",
    "it", "from", "which", "who", "what", "into", "given", "following",
  ]);
  const tokens = (s: string) =>
    (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(
      (t) => t.length > 2 && !STOP.has(t)
    );

  return questions.map((q) => {
    if (q.correctAnswer) return null;
    const qTokens = new Set(tokens((q.instruction || "") + " " + q.question));
    let best = { label: "A", score: -1 };
    for (const o of q.options) {
      const ot = tokens(o.text);
      let score = 0;
      for (const t of ot) if (qTokens.has(t)) score++;
      score += Math.min(ot.length, 6) * 0.15;
      if (/all of the above/i.test(o.text)) score += 1.2;
      if (/both/i.test(o.text)) score += 0.6;
      if (/\b(never|always|none|no one)\b/i.test(o.text)) score -= 0.3;
      if (score > best.score) best = { label: o.label, score };
    }
    return {
      label: best.label,
      explanation:
        "(Local heuristic) this option was selected as the strongest match to the question. Verify before accepting.",
    };
  });
}
