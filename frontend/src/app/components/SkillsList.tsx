interface SkillsListProps {
  strongMatches: string[];
  skillGaps: string[];
}

export function SkillsList({ strongMatches, skillGaps }: SkillsListProps) {
  return (
    <section className="grid w-full gap-4 md:grid-cols-2">
      <div className="card p-5">
        <h3 className="mb-4 flex items-center gap-2 text-[13px] font-bold text-slate-900">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100">
            <svg className="h-3 w-3 text-emerald-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </span>
          Strong Matches
          <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-600">
            {strongMatches.length}
          </span>
        </h3>
        {strongMatches.length === 0 ? (
          <p className="text-sm text-slate-400">None identified</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {strongMatches.map((skill, i) => (
              <span key={i} className="pill-green rounded-full px-2.5 py-1 text-[11px] font-medium">
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5">
        <h3 className="mb-4 flex items-center gap-2 text-[13px] font-bold text-slate-900">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100">
            <svg className="h-3 w-3 text-amber-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </span>
          Skill Gaps
          <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-600">
            {skillGaps.length}
          </span>
        </h3>
        {skillGaps.length === 0 ? (
          <p className="text-sm text-slate-400">None identified</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {skillGaps.map((gap, i) => (
              <span key={i} className="pill-amber rounded-full px-2.5 py-1 text-[11px] font-medium">
                {gap}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
