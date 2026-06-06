import { useState } from "react";
import type { AppUser } from "../types";
import { signIn, signUp } from "../utils/auth";

interface Props {
  onLogin: (u: AppUser) => void;
}

type Mode = "signin" | "signup";

export default function AuthScreen({ onLogin }: Props) {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res =
      mode === "signin"
        ? signIn(email, password)
        : signUp(name, email, password);
    if (res.ok && res.user) onLogin(res.user);
    else setError(res.error || "Something went wrong.");
  };

  const fillDemo = (em: string, pw: string) => {
    setMode("signin");
    setEmail(em);
    setPassword(pw);
    setError(null);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left brand / hero */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-700 p-12 text-white lg:flex">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-lg font-bold backdrop-blur">
            SM
          </div>
          <span className="text-xl font-bold">SmartMock</span>
        </div>
        <div className="relative">
          <h1 className="text-4xl font-bold leading-tight">
            The AI-powered exam platform for serious aspirants.
          </h1>
          <p className="mt-4 max-w-md text-white/80">
            Real exam simulation, AI test generation from PDFs, deep performance
            analytics and a personalized study planner — all in one place.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 text-sm">
            {[
              ["🤖", "AI test generation"],
              ["🖥️", "Real exam environment"],
              ["📊", "Performance analytics"],
              ["🗓️", "AI study planner"],
            ].map(([i, t]) => (
              <div key={t} className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur">
                <span className="text-lg">{i}</span>
                {t}
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-white/60">
          © 2026 SmartMock · AI Online Examination Platform
        </p>
      </div>

      {/* Right form */}
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-bold text-white">
              SM
            </div>
            <span className="text-xl font-bold text-slate-800">SmartMock</span>
          </div>

          <h2 className="text-2xl font-bold text-slate-900">
            {mode === "signin" ? "Welcome back 👋" : "Create your account"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {mode === "signin"
              ? "Sign in to continue your preparation."
              : "Join SmartMock and start practicing today."}
          </p>

          {/* Tabs */}
          <div className="mt-6 flex gap-1 rounded-xl bg-slate-100 p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  mode === m ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"
                }`}
              >
                {m === "signin" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">
                  Full name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rahul Sharma"
                  className={inputCls}
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">
                Email address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 hover:text-slate-600"
                >
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-200 transition hover:from-indigo-700 hover:to-violet-700"
            >
              {mode === "signin" ? "Sign In →" : "Create account →"}
            </button>
          </form>

          {mode === "signup" && (
            <p className="mt-3 text-xs text-slate-400">
              Your access level is assigned automatically from your credentials.
              Standard sign-ups are created as <b>Aspirant</b> accounts.
            </p>
          )}

          {/* Demo accounts */}
          <div className="mt-7 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Try a demo account
            </p>
            <div className="space-y-1.5">
              {[
                { label: "👑 Super Admin", em: "super@smartmock.ai", pw: "super123" },
                { label: "🛠️ Sub Admin", em: "sub@smartmock.ai", pw: "sub123" },
                { label: "🎓 Aspirant", em: "user@smartmock.ai", pw: "user123" },
              ].map((d) => (
                <button
                  key={d.em}
                  onClick={() => fillDemo(d.em, d.pw)}
                  className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-sm transition hover:bg-indigo-50"
                >
                  <span className="font-medium text-slate-700">{d.label}</span>
                  <span className="text-xs text-slate-400">{d.em}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-300 px-4 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100";
