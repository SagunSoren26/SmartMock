import { useEffect, useState } from "react";
import type {
  MCQQuestion,
  ExamConfig,
  ExamPhase,
  UserAnswer,
  Test,
  AppUser,
  AttemptResult,
} from "./types";
import { extractTextFromPdf } from "./utils/pdf";
import { parseMCQs } from "./utils/parser";
import { generateExplanations } from "./utils/aiExplain";
import { shuffleArray } from "./utils/shuffle";
import {
  computeResult,
  buildAttempt,
} from "./utils/analytics";
import {
  loadTests,
  upsertTest,
  deleteTest,
  loadUser,
  saveUser,
  loadAttempts,
  addAttempt,
  makeId,
} from "./utils/storage";
import { ensureSeeded } from "./utils/auth";
import AuthScreen from "./components/AuthScreen";
import Dashboard from "./components/Dashboard";
import UploadScreen from "./components/UploadScreen";
import ReviewScreen, { type KeyAsset, type TestMeta } from "./components/ReviewScreen";
import ExamScreen from "./components/ExamScreen";
import ResultsScreen from "./components/ResultsScreen";
import AnalyticsScreen from "./components/AnalyticsScreen";
import PlannerScreen from "./components/PlannerScreen";
import AdminScreen from "./components/AdminScreen";
import TestEditScreen from "./components/TestEditScreen";
import TestSeriesPage from "./components/TestSeriesPage";

function freshAnswers(qs: MCQQuestion[]): UserAnswer[] {
  return qs.map((q) => ({
    questionId: q.id,
    selected: null,
    flagged: false,
    visited: false,
    timeSpent: 0,
  }));
}

