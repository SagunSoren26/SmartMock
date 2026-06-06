<<<<<<< HEAD
# SmartMock — AI-Powered Online Examination Platform

A complete, single-file, browser-based AI-powered mock-exam platform built with
**React 19 + Vite + TypeScript + Tailwind CSS v4**. Upload an MCQ PDF, let
Gemini (or an offline heuristic) grade it, and take a full exam in a realistic
timed environment.

Everything runs in the browser and persists to `localStorage`. The production
build produces a single self-contained `dist/index.html` (~2 MB) you can open
in any modern browser.

---

## Features

- **Landing page = Sign In / Sign Up** — with pre-seeded demo accounts
  (Super Admin / Sub Admin / Aspirant).
- **Role-based dashboards** (Super Admin, Sub Admin, Aspirant).
- **"Your Exams" carousel** — popular Indian exam categories (ISRO, DRDO, RRB,
  IBPS, SBI, SSC, GATE, Banking, …).
- **Test Series page** — per-exam listing with chapter / subject / sectional /
  live / full tabs and mock cards.
- **Private AI test creation** from MCQ PDFs (upload PDF, review, start exam).
- **Gemini API evaluation** — paste your key and have `gemini-2.0-flash` (or
  `gemini-1.5-flash` / `gemini-1.5-pro`) fill answers + write explanations for
  every unanswered question.
- **Image answer-key OCR via Gemini vision** — upload a JPG/PNG of an answer
  key and Gemini reads it as a `{question: letter}` JSON map.
- **PDF answer-key parser** (no key needed) — parses PDF answer keys in
  "1. C / 2. A / …" format.
- **Real exam environment** — full-screen mode, question palette (answered /
  not answered / marked for review / not visited), per-question timer + global
  timer, Save & Next / Previous / Mark / Clear / Submit, auto-submit on timeout,
  confirmation modal.
- **Results** with score, accuracy, subject-wise bars, strengths / weaknesses /
  recommendations, 7-day AI study planner, per-question review with explanations.
- **Performance analytics** — trend chart, subject mastery, attempt history.
- **Super Admin tools** — Sub Admin management, User management (create / change
  role / reset password / delete), full test management with filter-by:
  Exam → Subject → Chapter, 👁 View / ✏️ Edit / Publish–Unpublish / Delete.
- **Bengali + English** — parser supports Bengali numerals (১, ২…) and
  option markers (ক, খ, গ, ঘ) with `Noto Sans Bengali` font loading.

---

## Getting Started

### 1. Install

```bash
npm install
```

### 2. Run in dev mode

```bash
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### 3. Build a production single-file bundle

```bash
npm run build
```

This produces a single self-contained file:

```
dist/index.html   (~2 MB, gzip ~580 KB)
```

You can open this file directly in any modern browser — no server or network
calls are required unless you enable Gemini (see below).

### 4. Preview the built file (optional)

```bash
npm run preview
```

---

## First Run — Demo accounts

Three accounts are pre-seeded the first time the app loads. Use any of these
at the sign-in screen to explore roles:

| Role          | Email                    | Password  |
| ------------- | ------------------------ | --------- |
| Super Admin   | `super@smartmock.ai`    | `super123` |
| Sub Admin     | `sub@smartmock.ai`      | `sub123`   |
| Aspirant/User | `user@smartmock.ai`     | `user123`  |

Any other sign-up email is created as an **Aspirant** account unless it
matches a role-carrying pattern (e.g. `super@…` or `@admin.smartmock.ai`).

---

## Where to paste the **Gemini API key**

1. Sign in (any role works).
2. **Dashboard → + Create AI Test →** upload a PDF of MCQ questions.
3. In the right-hand **"AI evaluation (Gemini)"** panel (top of the Review
   screen's side panel):

   - **Gemini API key** — paste your key here.
   - **Model** — pick `gemini-2.0-flash` (default, fast & cheap),
     `gemini-1.5-flash`, or `gemini-1.5-pro`.

4. Then click:
   - **✨ Predict answers + explanations with Gemini** — sends each question +
     options in batches of 20 to Gemini and fills the answer + explanation.
   - **🪶 Quick offline heuristic** — a local lexical-overlap evaluator (no
     network).
   - **📝 Generate explanations only** — templates an explanation for every
     question.
   - **🖼 Upload answer image + OCR with Gemini** — picks a JPG/PNG answer-key
     image and reads it with Gemini vision to get a `{q: letter}` map.

### How to get a free Gemini API key

1. Open <https://aistudio.google.com/app/apikey> in your browser.
2. Sign in with a Google account.
3. Click **Create API key** → **Create API key in new project** (or pick a project).
4. Copy the resulting key (looks like `AIza...`) and paste it in the Review
   screen.

> 🔑 Your key is kept **in-memory only** inside the current Review-screen session
> and is only ever sent to `generativelanguage.googleapis.com`. It is never
> written to `localStorage` or sent anywhere else.

### When Gemini is unavailable

Use the **🪶 Quick offline heuristic** button (no key required) or upload a
PDF/image of the answer key instead.

---

## Typical user flow

```
Sign In / Sign Up
   │
   ▼
