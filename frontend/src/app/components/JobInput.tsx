"use client";

import { useState } from "react";

interface JobInputProps {
  onAnalyze: (data: { url?: string; text?: string }) => void;
  isLoading: boolean;
  disabled?: boolean;
}

export function JobInput({
  onAnalyze,
  isLoading,
  disabled = false,
}: JobInputProps) {
  const [mode, setMode] = useState<"link" | "manual">("link");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [companyName, setCompanyName] = useState("");

  const canAnalyzeLink = !isLoading && !disabled && url.trim().length > 0;
  const canAnalyzeManual = !isLoading && !disabled && description.trim().length > 0;
  const canAnalyze = mode === "link" ? canAnalyzeLink : canAnalyzeManual;

  function handleSubmit() {
    if (mode === "link") {
      onAnalyze({ url: url.trim() });
    } else {
      const prefix = companyName.trim()
        ? `Company: ${companyName.trim()}\n\n`
        : "";
      onAnalyze({ text: prefix + description.trim() });
    }
  }

  return (
    <section className="w-full">
      {/* Tab toggle */}
      <div className="tab-group mb-4 flex">
        <button
          onClick={() => setMode("link")}
          className={`flex-1 rounded-[10px] px-4 py-2.5 text-[13px] font-semibold transition-all ${
            mode === "link" ? "tab-active" : "tab-inactive"
          }`}
        >
          Paste Link
        </button>
        <button
          onClick={() => setMode("manual")}
          className={`flex-1 rounded-[10px] px-4 py-2.5 text-[13px] font-semibold transition-all ${
            mode === "manual" ? "tab-active" : "tab-inactive"
          }`}
        >
          Manual Entry
        </button>
      </div>

      {mode === "link" ? (
        <input
          type="url"
          className="input-field"
          placeholder={
            disabled
              ? "Upload your resume first..."
              : "https://www.linkedin.com/jobs/view/..."
          }
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={isLoading || disabled}
        />
      ) : (
        <div className="space-y-3">
          <input
            type="text"
            className="input-field"
            placeholder="Company name (optional)"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            disabled={isLoading || disabled}
          />
          <textarea
            className="input-field min-h-[140px] resize-y"
            rows={6}
            placeholder={
              disabled
                ? "Upload your resume first..."
                : "Paste the full job description here..."
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={isLoading || disabled}
          />
        </div>
      )}

      <button
        className={`btn-primary mt-3 w-full rounded-xl px-6 py-3.5 text-[13px] font-semibold text-white ${
          !canAnalyze ? "cursor-not-allowed" : ""
        }`}
        onClick={handleSubmit}
        disabled={!canAnalyze}
        title={disabled ? "Upload your resume first" : undefined}
      >
        {isLoading ? (
          <span className="inline-flex items-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Analyzing...
          </span>
        ) : (
          "Analyze"
        )}
      </button>
    </section>
  );
}
