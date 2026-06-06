import { useRef, useState } from "react";

interface Props {
  onFile: (file: File) => void;
  loading: boolean;
  progress: { page: number; total: number } | null;
  error: string | null;
  onBack: () => void;
}

export default function UploadScreen({ onFile, loading, progress, error, onBack }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <button
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-indigo-600"
      >
        ← Back to dashboard
      </button>

      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Create a Private AI Test
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-slate-500">
          Upload your question PDF. SmartMock's AI extracts questions, detects
          options, predicts answers and writes explanations automatically.
        </p>
      </div>

      <div
        onClick={() => !loading && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`group relative cursor-pointer rounded-3xl border-2 border-dashed bg-white/70 p-12 text-center backdrop-blur transition ${
          dragging
            ? "border-indigo-500 bg-indigo-50/80"
            : "border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/40"
        } ${loading ? "pointer-events-none opacity-80" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
          }}
        />

        {loading ? (
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
            <p className="font-medium text-slate-700">
              AI is reading your PDF…
              {progress && (
                <span className="ml-1 text-slate-500">
                  page {progress.page} / {progress.total}
                </span>
              )}
            </p>
            <p className="text-sm text-slate-400">
              Extracting questions, options & predicting answers
            </p>
          </div>
        ) : (
          <>
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-200 transition group-hover:scale-105">
              <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0L8 8m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
              </svg>
            </div>
            <p className="text-lg font-semibold text-slate-800">
              Drop your question PDF, or <span className="text-indigo-600">browse</span>
            </p>
            <p className="mt-1 text-sm text-slate-400">Bengali & English supported</p>
          </>
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {[
          { n: "1", title: "PDF only", desc: "AI predicts the answers for you." },
          { n: "2", title: "PDF + key PDF", desc: "AI matches your uploaded answer key." },
          { n: "3", title: "PDF + key image", desc: "Upload an answer image as reference." },
        ].map((m) => (
          <div key={m.n} className="rounded-2xl border border-slate-200 bg-white/60 p-4">
            <div className="mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-sm font-bold text-indigo-700">
              {m.n}
            </div>
            <h3 className="text-sm font-semibold text-slate-800">{m.title}</h3>
            <p className="text-xs text-slate-500">{m.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
