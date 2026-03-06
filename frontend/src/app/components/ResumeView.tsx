interface ResumeViewProps {
  resume: string;
}

export function ResumeView({ resume }: ResumeViewProps) {
  return (
    <section className="w-full rounded-lg bg-white p-6 shadow">
      <h2 className="mb-4 text-lg font-semibold text-gray-900">Tailored Resume</h2>
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
        {resume}
      </div>
    </section>
  );
}