Dashboard ──┬─── Browse public tests  ── attempt exam
            │
            ├── "Your Exams" (ISRO/DRDO/RRB/IBPS/SSC/GATE/…)
            │       └── Test Series page
            │
            └── + Create AI Test ─── upload PDF
                                       │
                                       ▼
                                  Review questions
                                    ├─ Paste Gemini key
                                    ├─ AI / offline evaluation
                                    ├─ Upload PDF/image answer key
                                    ├─ Edit metadata (exam, subject, difficulty,
                                    │    duration, negative marking)
                                    └─ Save & start exam
                                       │
                                       ▼
                                  Real exam environment
                                    ├─ full-screen
                                    ├─ question palette (4 states)
                                    ├─ per-question & global timer
                                    └─ Submit / auto-submit
                                       │
                                       ▼
                                  Results + Review + AI Study Planner
                                       │
                                       ▼
                                  Analytics / Planner
```

---

## Project structure

```
.
├── index.html                     entry HTML
├── vite.config.ts                 Vite config (builds single-file bundle)
├── tailwind / PostCSS config       Tailwind CSS v4 is imported in index.css
├── package.json
└── src/
    ├── main.tsx                   React entry
    ├── App.tsx                    Router / phase orchestrator
    ├── index.css                  Tailwind + Inter + Noto Sans Bengali
    ├── vite-env.d.ts              Vite type refs (*?worker / *?raw)
    ├── types.ts                   Core types (Test, MCQQuestion, AppUser, …)
    ├── components/
    │   ├── AuthScreen.tsx         Sign in / Sign up landing page
    │   ├── Dashboard.tsx          Aspirant dashboard + exam/series cards
    │   ├── TestSeriesPage.tsx     Per-exam test-series listing
    │   ├── UploadScreen.tsx       PDF upload screen
    │   ├── ReviewScreen.tsx       Post-upload review + Gemini panel
    │   ├── ExamScreen.tsx         Timed exam environment
    │   ├── ResultsScreen.tsx      Results / review / AI study plan
    │   ├── AnalyticsScreen.tsx    Performance analytics
    │   ├── PlannerScreen.tsx      AI study planner (weekly + monthly)
    │   ├── AdminScreen.tsx        Super Admin dashboard
    │   └── TestEditScreen.tsx     Test editor (metadata + questions)
    └── utils/
        ├── storage.ts             Persistent tests / user / attempts
        ├── auth.ts                Accounts, roles, signIn/signUp, admin ops
        ├── pdf.ts                 pdfjs-dist text extraction (Bengali-safe)
        ├── parser.ts              MCQ parser (questions + options + answer key)
        ├── gemini.ts              Gemini text evaluation + image answer-key OCR
        ├── aiEvaluate.ts          Offline heuristic evaluator
        ├── aiExplain.ts           Offline explanation generator
        ├── answerKey.ts           PDF-answer-key parser / apply helper
        ├── analytics.ts           computeResult / AI analysis / AI study plan
        ├── shuffle.ts             Fisher-Yates shuffle
        └── seed.ts                Seeded public tests (SSC/GATE/Banking/RRB)
```

---

## Storage & privacy

Everything is persisted in `localStorage` under the following keys:

| Key                              | Purpose                                         |
| -------------------------------- | ----------------------------------------------- |
| `smartmock_currentuser_v2`      | Currently signed-in user (role included)       |
| `smartmock_accounts_v1`          | Registered accounts                             |
| `smartmock_tests_v2`            | All created tests (public and private)          |
| `smartmock_attempts_v2`         | Attempt history (for trend charts + analytics) |

No data leaves the browser unless you enable Gemini evaluation (in which case
only the question text + options are sent to Google's Gemini endpoint from
the current browser).

---

## Troubleshooting

- **Parser detected fewer questions than expected?** — on the Review screen,
  open the **Parser diagnostics** card at the top. It shows the number of
  detected question starts vs actual questions converted, a yellow warning when
  they disagree, and buttons to view **missed lines** and the **raw PDF text**.
- **Something looks garbled (Bengali)?** — ensure an internet connection is
  available to load the `Noto Sans Bengali` font (see `src/index.css`).
- **Gemini returns an auth error?** — double-check the key (paste it again);
  `aistudio.google.com` issues short human-readable keys like `AIza...`.
- **Gemini rate-limit / over quota?** — switch the **Model** dropdown to
  `gemini-1.5-flash` or wait; free-tier limits are generous but capped per day.

---

## License

Built as a demonstration / learning platform. Use responsibly.
=======
# SmartMock
>>>>>>> 33eac1d6b74276073ea4cd009c284b027564528c
