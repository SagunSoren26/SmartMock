import type { MCQQuestion, UserAnswer, ExamConfig, AttemptResult } from "../types";

export interface SubjectStat {
  subject: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface FullResult {
  score: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  correct: number;
  incorrect: number;
  skipped: number;
  scorable: number;
  totalTime: number;
  avgTime: number;
  subjects: SubjectStat[];
  slowest: { id: number; time: number }[];
}

export function computeResult(
  questions: MCQQuestion[],
  answers: UserAnswer[],
  config: ExamConfig
): FullResult {
  let correct = 0,
    incorrect = 0,
    skipped = 0,
    scorable = 0,
    totalTime = 0;
  let score = 0;
  const subjMap: Record<string, { c: number; t: number }> = {};

  for (const q of questions) {
    const a = answers.find((x) => x.questionId === q.id);
    totalTime += a?.timeSpent ?? 0;
    const subj = q.subject || "General";
    if (!subjMap[subj]) subjMap[subj] = { c: 0, t: 0 };

    if (!q.correctAnswer) continue;
    scorable++;
    subjMap[subj].t++;
    if (!a?.selected) {
      skipped++;
    } else if (a.selected === q.correctAnswer) {
      correct++;
      score += config.marksPerQuestion;
      subjMap[subj].c++;
    } else {
      incorrect++;
      score -= config.negativeMarking;
    }
  }

  const maxScore = scorable * config.marksPerQuestion;
  const attempted = correct + incorrect;
  const percentage = maxScore
    ? Math.max(0, Math.round((score / maxScore) * 100))
    : 0;
  const accuracy = attempted ? Math.round((correct / attempted) * 100) : 0;

  const subjects: SubjectStat[] = Object.entries(subjMap)
    .filter(([, v]) => v.t > 0)
    .map(([subject, v]) => ({
      subject,
      correct: v.c,
      total: v.t,
      percentage: Math.round((v.c / v.t) * 100),
    }))
    .sort((a, b) => b.percentage - a.percentage);

  const slowest = [...answers]
    .sort((a, b) => b.timeSpent - a.timeSpent)
    .slice(0, 3)
    .map((a) => ({ id: a.questionId, time: a.timeSpent }));

  return {
    score: Math.round(score * 100) / 100,
    maxScore,
    percentage,
    accuracy,
    correct,
    incorrect,
    skipped,
    scorable,
    totalTime,
    avgTime: questions.length ? Math.round(totalTime / questions.length) : 0,
    subjects,
    slowest,
  };
}

export interface AiAnalysis {
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  verdict: string;
}

export function aiPerformanceAnalysis(result: FullResult): AiAnalysis {
  const strengths = result.subjects
    .filter((s) => s.percentage >= 70)
    .map((s) => s.subject);
  const weaknesses = result.subjects
    .filter((s) => s.percentage < 50)
    .map((s) => s.subject);

  const recommendations: string[] = [];
  for (const w of weaknesses) {
    recommendations.push(`Practice 30 more questions on ${w}.`);
    recommendations.push(`Revise core concepts of ${w} and attempt a focused mock.`);
  }
  if (result.accuracy < 60)
    recommendations.push(
      "Improve accuracy — slow down on tricky questions and re-read before answering."
    );
  if (result.avgTime > 90)
    recommendations.push(
      "Work on speed — your average time per question is high. Practice timed drills."
    );
  if (recommendations.length === 0)
    recommendations.push("Maintain consistency with weekly full-length mock tests.");

  let verdict: string;
  if (result.percentage >= 80) verdict = "Excellent performance — exam ready! 🚀";
  else if (result.percentage >= 60) verdict = "Good effort — a little polish needed.";
  else if (result.percentage >= 40) verdict = "Fair — focus on the weak areas below.";
  else verdict = "Needs work — build fundamentals with the plan below.";

  return { strengths, weaknesses, recommendations, verdict };
}

export interface PlanDay {
  day: number;
  focus: string;
  tasks: string[];
}

export function generateStudyPlan(result: FullResult): PlanDay[] {
  const weak = result.subjects.filter((s) => s.percentage < 60);
  const targets =
    weak.length > 0
      ? weak.map((s) => s.subject)
      : result.subjects.map((s) => s.subject);
  const plan: PlanDay[] = [];
  for (let d = 1; d <= 7; d++) {
    const subject = targets[(d - 1) % targets.length] || "Revision";
    plan.push({
      day: d,
      focus: subject,
      tasks: [
        `Study key concepts of ${subject} (45 min)`,
        `Solve 20 practice questions on ${subject}`,
        d % 3 === 0 ? "Take a short timed mini-mock (15 min)" : "Review mistakes & make notes",
      ],
    });
  }
  return plan;
}

export function buildAttempt(
  testId: string,
  testTitle: string,
  examName: string,
  userId: string,
  result: FullResult
): AttemptResult {
  const subjectBreakdown: Record<string, { correct: number; total: number }> = {};
  for (const s of result.subjects)
    subjectBreakdown[s.subject] = { correct: s.correct, total: s.total };
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    testId,
    testTitle,
    examName,
    userId,
    date: Date.now(),
    score: result.score,
    maxScore: result.maxScore,
    percentage: result.percentage,
    accuracy: result.accuracy,
    correct: result.correct,
    incorrect: result.incorrect,
    skipped: result.skipped,
    totalTime: result.totalTime,
    subjectBreakdown,
  };
}
