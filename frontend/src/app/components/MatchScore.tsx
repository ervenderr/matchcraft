interface MatchScoreProps {
  score: number;
  verdict: string;
  summary: string;
}

function scoreColor(score: number): string {
  if (score >= 75) return "bg-green-500";
  if (score >= 50) return "bg-yellow-500";
  return "bg-red-500";
}

function verdictStyle(verdict: string): string {
  const v = verdict.toLowerCase();
  if (v.includes("strong")) return "bg-green-100 text-green-800";
  if (v.includes("good")) return "bg-blue-100 text-blue-800";
  if (v.includes("moderate")) return "bg-yellow-100 text-yellow-800";
  if (v.includes("stretch")) return "bg-red-100 text-red-800";
  return "bg-gray-100 text-gray-800";
}

export function MatchScore({ score, verdict, summary }: MatchScoreProps) {
  return (
    <section className="w-full rounded-lg bg-white p-6 shadow">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Match Score</h2>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${verdictStyle(verdict)}`}
        >
          {verdict}
        </span>
      </div>

      <div className="mb-2 flex items-center gap-3">
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-gray-200">
          <div
            className={`h-full rounded-full transition-all ${scoreColor(score)}`}
            style={{ width: `${Math.min(Math.max(score, 0), 100)}%` }}
          />
        </div>
        <span className="text-sm font-semibold text-gray-700">{score}% Match</span>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-gray-600">{summary}</p>
    </section>
  );
}
