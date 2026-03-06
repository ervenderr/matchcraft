interface JobInputProps {
  input: string;
  setInput: (value: string) => void;
  onAnalyze: () => void;
  isLoading: boolean;
}

export function JobInput({ input, setInput, onAnalyze, isLoading }: JobInputProps) {
  return (
    <section className="w-full">
      <textarea
        className="w-full min-h-[120px] rounded-lg border border-gray-300 p-4 text-base text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 focus:outline-none resize-y"
        rows={5}
        placeholder="Paste a job posting URL or the full job description text..."
        value={input}
        onChange={(e) => setInput(e.target.value)}
        disabled={isLoading}
      />
      <button
        className="mt-3 w-full rounded-lg bg-blue-600 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
        onClick={onAnalyze}
        disabled={isLoading || input.trim().length === 0}
      >
        {isLoading ? "Analyzing..." : "Analyze"}
      </button>
    </section>
  );
}
