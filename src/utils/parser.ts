import type { MCQQuestion, MCQOption } from "../types";

/**
 * Smart MCQ parser — tolerant of common PDF layout issues.
 *
 * Supported question starters (English + Bengali + roman numerals):
 *   "1." | "1)" | "1:" | "Q1." | "Q.1" | "Q 1" | "Question 1:"
 *   "১।" (Bengali) | "I." | "i." (roman numerals up to ~50)
 *
 * Supported option markers:
 *   "(A)" | "A." | "A)" | "A:" | "A-" | "(ক)" | "ক।"
 *
 * Instruction lines (ending in ":" or containing imperative keywords) are
 * attached to the following question as a directive header.
 *
 * Exposes parseDiagnostics: the list of lines the parser considered as
 * potential question starts but rejected, for user visibility in the UI.
 */

const OPTION_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const BN_DIGITS: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};
const BN_OPTION_ORDER = ["ক", "খ", "গ", "ঘ", "ঙ", "চ"];

// Roman numerals (uppercase & lowercase) — up to 50
const ROMAN =
  /^(?:XL|XL)?(?:X{0,3})(?:IX|IV|V?I{0,3})$/;

function toArabicFromRoman(roman: string): number | null {
  const r = roman.toUpperCase();
  if (!ROMAN.test(r)) return null;
  const map: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  let val = 0, prev = 0;
  for (let i = r.length - 1; i >= 0; i--) {
    const cur = map[r[i]] ?? 0;
    val += cur >= prev ? cur : -cur;
    prev = cur;
  }
  return val > 0 && val < 100 ? val : null;
}

function bnToLatin(s: string): string {
  return s.replace(/[০-৯]/g, (d) => BN_DIGITS[d] ?? d);
}

// Robust question-start matcher (excluding lines that look like options or answers)
const QUESTION_START =
  /^\s*(?:Q(?:uestion)?[.\s]*|Q\s*)?(\d{1,4}|[০-৯]{1,4}|[IVXL]+)\s*[.)\]|।:]\s*(.*)$/i;

// Option: English or Bengali letter, optional parens, optional bracket, then separator
const OPTION_EN = /^\s*\(?([A-Ha-h])\)?\s*[.)\]:।\-]\s*(.*)$/;
const OPTION_BN = /^\s*\(?([ক-ঙচ])\)?\s*[.)\]:।\-]\s*(.*)$/;

// Explicit "Answer: C" or "উত্তর: ক" lines
const ANSWER_LINE =
  /^\s*(?:Correct\s*)?(?:Ans(?:wer)?|উত্তর)\s*[.:)।\-]?\s*\(?([A-Ha-hক-ঙচ])\)?/i;

const ANSWER_KEY_ENTRY =
  /([0-9০-৯]{1,4}|[IVXL]+)\s*[.)\]:=।\-]?\s*\(?([A-Ha-hক-ঙচ])\)?/gi;

// Instruction heuristics
const INSTRUCTION_KEYWORDS =
  /\b(change|rewrite|fill in|choose|select|complete|transform|convert|identify|correct|match|read the|answer the|write the|make|turn the|use the|insert|put the|give|state|explain|indicate|pick)\b/i;

function cleanText(s: string): string {
  return s.replace(/[ \t]+/g, " ").trim();
}

function normalizeOptionLabel(raw: string): string {
  const bnIdx = BN_OPTION_ORDER.indexOf(raw);
  if (bnIdx >= 0) return OPTION_LABELS[bnIdx];
  if (/^[A-Ha-h]$/.test(raw)) return raw.toUpperCase();
  return raw.toUpperCase();
}

interface RawQ {
  num: number;
  instruction: string;
  question: string;
  options: MCQOption[];
  answer: string | null;
}

export interface ParseResult {
  questions: MCQQuestion[];
  /** Candidate question-start lines that were ultimately skipped. */
  missed: { line: number; text: string; reason: string }[];
  totalQuestionStarts: number;
}

