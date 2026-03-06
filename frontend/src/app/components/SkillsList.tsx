interface SkillsListProps {
  strongMatches: string[];
  skillGaps: string[];
}

export function SkillsList({ strongMatches, skillGaps }: SkillsListProps) {
  return (
    <section className="grid w-full gap-6 md:grid-cols-2">
      <div className="rounded-lg bg-white p-6 shadow">
        <h3 className="mb-3 text-base font-semibold text-green-800">Strong Matches</h3>
        {strongMatches.length === 0 ? (
          <p className="text-sm text-gray-400">None identified</p>
        ) : (
          <ul className="space-y-2">
            {strongMatches.map((skill, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                <svg
                  className="mt-0.5 h-5 w-5 flex-shrink-0 text-green-500"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{skill}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg bg-white p-6 shadow">
        <h3 className="mb-3 text-base font-semibold text-amber-800">Skill Gaps</h3>
        {skillGaps.length === 0 ? (
          <p className="text-sm text-gray-400">None identified</p>
        ) : (
          <ul className="space-y-2">
            {skillGaps.map((gap, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                <svg
                  className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-500"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{gap}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
