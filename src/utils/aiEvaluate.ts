import type { MCQQuestion } from "../types";

/**
 * Lightweight on-device "AI" evaluator.
 *
 * When a question has no answer key, this estimates the most likely correct
 * option using a set of linguistic heuristics. It is transparent about
 * confidence so the UI can mark guesses clearly. (Runs fully offline — no
 * external API needed.)
 */

export interface AiVerdict {
  questionId: number;
  predicted: string | null; // option label
  confidence: number; // 0..1
  rationale: string;
}

const STOP = new Set([
  "the", "a", "an", "is", "are", "was", "were", "to", "of", "in", "on",
  "and", "or", "for", "with", "by", "at", "as", "be", "this", "that",
  "it", "from", "which", "who", "what", "into", "given", "following",
]);

function tokens(s: string): string[] {
  return (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(
    (t) => t.length > 2 && !STOP.has(t)
  );
}

export function aiEvaluate(questions: MCQQuestion[]): AiVerdict[] {
  return questions.map((q) => evaluateOne(q));
}

function evaluateOne(q: MCQQuestion): AiVerdict {
  // If a key already exists, trust it with full confidence.
  if (q.correctAnswer) {
    return {
      questionId: q.id,
      predicted: q.correctAnswer,
      confidence: 1,
      rationale: "Answer key found in the document.",
    };
  }

  const qTokens = new Set(tokens((q.instruction || "") + " " + q.question));
  let best = { label: q.options[0]?.label ?? null, score: -1, why: "" };

  for (const opt of q.options) {
    const oTok = tokens(opt.text);
    let overlap = 0;
    for (const t of oTok) if (qTokens.has(t)) overlap++;

    // Heuristics:
    let score = overlap * 2;
    // Longer, more specific options tend to be correct in poorly-set MCQs.
    score += Math.min(oTok.length, 6) * 0.15;
    // "All of the above" / "None of the above" boosts
    if (/all of the above/i.test(opt.text)) score += 1.2;
    if (/both .* and/i.test(opt.text)) score += 0.6;
    // Negative/absolute words slightly less likely
    if (/\b(never|always|none|no one)\b/i.test(opt.text)) score -= 0.3;

    if (score > best.score) {
      best = {
        label: opt.label,
        score,
        why:
          overlap > 0
            ? `Strongest lexical match with the question (${overlap} key term${
                overlap > 1 ? "s" : ""
              }).`
            : "Selected as the most specific plausible option.",
      };
    }
  }

  // Confidence relative to spread
  const conf = best.score <= 0 ? 0.25 : Math.min(0.85, 0.4 + best.score * 0.08);

  return {
    questionId: q.id,
    predicted: best.label,
    confidence: conf,
    rationale: best.why,
  };
}
