import { useMemo, useState } from "react";
import type { Test, AppUser, AttemptResult, Role } from "../types";
import {
  listAccounts,
  adminCreateAccount,
  adminSetRole,
  adminResetPassword,
  adminDeleteAccount,
} from "../utils/auth";

interface Props {
  user: AppUser;
  tests: Test[];
  attempts: AttemptResult[];
  onBack: () => void;
  onCreate: () => void;
  onTogglePublish: (id: string) => void;
  onDelete: (id: string) => void;
  onEditTest: (t: Test) => void;
  onPreviewTest: (t: Test) => void;
}

type Tab = "tests" | "subadmins" | "users";

export default function AdminScreen(props: Props) {
  const { user, tests, attempts, onBack, onCreate } = props;
  const isSuper = user.role === "super";
  const [tab, setTab] = useState<Tab>("tests");

  const stats = useMemo(() => {
    const publicCount = tests.filter((t) => t.visibility === "public").length;
    const totalQ = tests.reduce((s, t) => s + t.questions.length, 0);
    return { publicCount, aiUsage: attempts.length, totalQ };
  }, [tests, attempts]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <button onClick={onBack} className="mb-4 text-sm font-medium text-slate-500 hover:text-indigo-600">
        ← Back to dashboard
      </button>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ⚙️ {isSuper ? "Super Admin" : "Sub Admin"} Dashboard
          </h1>
          <p className="text-slate-500">
            {isSuper ? "Full platform control & analytics." : "Create and publish examination content."}
          </p>
        </div>
        <button onClick={onCreate} className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 font-semibold text-white shadow-lg shadow-indigo-200 hover:from-indigo-700 hover:to-violet-700">
          + New Test
        </button>
      </div>

      {/* Stats */}
      <div className="mb-8 grid gap-3 sm:grid-cols-4">
        {[
          { label: "Total Tests", value: tests.length, icon: "📚" },
          { label: "Public Tests", value: stats.publicCount, icon: "🌐" },
          { label: "Questions", value: stats.totalQ, icon: "❓" },
          { label: "Attempts", value: stats.aiUsage, icon: "🤖" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xl">{s.icon}</div>
            <div className="mt-1 text-2xl font-bold text-slate-800">{s.value}</div>
            <div className="text-xs text-slate-400">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Section tabs (Super Admin gets management tabs) */}
      {isSuper && (
        <div className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1">
          {([
            { id: "tests", label: "📚 Tests" },
            { id: "subadmins", label: "🛠️ Sub Admins" },
            { id: "users", label: "👥 Users" },
          ] as { id: Tab; label: string }[]).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === t.id ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {tab === "tests" && <TestManager {...props} />}
      {tab === "subadmins" && isSuper && <AccountManager mode="sub" currentUser={user} />}
      {tab === "users" && isSuper && <AccountManager mode="user" currentUser={user} />}
    </div>
  );
}

/* ============================ TEST MANAGER ============================ */

function TestManager({
  tests,
  onTogglePublish,
  onDelete,
  onEditTest,
  onPreviewTest,
}: Props) {
  const [exam, setExam] = useState("All");
  const [subject, setSubject] = useState("All");
  const [topic, setTopic] = useState("All");

  const exams = useMemo(
    () => ["All", ...Array.from(new Set(tests.map((t) => t.examName)))],
    [tests]
  );
  const subjects = useMemo(() => {
    const pool = tests.filter((t) => exam === "All" || t.examName === exam);
    return ["All", ...Array.from(new Set(pool.map((t) => t.subject)))];
  }, [tests, exam]);
  const topics = useMemo(() => {
    const pool = tests.filter(
      (t) =>
        (exam === "All" || t.examName === exam) &&
        (subject === "All" || t.subject === subject)
    );
    return ["All", ...Array.from(new Set(pool.map((t) => t.topic).filter(Boolean) as string[]))];
  }, [tests, exam, subject]);

  const filtered = tests.filter(
    (t) =>
      (exam === "All" || t.examName === exam) &&
      (subject === "All" || t.subject === subject) &&
      (topic === "All" || t.topic === topic)
  );

  // counts per exam (for quick filter chips)
  const examCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const t of tests) m[t.examName] = (m[t.examName] || 0) + 1;
    return m;
  }, [tests]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-slate-900">Test Management</h3>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-700">
          {filtered.length} of {tests.length} tests
        </span>
      </div>

      {/* Quick exam chips with counts */}
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip active={exam === "All"} onClick={() => { setExam("All"); setSubject("All"); setTopic("All"); }}>
          All ({tests.length})
        </Chip>
        {Object.entries(examCounts).map(([e, c]) => (
          <Chip key={e} active={exam === e} onClick={() => { setExam(e); setSubject("All"); setTopic("All"); }}>
            {e} ({c})
          </Chip>
        ))}
      </div>

      {/* Cascading filters */}
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <Select label="Exam" value={exam} options={exams} onChange={(v) => { setExam(v); setSubject("All"); setTopic("All"); }} />
        <Select label="Subject" value={subject} options={subjects} onChange={(v) => { setSubject(v); setTopic("All"); }} />
        <Select label="Topic / Chapter" value={topic} options={topics} onChange={setTopic} />
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">No tests match these filters.</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{t.title}</p>
                <p className="text-xs text-slate-400">
                  {t.examName} · {t.subject}{t.topic ? ` · ${t.topic}` : ""} · {t.questions.length} Qs · {t.difficulty}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${t.visibility === "public" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                {t.visibility}
              </span>
              <button onClick={() => onPreviewTest(t)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600">
                👁 View
              </button>
              <button onClick={() => onEditTest(t)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600">
                ✏️ Edit
              </button>
              <button onClick={() => onTogglePublish(t.id)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600">
                {t.visibility === "public" ? "Unpublish" : "Publish"}
              </button>
              <button onClick={() => onDelete(t.id)} className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-red-500">✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ========================== ACCOUNT MANAGER ========================== */

function AccountManager({
  mode,
  currentUser,
}: {
  mode: "sub" | "user";
  currentUser: AppUser;
}) {
  const targetRole: Role = mode === "sub" ? "sub" : "user";
  const [accounts, setAccounts] = useState<AppUser[]>(() => listAccounts());
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = () => setAccounts(listAccounts());

  const shown = accounts.filter((a) =>
    mode === "sub" ? a.role === "sub" : a.role === "user"
  );

  const create = () => {
    const res = adminCreateAccount(name, email, password, targetRole);
    if (res.ok) {
      setName(""); setEmail(""); setPassword(""); setShowForm(false);
      setMsg(`✓ ${mode === "sub" ? "Sub Admin" : "User"} created.`);
      refresh();
    } else setMsg(res.error || "Failed.");
  };

  const changeRole = (id: string, role: Role) => {
    adminSetRole(id, role);
    setMsg("✓ Role updated.");
    refresh();
  };

  const reset = (id: string) => {
    const pw = prompt("Enter a new password (min 5 chars):");
    if (!pw) return;
    const res = adminResetPassword(id, pw);
    setMsg(res.ok ? "✓ Password reset." : res.error || "Failed.");
  };

  const remove = (id: string) => {
    if (!confirm("Delete this account?")) return;
    adminDeleteAccount(id);
    setMsg("✓ Account deleted.");
    refresh();
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900">
          {mode === "sub" ? "🛠️ Sub Admin Management" : "👥 User Management"}
          <span className="ml-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
            {shown.length}
          </span>
        </h3>
        <button
          onClick={() => { setShowForm((s) => !s); setMsg(null); }}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          {showForm ? "Cancel" : `+ Create ${mode === "sub" ? "Sub Admin" : "User"}`}
        </button>
      </div>

      {msg && <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{msg}</p>}

      {showForm && (
        <div className="mb-4 grid gap-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 sm:grid-cols-4">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className={inputCls} />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className={inputCls} />
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className={inputCls} />
          <button onClick={create} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
            Create
          </button>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">No {mode === "sub" ? "sub admins" : "users"} yet.</p>
      ) : (
        <div className="space-y-2">
          {shown.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 px-4 py-2.5">
              <div className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
                {a.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {a.name}
                  {a.id === currentUser.id && <span className="ml-2 text-xs text-indigo-500">(you)</span>}
                </p>
                <p className="truncate text-xs text-slate-400">{a.email}</p>
              </div>
              <select
                value={a.role}
                onChange={(e) => changeRole(a.id, e.target.value as Role)}
                disabled={a.id === currentUser.id}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs disabled:opacity-50"
              >
                <option value="user">User</option>
                <option value="sub">Sub Admin</option>
                <option value="super">Super Admin</option>
              </select>
              <button onClick={() => reset(a.id)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-600">
                Reset PW
              </button>
              {a.id !== currentUser.id && (
                <button onClick={() => remove(a.id)} className="rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-red-500">✕</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================ small UI ============================ */

const inputCls =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100";

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-xs font-medium transition ${active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
    >
      {children}
    </button>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inputCls}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );
}
