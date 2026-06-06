import { extractTextFromPdf } from "./pdf";
import type { MCQQuestion } from "../types";

const OPTION_LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const BN_OPTION_ORDER = ["ক", "খ", "গ", "ঘ", "ঙ", "চ"];
const BN_DIGITS: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};
function bnToLatin(s: string) {
  return s.replace(/[০-৯]/g, (d) => BN_DIGITS[d] ?? d);
}
function normLabel(raw: string): string {
  const i = BN_OPTION_ORDER.indexOf(raw);
  if (i >= 0) return OPTION_LABELS[i];
  return raw.toUpperCase();
}

const ENTRY = /([0-9০-৯]{1,3})\s*[.)\]:=।\-]?\s*\(?([A-Ha-hক-ঙচ])\)?/gi;

export interface UploadedKeyResult {
  map: Record<number, string>;
  rawText: string;
  matched: number;
}

/**
 * Parse an uploaded answer key (PDF) into a {questionNumber: label} map.
 * For images we cannot OCR offline, so we return an empty map and the
 * caller keeps the image as a visual reference for manual entry.
 */
export async function parseUploadedAnswerKey(
  file: File
): Promise<UploadedKeyResult> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    const text = await extractTextFromPdf(file);
    const map: Record<number, string> = {};
    const flat = bnToLatin(text.replace(/\n/g, " "));
    let m: RegExpExecArray | null;
    ENTRY.lastIndex = 0;
    while ((m = ENTRY.exec(flat)) !== null) {
      const num = parseInt(bnToLatin(m[1]), 10);
      if (num > 0 && num < 1000) map[num] = normLabel(m[2]);
    }
    return { map, rawText: text, matched: Object.keys(map).length };
  }
  // image: no offline OCR
  return { map: {}, rawText: "", matched: 0 };
}

/** Apply a parsed answer-key map onto questions (by their id/number). */
export function applyAnswerKey(
  questions: MCQQuestion[],
  map: Record<number, string>
): MCQQuestion[] {
  return questions.map((q) => {
    const ans = map[q.id];
    if (ans && q.options.some((o) => o.label === ans)) {
      return { ...q, correctAnswer: ans };
    }
    return q;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
