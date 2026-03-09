"use client";

import { useState, useRef } from "react";

interface ResumeUploadProps {
  resumeText: string;
  resumeSource: "none" | "pdf" | "text";
  onResumeChange: (text: string, source: "pdf" | "text") => void;
  onResumeClear: () => void;
}

export function ResumeUpload({
  resumeText,
  resumeSource,
  onResumeChange,
  onResumeClear,
}: ResumeUploadProps) {
  const [activeTab, setActiveTab] = useState<"upload" | "paste">("upload");
  const [fileName, setFileName] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasResume = resumeSource !== "none" && resumeText.length > 0;

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

  async function handleFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      alert("Please upload a PDF file.");
      return;
    }
    if (file.type && file.type !== "application/pdf") {
      alert("Please upload a valid PDF file.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      alert("File too large. Maximum size is 10 MB.");
      return;
    }
    setUploading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const formData = new FormData();
      formData.append("file", file);
      const resp = await fetch(`${apiUrl}/resume/parse`, {
        method: "POST",
        body: formData,
      });
      if (!resp.ok) throw new Error("Failed to parse PDF");
      const data = await resp.json();
      if (!data.text || data.text.trim().length === 0) {
        alert("Could not extract text from PDF. Try pasting your resume text instead.");
        return;
      }
      setFileName(file.name);
      onResumeChange(data.text, "pdf");
    } catch {
      alert("Failed to parse PDF. Is the backend running?");
    } finally {
      setUploading(false);
    }
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  function handlePasteSubmit() {
    const trimmed = pasteText.trim();
    if (!trimmed) return;
    onResumeChange(trimmed, "text");
  }

  function handleClear() {
    setFileName("");
    setPasteText("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    onResumeClear();
  }

  // Compact view when resume is loaded
  if (hasResume) {
    return (
      <div className="resume-loaded animate-scale-in rounded-2xl px-5 py-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500">
              <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="text-[13px] font-semibold text-slate-900">
                Resume loaded
                {resumeSource === "pdf" && fileName && (
                  <span className="ml-2 font-normal text-slate-500">{fileName}</span>
                )}
                {resumeSource === "text" && (
                  <span className="ml-2 font-normal text-slate-500">Pasted text</span>
                )}
              </p>
              <p className="text-[11px] text-emerald-700">
                {resumeText.split("\n").filter((l) => l.trim()).length} lines detected
              </p>
            </div>
          </div>
          <button
            onClick={handleClear}
            className="rounded-lg px-3 py-1.5 text-[12px] font-semibold text-indigo-600 transition-all hover:bg-white/60"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up">
      {/* Step indicator */}
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
          1
        </span>
        <span className="text-sm font-semibold text-slate-900">Upload your resume</span>
      </div>

      {/* Tab toggle */}
      <div className="tab-group mb-4 flex">
        <button
          onClick={() => setActiveTab("upload")}
          className={`flex-1 rounded-[10px] px-4 py-2.5 text-[13px] font-semibold transition-all ${
            activeTab === "upload" ? "tab-active" : "tab-inactive"
          }`}
        >
          Upload PDF
        </button>
        <button
          onClick={() => setActiveTab("paste")}
          className={`flex-1 rounded-[10px] px-4 py-2.5 text-[13px] font-semibold transition-all ${
            activeTab === "paste" ? "tab-active" : "tab-inactive"
          }`}
        >
          Paste Text
        </button>
      </div>

      {activeTab === "upload" ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`upload-zone flex cursor-pointer flex-col items-center justify-center rounded-2xl px-6 py-10 ${
            dragOver ? "drag-over" : ""
          }`}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50">
            <svg className="h-6 w-6 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 8.25H7.5a2.25 2.25 0 00-2.25 2.25v9a2.25 2.25 0 002.25 2.25h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25H14.25M12 2.25v12m0-12l3 3m-3-3l-3 3" />
            </svg>
          </div>
          {uploading ? (
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
              <span className="text-[13px] font-medium text-slate-600">Parsing PDF...</span>
            </div>
          ) : (
            <>
              <p className="text-[13px] font-medium text-slate-600">
                Drop your resume here, or <span className="font-semibold text-indigo-600">browse</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-400">PDF files only</p>
            </>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            onChange={handleFileInput}
            className="hidden"
          />
        </div>
      ) : (
        <div className="space-y-3">
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={8}
            placeholder="Paste your full resume text here..."
            className="input-field min-h-[140px] resize-y"
          />
          <button
            onClick={handlePasteSubmit}
            disabled={pasteText.trim().length === 0}
            className="btn-primary w-full rounded-xl px-4 py-3 text-[13px] font-semibold text-white"
          >
            Use This Resume
          </button>
        </div>
      )}
    </div>
  );
}
