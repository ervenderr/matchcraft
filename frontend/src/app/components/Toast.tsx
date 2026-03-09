interface ToastProps {
  message: string;
  visible: boolean;
}

export function Toast({ message, visible }: ToastProps) {
  return (
    <div
      className={`fixed bottom-6 right-6 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg transition-all duration-300 ${
        visible
          ? "translate-x-0 opacity-100"
          : "translate-x-4 opacity-0 pointer-events-none"
      }`}
    >
      <div className="flex items-center gap-2">
        <svg className="h-4 w-4 text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
        {message}
      </div>
    </div>
  );
}