export function parseMCQs(rawText: string): ParseResult {
  const normalized = rawText.replace(/\r/g, "").normalize("NFC");
  const lines = normalized.split("\n").map((l) => l.trimEnd());

  const { answerKey, keyStartIdx } = extractAnswerKey(lines);

  const questions: RawQ[] = [];
  let current: RawQ | null = null;
  let collecting: "question" | "option" | null = null;
  let lastOptionIndex = -1;
  let pendingInstruction = "";
  const missed: { line: number; text: string; reason: string }[] = [];
  let totalQuestionStarts = 0;

  const limit = keyStartIdx === -1 ? lines.length : keyStartIdx;

  for (let i = 0; i < limit; i++) {
    const line = lines[i];
    if (!line.trim()) {
      // Keep collecting but don't reset — allows multi-paragraph questions
      continue;
    }

    // Pre-match: try pure digits, "Q.85", "Q 85" style
    const qMatch = line.match(QUESTION_START);
    const oMatch = line.match(OPTION_EN) || line.match(OPTION_BN);
    const aMatch = line.match(ANSWER_LINE);

    if (qMatch) {
      // Must not look like an option line (e.g. "(A)" is not a question start)
      // Must have something as the question body OR the next non-empty line must not look like a pure option-only line
      if (OPTION_EN.test(line) || OPTION_BN.test(line)) {
        // This was actually an option line; ignore
      } else {
        let numberToken = qMatch[1];
        let num: number | null = parseInt(bnToLatin(numberToken), 10);
        if (!num || Number.isNaN(num)) {
          // Try roman numerals
          num = toArabicFromRoman(numberToken);
        }
        if (num && num > 0 && num < 5000) {
          totalQuestionStarts++;
          const body = (qMatch[2] || "").trim();
          // If body is very short or blank, we'll still commit the question
          // and allow the next line to become its text (common wrapped-line issue).
          if (current && current.options.length >= 2) questions.push(current);
          current = {
            num,
            instruction: pendingInstruction,
            question: body,
            options: [],
            answer: null,
          };
          collecting = "question";
          lastOptionIndex = -1;
          continue;
        }
      }
    }

    if (current) {
      if (aMatch) {
        current.answer = normalizeOptionLabel(aMatch[1]);
        collecting = null;
        continue;
      }
      if (oMatch) {
        current.options.push({
          label: normalizeOptionLabel(oMatch[1]),
          text: cleanText(oMatch[2]),
        });
        collecting = "option";
        lastOptionIndex = current.options.length - 1;
        continue;
      }
      // Continuation: append text to either the question or the last option
      if (collecting === "question") {
        current.question = cleanText(current.question + " " + line);
        continue;
      } else if (collecting === "option" && lastOptionIndex >= 0) {
        current.options[lastOptionIndex].text = cleanText(
          current.options[lastOptionIndex].text + " " + line
        );
        continue;
      }
    }

    // Not recognized — check if instruction
    if (isInstructionLine(line)) {
      pendingInstruction = cleanText(line.replace(/[:：।]\s*$/, ""));
    } else if (qMatch) {
      // Was parsed as a question start but rejected (bad num)
      missed.push({
        line: i + 1,
        text: line.slice(0, 160),
        reason: "matched question pattern but number was invalid",
      });
    }
  }
  if (current && current.options.length >= 2) questions.push(current);

  for (const q of questions) {
    if (!q.answer && answerKey[q.num]) q.answer = answerKey[q.num];
  }

  // Build final MCQQuestion list with normalized labels
  const finalQs: MCQQuestion[] = questions.map((q, idx) => {
    const normOptions = q.options.map((o, oi) => ({
      label: OPTION_LABELS[oi],
      text: o.text,
    }));
    let correct = q.answer;
    if (correct && !normOptions.some((o) => o.label === correct)) correct = null;
    return {
      id: idx + 1,
      instruction: q.instruction || undefined,
      question: q.question,
      options: normOptions,
      correctAnswer: correct,
      explanation: undefined,
    } as MCQQuestion;
  });

  return {
    questions: finalQs,
    missed,
    totalQuestionStarts,
  };
}

function isInstructionLine(line: string): boolean {
  const t = line.trim();
  if (t.length < 4 || t.length > 250) return false;
  if (OPTION_EN.test(t) || OPTION_BN.test(t)) return false;
  // Short directive-looking line
  if (/[:：।]\s*$/.test(t)) return true;
  if (INSTRUCTION_KEYWORDS.test(t)) return true;
  return false;
}

function extractAnswerKey(lines: string[]): {
  answerKey: Record<number, string>;
  keyStartIdx: number;
} {
  const key: Record<number, string> = {};
  const startIdx = lines.findIndex((l) =>
    /answer\s*key|answers?\s*[:|-]|solutions?\s*[:|-]|উত্তরমালা|উত্তর\s*পত্র|answers?\s*sheet|key\s*sheet|key\s*answers?/i.test(l)
  );
  if (startIdx === -1) return { answerKey: key, keyStartIdx: -1 };

  const section = bnToLatin(lines.slice(startIdx).join(" "));
  let m: RegExpExecArray | null;
  ANSWER_KEY_ENTRY.lastIndex = 0;
  while ((m = ANSWER_KEY_ENTRY.exec(section)) !== null) {
    let num: number | null = parseInt(bnToLatin(m[1]), 10);
    if (!num || Number.isNaN(num)) num = toArabicFromRoman(m[1]);
    const ans = normalizeOptionLabel(m[2]);
    if (num && num > 0 && num < 5000) key[num] = ans;
  }
  return { answerKey: key, keyStartIdx: startIdx };
}

// Backwards-compatible export used by earlier callers
export function simpleParseMCQs(rawText: string): MCQQuestion[] {
  return parseMCQs(rawText).questions;
}