const LABELS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [phase, setPhase] = useState<ExamPhase>("auth");
  const [tests, setTests] = useState<Test[]>([]);
  const [attempts, setAttempts] = useState<AttemptResult[]>([]);

  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{ page: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [parsed, setParsed] = useState<MCQQuestion[]>([]);
  const [examQuestions, setExamQuestions] = useState<MCQQuestion[]>([]);
  const [config, setConfig] = useState<ExamConfig | null>(null);
  const [answers, setAnswers] = useState<UserAnswer[]>([]);
  const [activeTestId, setActiveTestId] = useState<string | null>(null);
  const [activeMeta, setActiveMeta] = useState<{ examName: string; title: string }>({
    examName: "Custom",
    title: "Test",
  });
  const [editingTest, setEditingTest] = useState<Test | null>(null);
  const [adminReturn, setAdminReturn] = useState(false);
  const [activeSeries, setActiveSeries] = useState<string | null>(null);
  const [parseDiagnostics, setParseDiagnostics] = useState<{
    totalQuestionStarts: number;
    detected: number;
    missed: { line: number; text: string; reason: string }[];
    rawText: string;
  } | null>(null);

  useEffect(() => {
    ensureSeeded();
    const u = loadUser();
    setTests(loadTests());
    setAttempts(loadAttempts());
    if (u) {
      setUser(u);
      setPhase("dashboard");
    }
  }, []);

  const login = (u: AppUser) => {
    setUser(u);
    saveUser(u);
    setPhase("dashboard");
  };
  const logout = () => {
    setUser(null);
    saveUser(null);
    setPhase("auth");
  };

  const handleFile = async (file: File) => {
    setError(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please upload a PDF file.");
      return;
    }
    setLoading(true);
    setProgress(null);
    try {
      const text = await extractTextFromPdf(file, (page, total) =>
        setProgress({ page, total })
      );
      const { questions, missed, totalQuestionStarts } = parseMCQs(text);
      if (questions.length === 0) {
        setError(
          "Couldn't detect MCQs. Use formats like 'Q1.' / '১।' with options 'A) …' / 'ক) …'."
        );
        setLoading(false);
        return;
      }
      setParseDiagnostics({
        totalQuestionStarts,
        detected: questions.length,
        missed,
        rawText: text.slice(0, 20_000),
      });
      setParsed(generateExplanations(questions));
      setPhase("review");
    } catch (e) {
      console.error(e);
      setError("Something went wrong reading the PDF. Try another file.");
    } finally {
      setLoading(false);
    }
  };

  const buildExamQuestions = (qs: MCQQuestion[], cfg: ExamConfig) => {
    let out = [...qs];
    if (cfg.shuffleQuestions) out = shuffleArray(out);
    if (cfg.shuffleOptions) {
      out = out.map((q) => {
        const shuffled = shuffleArray(q.options);
        const oldCorrect = q.options.find((o) => o.label === q.correctAnswer);
        const newOptions = shuffled.map((o, i) => ({ label: LABELS[i], text: o.text }));
        const newCorrect = oldCorrect
          ? newOptions.find((o) => o.text === oldCorrect.text)?.label ?? null
          : null;
        return { ...q, options: newOptions, correctAnswer: newCorrect };
      });
    }
    return out.map((q, i) => ({ ...q, id: i + 1 }));
  };

  // From ReviewScreen — create + save test, then start
  const startNewExam = (cfg: ExamConfig, meta: TestMeta, keyAsset?: KeyAsset) => {
    if (!user) return;
    const id = makeId();
    const test: Test = {
      id,
      title: cfg.title,
      examName: meta.examName,
      subject: meta.subject,
      difficulty: meta.difficulty,
      visibility: user.role === "user" ? "private" : "public",
      createdAt: Date.now(),
      createdBy: user.id,
      creatorRole: user.role,
      questions: parsed.map((q) => ({ ...q, subject: q.subject || meta.subject })),
      config: cfg,
      answerKeyAsset: keyAsset,
      attempts: 0,
    };
    setTests(upsertTest(test));
    launch(test);
  };

  const launch = (test: Test) => {
    setActiveTestId(test.id);
    setActiveMeta({ examName: test.examName, title: test.title });
    setParsed(test.questions);
    const qs = buildExamQuestions(test.questions, test.config);
    setExamQuestions(qs);
    setConfig(test.config);
    setAnswers(freshAnswers(qs));
    setPhase("exam");
  };

  const submitExam = () => {
    if (!user || !config) return;
    const result = computeResult(examQuestions, answers, config);
    const attempt = buildAttempt(
      activeTestId || "adhoc",
      activeMeta.title,
      activeMeta.examName,
      user.id,
      result
    );
    setAttempts(addAttempt(attempt));
    if (activeTestId) {
      const all = loadTests();
      const t = all.find((x) => x.id === activeTestId);
      if (t) {
        t.attempts += 1;
        t.lastScore =
          typeof t.lastScore === "number"
            ? Math.max(t.lastScore, result.percentage)
            : result.percentage;
        setTests(upsertTest(t));
      }
    }
    setPhase("results");
  };

  const retake = () => {
    if (!config) return;
    const qs = buildExamQuestions(parsed, config);
    setExamQuestions(qs);
    setAnswers(freshAnswers(qs));
    setPhase("exam");
  };

  const removeTest = (id: string) => setTests(deleteTest(id));
  const togglePublish = (id: string) => {
    const all = loadTests();
    const t = all.find((x) => x.id === id);
    if (t) {
      t.visibility = t.visibility === "public" ? "private" : "public";
      setTests(upsertTest(t));
    }
  };

  const editTest = (t: Test) => {
    setEditingTest(t);
    setPhase("testedit");
  };
  const saveEditedTest = (t: Test) => {
    setTests(upsertTest(t));
    setEditingTest(t);
  };
  const previewTest = (t: Test) => {
    setAdminReturn(true);
    launch(t);
  };

  const goDash = () => {
    setError(null);
    if (adminReturn) {
      setAdminReturn(false);
      setPhase("admin");
      return;
    }
    setPhase("dashboard");
  };
  const backToAdmin = () => {
    setError(null);
    setEditingTest(null);
    setAdminReturn(false);
    setPhase("admin");
  };

  if (!user || phase === "auth") return <AuthScreen onLogin={login} />;

  const showHeader = phase !== "exam";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      {showHeader && (
        <header className="border-b border-slate-200 bg-white/70 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-6 py-3">
            <button onClick={goDash} className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white">
                SM
              </div>
              <span className="font-bold text-slate-800">SmartMock</span>
            </button>
            <span className="ml-auto rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-500">
              {user.role === "super" ? "Super Admin" : user.role === "sub" ? "Sub Admin" : "Aspirant"}
            </span>
            <span className="text-sm font-medium text-slate-600">{user.name}</span>
            <button onClick={logout} className="ml-2 text-sm font-medium text-slate-400 hover:text-red-500">
              Logout
            </button>
          </div>
        </header>
      )}

      {phase === "dashboard" && (
        <Dashboard
          user={user}
          tests={tests}
          attempts={attempts}
          onAttempt={launch}
          onCreate={() => {
            setError(null);
            setPhase("create");
          }}
          onDelete={removeTest}
          onAnalytics={() => setPhase("analytics")}
          onPlanner={() => setPhase("planner")}
          onAdmin={() => setPhase("admin")}
          onBrowseExam={(examName) => {
            // Open the test series page for this exam category
            setActiveSeries(examName);
            setPhase("series");
          }}
          onOpenSeries={(examName) => {
            setActiveSeries(examName);
            setPhase("series");
          }}
        />
      )}

      {phase === "series" && activeSeries && (
        <TestSeriesPage
          examName={activeSeries}
          tests={tests}
          user={user}
          onBack={goDash}
          onAttempt={(t) => {
            setActiveSeries(null);
            launch(t);
          }}
          onRegister={(t) => {
            alert(`Registered for "${t.title}". Come back at the live time!`);
          }}
        />
      )}

      {phase === "create" && (
        <UploadScreen
          onFile={handleFile}
          loading={loading}
          progress={progress}
          error={error}
          onBack={goDash}
        />
      )}

      {phase === "review" && (
        <ReviewScreen
          questions={parsed}
          onUpdateQuestions={setParsed}
          onStart={startNewExam}
          onBack={goDash}
          parseDiagnostics={parseDiagnostics}
        />
      )}

      {phase === "exam" && config && (
        <ExamScreen
          questions={examQuestions}
          config={config}
          answers={answers}
          setAnswers={setAnswers}
          onSubmit={submitExam}
        />
      )}

      {phase === "results" && config && (
        <ResultsScreen
          questions={examQuestions}
          answers={answers}
          config={config}
          onRetake={retake}
          onDashboard={goDash}
        />
      )}

      {phase === "analytics" && (
        <AnalyticsScreen user={user} attempts={attempts} onBack={goDash} />
      )}

      {phase === "planner" && (
        <PlannerScreen user={user} attempts={attempts} onBack={goDash} />
      )}

      {phase === "admin" && (
        <AdminScreen
          user={user}
          tests={tests}
          attempts={attempts}
          onBack={goDash}
          onCreate={() => setPhase("create")}
          onTogglePublish={togglePublish}
          onDelete={removeTest}
          onEditTest={editTest}
          onPreviewTest={previewTest}
        />
      )}

      {phase === "testedit" && editingTest && (
        <TestEditScreen
          test={editingTest}
          onSave={saveEditedTest}
          onBack={backToAdmin}
        />
      )}
    </div>
  );
}
