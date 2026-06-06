export interface MCQOption {
  label: string;
  text: string;
}

export interface MCQQuestion {
  id: number;
  instruction?: string;
  question: string;
  options: MCQOption[];
  correctAnswer: string | null;
  explanation?: string;
  subject?: string;
  topic?: string;
  difficulty?: Difficulty;
}

export type Difficulty = "Easy" | "Medium" | "Hard";

export type EvaluationMode = "auto" | "uploaded";

export interface ExamConfig {
  title: string;
  durationMinutes: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  evaluationMode: EvaluationMode;
  negativeMarking: number; // e.g. 0.25, 0 = none
  marksPerQuestion: number;
}

export type TestVisibility = "public" | "private";

export interface Test {
  id: string;
  title: string;
  examName: string; // SSC CGL, GATE...
  subject: string;
  topic?: string;
  difficulty: Difficulty;
  visibility: TestVisibility;
  createdAt: number;
  createdBy: string; // user id / "system"
  creatorRole: Role;
  questions: MCQQuestion[];
  config: ExamConfig;
  answerKeyAsset?: { name: string; type: string; dataUrl: string };
  attempts: number;
  lastScore?: number;
}

export type Role = "super" | "sub" | "user";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface UserAnswer {
  questionId: number;
  selected: string | null;
  flagged: boolean; // marked for review
  visited: boolean;
  timeSpent: number;
}

export interface AttemptResult {
  id: string;
  testId: string;
  testTitle: string;
  examName: string;
  userId: string;
  date: number;
  score: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  correct: number;
  incorrect: number;
  skipped: number;
  totalTime: number;
  subjectBreakdown: Record<string, { correct: number; total: number }>;
}

export type ExamPhase =
  | "auth"
  | "dashboard"
  | "create"
  | "review"
  | "exam"
  | "results"
  | "analytics"
  | "planner"
  | "admin"
  | "testedit"
  | "series";

/** Classification of a mock-test slot within a test series. */
export type TestKind = "Chapter" | "Subject" | "Sectional" | "Full" | "Live";
