"use client";

import { useState, useRef } from "react";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { JobInput } from "./components/JobInput";
import { MatchScore } from "./components/MatchScore";
import { SkillsList } from "./components/SkillsList";
import { EditableResume } from "./components/EditableResume";
import { CoverLetter } from "./components/CoverLetter";

interface AnalysisResult {
  match_score: number;
  verdict: string;
  summary: string;
  strong_matches: string[];
  skill_gaps: string[];
  tailored_resume: string;
  cover_letter_subject: string;
  cover_letter_body: string;
}

export default function Home() {
  const [input, setInput] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  async function analyze() {
    const trimmed = input.trim();
    if (!trimmed) return;

    // Reset state
    setState("loading");
    setProgress("Starting analysis...");
    setResult(null);
    setError("");

    // Abort any previous request
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    // Build request body: URL vs raw text
    const body = trimmed.startsWith("http")
      ? { url: trimmed }
      : { text: trimmed };

    await fetchEventSource("http://localhost:8000/analyze/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      openWhenHidden: true,

      onmessage(ev) {
        if (ev.event === "progress") {
          setProgress(ev.data);
        } else if (ev.event === "result") {
          const parsed: AnalysisResult = JSON.parse(ev.data);
          setResult(parsed);
          setState("done");
          ctrl.abort();
        } else if (ev.event === "error") {
          const parsed = JSON.parse(ev.data);
          setError(parsed.detail || "Analysis failed");
          setState("error");
          ctrl.abort();
        }
      },

      onerror() {
        setError("Connection failed. Is the backend running?");
        setState("error");
        ctrl.abort();
        throw new Error("stop retries");
      },
    });
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <header>
        <h1 className="text-3xl font-bold text-gray-900">
          Job Application Analyzer
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Paste a job posting to get a match score, tailored resume, and cover letter.
        </p>
      </header>

      <JobInput
        input={input}
        setInput={setInput}
        onAnalyze={analyze}
        isLoading={state === "loading"}
      />

      {state === "loading" && (
        <div className="flex items-center justify-center gap-3 py-8">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
          <span className="text-sm text-gray-600">{progress}</span>
        </div>
      )}

      {state === "error" && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {state === "done" && result && (
        <>
          <MatchScore
            score={result.match_score}
            verdict={result.verdict}
            summary={result.summary}
          />
          <SkillsList
            strongMatches={result.strong_matches}
            skillGaps={result.skill_gaps}
          />
          <EditableResume resumeText={result.tailored_resume} />
          <CoverLetter
            subject={result.cover_letter_subject}
            body={result.cover_letter_body}
          />
        </>
      )}
    </main>
  );
}
