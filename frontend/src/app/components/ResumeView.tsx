import { ExportButtons } from "./ExportButtons";

interface ResumeViewProps {
  resume: string;
}

export function ResumeView({ resume }: ResumeViewProps) {
  return (
    <section className="w-full rounded-lg bg-white p-6 shadow">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Tailored Resume</h2>
        <ExportButtons
          text={resume}
          filename="tailored-resume.txt"
          label="Tailored Resume"
        />
      </div>
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
        {resume}
      </div>
    </section>
  );
}
