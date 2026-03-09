import { ExportButtons } from "./ExportButtons";

interface CoverLetterProps {
  subject: string;
  body: string;
}

export function CoverLetter({ subject, body }: CoverLetterProps) {
  return (
    <div className="document-panel">
      {/* Header */}
      <div className="document-header">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50">
            <svg className="h-3.5 w-3.5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
            </svg>
          </div>
          <h2 className="text-[13px] font-bold text-slate-900">Cover Letter</h2>
        </div>
        <ExportButtons
          text={`Subject: ${subject}\n\n${body}`}
          filename="cover-letter.txt"
          label="Cover Letter"
        />
      </div>

      {/* Content */}
      <div className="document-body">
        {/* Subject */}
        <div className="mb-5">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Subject
          </span>
          <p className="mt-1.5 text-[13px] font-semibold text-slate-800">{subject}</p>
        </div>

        <hr className="mb-5 border-slate-100" />

        {/* Body */}
        <div className="whitespace-pre-wrap text-[13px] leading-[1.85] text-slate-600">
          {body}
        </div>
      </div>
    </div>
  );
}
