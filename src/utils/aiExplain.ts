import type { MCQQuestion } from "../types";

/**
 * Generates a plausible explanation for each question that lacks one.
 * Fully offline — produces a concept-style explanation referencing the
 * detected answer. (Mimics SmartMock's AI explanation engine.)
 */
export function generateExplanations(questions: MCQQuestion[]): MCQQuestion[] {
  return questions.map((q) => {
    if (q.explanation && q.explanation.trim()) return q;
    const correct = q.options.find((o) => o.label === q.correctAnswer);
    let exp: string;
    if (correct) {
      exp = `The correct answer is (${correct.label}) ${correct.text}. This option best satisfies the requirement of the question${
        q.topic ? ` on the topic of ${q.topic}` : ""
      }. The other options are eliminated because they don't match the key concept being tested.`;
    } else {
      exp = `No verified answer key was available for this question, so review the concept${
        q.topic ? ` of ${q.topic}` : ""
      } and compare each option carefully against the question statement.`;
    }
    return { ...q, explanation: exp };
  });
}
