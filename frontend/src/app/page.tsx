"use client";

import { useState, useRef } from "react";
import { fetchEventSource } from "@microsoft/fetch-event-source";
import { ResumeUpload } from "./components/ResumeUpload";
import { JobInput } from "./components/JobInput";
import { MatchScore } from "./components/MatchScore";
import { SkillsList } from "./components/SkillsList";
import { CoverLetter } from "./components/CoverLetter";
import { EditableResume } from "./components/EditableResume";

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
  const [resumeText, setResumeText] = useState("");
  const [resumeSource, setResumeSource] = useState<"none" | "pdf" | "text">("none");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [progress, setProgress] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const hasResume = resumeSource !== "none" && resumeText.length > 0;

  function handleResumeChange(text: string, source: "pdf" | "text") {
    setResumeText(text);
    setResumeSource(source);
  }

  function handleResumeClear() {
    setResumeText("");
    setResumeSource("none");
  }

  async function analyze(jobData: { url?: string; text?: string }) {
    if (!hasResume) return;

    setState("loading");
    setProgress("Starting analysis...");
    setResult(null);
    setError("");

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const body = { ...jobData, resume_text: resumeText };

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

    await fetchEventSource(`${apiUrl}/analyze/stream`, {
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
          setError(parsed.error || parsed.detail || "Analysis failed");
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
    <>
      {/* Hero */}
      <div className="hero-gradient pb-10 pt-14">
        <header className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/60 bg-white/70 px-4 py-1.5 text-xs font-medium text-indigo-600 shadow-sm backdrop-blur-sm mb-5">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
            AI-Powered Analysis
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Match<span className="text-indigo-600">Craft</span>
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-[15px] leading-relaxed text-slate-500">
            Drop your resume, paste a job post — get a match score,
            a tailored resume, and a ready-to-send cover letter in seconds.
          </p>
        </header>
      </div>

      <main className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
        {/* Input Section */}
        <div className="-mt-3 space-y-5">
          <ResumeUpload
            resumeText={resumeText}
            resumeSource={resumeSource}
            onResumeChange={handleResumeChange}
            onResumeClear={handleResumeClear}
          />

          <div>
            <div className="mb-3 flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white transition-colors ${
                  hasResume ? "bg-indigo-600" : "bg-slate-300"
                }`}
              >
                2
              </span>
              <span
                className={`text-sm font-semibold transition-colors ${
                  hasResume ? "text-slate-900" : "text-slate-400"
                }`}
              >
                Paste the job posting
              </span>
            </div>

            <JobInput
              onAnalyze={analyze}
              isLoading={state === "loading"}
              disabled={!hasResume}
            />
          </div>
        </div>

        {/* Loading State */}
        {state === "loading" && (
          <div className="mt-10 space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-center gap-3 py-6">
              <div className="relative h-5 w-5">
                <div className="absolute inset-0 rounded-full border-[3px] border-slate-200" />
                <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-indigo-600" />
              </div>
              <span className="text-sm font-medium text-slate-600">{progress}</span>
            </div>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="card p-6">
                  <div className="skeleton mb-3 h-4 w-1/3" />
                  <div className="skeleton mb-2 h-3 w-full" />
                  <div className="skeleton h-3 w-2/3" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error State */}
        {state === "error" && (
          <div className="animate-fade-in-up mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-rose-100">
                <svg className="h-4 w-4 text-rose-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <p className="text-sm font-medium text-rose-700">{error}</p>
            </div>
          </div>
        )}

        {/* Results */}
        {state === "done" && result && (
          <div className="mt-10 space-y-6">
            {/* Match Score */}
            <div className="animate-fade-in-up stagger-1">
              <MatchScore
                score={result.match_score}
                verdict={result.verdict}
                summary={result.summary}
              />
            </div>

            {/* Skills */}
            <div className="animate-fade-in-up stagger-2">
              <SkillsList
                strongMatches={result.strong_matches}
                skillGaps={result.skill_gaps}
              />
            </div>

            {/* Documents: Cover Letter + Resume side by side */}
            <div className="animate-fade-in-up stagger-3">
              <div className="section-label">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Generated Documents
                </span>
              </div>
              <div className="space-y-5">
                <CoverLetter
                  subject={result.cover_letter_subject}
                  body={result.cover_letter_body}
                />
                <EditableResume resumeText={result.tailored_resume} />
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
