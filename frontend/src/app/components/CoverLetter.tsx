interface CoverLetterProps {
  subject: string;
  body: string;
}

export function CoverLetter({ subject, body }: CoverLetterProps) {
  return (
    <section className="w-full rounded-lg bg-white p-6 shadow">
      <h2 className="mb-1 text-lg font-semibold text-gray-900">Cover Letter</h2>
      <p className="mb-4 text-sm text-gray-500">{subject}</p>
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
        {body}
      </div>
    </section>
  );
}
