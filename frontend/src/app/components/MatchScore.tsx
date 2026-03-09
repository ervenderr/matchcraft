interface MatchScoreProps {
  score: number;
  verdict: string;
  summary: string;
}

function scoreColor(score: number): string {
  if (score >= 75) return "text-emerald-600";
  if (score >= 50) return "text-amber-500";
  return "text-rose-500";
}

function ringStroke(score: number): string {
  if (score >= 75) return "stroke-emerald-500";
  if (score >= 50) return "stroke-amber-500";
  return "stroke-rose-500";
}

function ringTrack(score: number): string {
  if (score >= 75) return "stroke-emerald-100";
  if (score >= 50) return "stroke-amber-100";
  return "stroke-rose-100";
}

function verdictStyle(verdict: string): string {
  const v = verdict.toLowerCase();
  if (v.includes("strong")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (v.includes("good")) return "bg-blue-50 text-blue-700 border-blue-200";
  if (v.includes("moderate")) return "bg-amber-50 text-amber-700 border-amber-200";
  if (v.includes("stretch")) return "bg-rose-50 text-rose-700 border-rose-200";
  return "bg-slate-50 text-slate-700 border-slate-200";
}

export function MatchScore({ score, verdict, summary }: MatchScoreProps) {
  const clamped = Math.min(Math.max(score, 0), 100);
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <section className="card-elevated p-6 sm:p-8">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:gap-8">
        {/* Score Ring */}
        <div className="relative flex-shrink-0">
          <svg width="128" height="128" viewBox="0 0 128 128">
            <circle
              cx="64" cy="64" r="52"
              fill="none"
              className={ringTrack(score)}
              strokeWidth="8"
            />
            <circle
              cx="64" cy="64" r="52"
              fill="none"
              className={`score-ring ${ringStroke(score)}`}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              transform="rotate(-90 64 64)"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-bold tracking-tight ${scoreColor(score)}`}>
              {clamped}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              / 100
            </span>
          </div>
        </div>

        {/* Details */}
        <div className="flex-1 text-center sm:pt-1 sm:text-left">
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <h2 className="text-base font-bold text-slate-900">Match Score</h2>
            <span className={`rounded-full border px-3 py-0.5 text-[11px] font-semibold ${verdictStyle(verdict)}`}>
              {verdict}
            </span>
          </div>
          <p className="text-[13px] leading-relaxed text-slate-500">{summary}</p>
        </div>
      </div>
    </section>
  );
}
