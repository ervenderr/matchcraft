"use client";

import { useState, useEffect, useRef } from "react";
import {
  parseResume,
  ResumeData,
  ResumeSection,
  ResumeEntry,
} from "../utils/resumeParser";
import { ExportButtons } from "./ExportButtons";

interface EditableResumeProps {
  resumeText: string;
  onDataChange?: (data: ResumeData) => void;
}

interface EditingField {
  section: number;
  entry: number;
  field: "role" | "bullet";
  bulletIndex?: number;
}

function resumeDataToText(data: ResumeData): string {
  const lines: string[] = [];
  lines.push(data.name);
  if (data.contact) lines.push(data.contact);
  lines.push("");

  for (const section of data.sections) {
    lines.push(section.title);
    for (const entry of section.entries) {
      if (entry.org) {
        const orgLine = entry.location
          ? `${entry.org}  ${entry.location}`
          : entry.org;
        lines.push(orgLine);
      }
      if (entry.role) {
        const roleLine = entry.dates
          ? `${entry.role}  ${entry.dates}`
          : entry.role;
        lines.push(roleLine);
      }
      for (const bullet of entry.bullets) {
        lines.push(`- ${bullet}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n").trimEnd();
}

export function EditableResume({ resumeText, onDataChange }: EditableResumeProps) {
  const [resumeData, setResumeData] = useState<ResumeData>(() =>
    parseResume(resumeText)
  );
  const [originalData, setOriginalData] = useState<ResumeData>(() =>
    parseResume(resumeText)
  );
  const [editingField, setEditingField] = useState<EditingField | null>(null);
  const [hasEdits, setHasEdits] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const parsed = parseResume(resumeText);
    setResumeData(parsed);
    setOriginalData(parsed);
    setEditingField(null);
    setHasEdits(false);
  }, [resumeText]);

  useEffect(() => {
    onDataChange?.(resumeData);
  }, [resumeData, onDataChange]);

  useEffect(() => {
    if (editingField && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editingField]);

  function handleEdit(field: EditingField) {
    setEditingField(field);
  }

  function saveEdit(value: string) {
    if (!editingField) return;

    setResumeData((prev) => {
      const updated = JSON.parse(JSON.stringify(prev)) as ResumeData;
      const entry = updated.sections[editingField.section].entries[editingField.entry];

      if (editingField.field === "role") {
        entry.role = value;
      } else if (
        editingField.field === "bullet" &&
        editingField.bulletIndex !== undefined
      ) {
        entry.bullets[editingField.bulletIndex] = value;
      }

      return updated;
    });

    setHasEdits(true);
    setEditingField(null);
  }

  function handleBlur(e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
    saveEdit(e.target.value);
  }

  function handleKeyDown(
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    isSingleLine: boolean
  ) {
    if (e.key === "Enter" && isSingleLine) {
      e.preventDefault();
      saveEdit((e.target as HTMLInputElement).value);
    }
    if (e.key === "Escape") {
      setEditingField(null);
    }
  }

  function resetToOriginal() {
    setResumeData(JSON.parse(JSON.stringify(originalData)) as ResumeData);
    setHasEdits(false);
    setEditingField(null);
  }

  async function handleExportPdf() {
    setPdfLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const response = await fetch(`${apiUrl}/resume/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resumeData),
      });
      if (!response.ok) {
        throw new Error(`PDF generation failed: ${response.statusText}`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tailored-resume.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export PDF error:", err);
      alert("Failed to generate PDF. Is the backend running?");
    } finally {
      setPdfLoading(false);
    }
  }

  function isEditing(
    sectionIdx: number,
    entryIdx: number,
    field: "role" | "bullet",
    bulletIdx?: number
  ): boolean {
    if (!editingField) return false;
    return (
      editingField.section === sectionIdx &&
      editingField.entry === entryIdx &&
      editingField.field === field &&
      editingField.bulletIndex === bulletIdx
    );
  }

  function renderEditableText(
    text: string,
    sectionIdx: number,
    entryIdx: number,
    field: "role" | "bullet",
    bulletIdx?: number
  ) {
    const editing = isEditing(sectionIdx, entryIdx, field, bulletIdx);
    const isSingleLine = field === "role";

    if (editing) {
      if (isSingleLine) {
        return (
          <input
            ref={(el) => { inputRef.current = el; }}
            type="text"
            defaultValue={text}
            className="w-full rounded-lg border border-indigo-300 bg-indigo-50/30 px-2 py-1 text-[12px] text-slate-700 outline-none focus:ring-2 focus:ring-indigo-200"
            onBlur={handleBlur}
            onKeyDown={(e) => handleKeyDown(e, true)}
          />
        );
      }
      return (
        <textarea
          ref={(el) => { inputRef.current = el; }}
          defaultValue={text}
          rows={Math.max(2, Math.ceil(text.length / 70))}
          className="w-full rounded-lg border border-indigo-300 bg-indigo-50/30 px-2 py-1 text-[12px] text-slate-700 outline-none focus:ring-2 focus:ring-indigo-200"
          onBlur={handleBlur}
          onKeyDown={(e) => handleKeyDown(e, false)}
        />
      );
    }

    return (
      <span
        className="cursor-pointer rounded px-0.5 -mx-0.5 transition-all hover:bg-indigo-50 hover:text-indigo-900"
        onClick={() =>
          handleEdit({ section: sectionIdx, entry: entryIdx, field, bulletIndex: bulletIdx })
        }
        title="Click to edit"
      >
        {text}
      </span>
    );
  }

  function renderEntry(
    entry: ResumeEntry,
    sectionIdx: number,
    entryIdx: number,
    sectionTitle: string
  ) {
    const isSkills =
      sectionTitle === "TECHNICAL SKILLS" || sectionTitle === "SKILLS";

    return (
      <div key={entryIdx} className="mb-2.5">
        {entry.org && (
          <div className="flex justify-between">
            <span className="text-[12px] font-semibold text-slate-900">{entry.org}</span>
            {entry.location && (
              <span className="text-[11px] text-slate-400">{entry.location}</span>
            )}
          </div>
        )}

        {entry.role && (
          <div className="flex justify-between">
            <span className="text-[12px] italic text-slate-600">
              {renderEditableText(entry.role, sectionIdx, entryIdx, "role")}
            </span>
            {entry.dates && (
              <span className="text-[11px] text-slate-400">{entry.dates}</span>
            )}
          </div>
        )}

        {entry.bullets.length > 0 && (
          <ul className={isSkills ? "mt-0.5 space-y-0" : "mt-1 list-disc space-y-0.5 pl-4"}>
            {entry.bullets.map((bullet, bIdx) => (
              <li key={bIdx} className="text-[12px] leading-relaxed text-slate-600">
                {renderEditableText(
                  bullet,
                  sectionIdx,
                  entryIdx,
                  "bullet",
                  bIdx
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  function renderSection(section: ResumeSection, sectionIdx: number) {
    return (
      <div key={sectionIdx} className="mb-3">
        <h3 className="mb-1.5 border-b border-slate-200 pb-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-800">
          {section.title}
        </h3>
        {section.entries.map((entry, entryIdx) =>
          renderEntry(entry, sectionIdx, entryIdx, section.title)
        )}
      </div>
    );
  }

  return (
    <div className="document-panel">
      {/* Header */}
      <div className="document-header">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-50">
            <svg className="h-3.5 w-3.5 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
            </svg>
          </div>
          <h2 className="text-[13px] font-bold text-slate-900">Tailored Resume</h2>
          {hasEdits && (
            <button onClick={resetToOriginal} className="btn-toolbar ml-1 text-[11px]">
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a5 5 0 015 5v2M3 10l4-4m-4 4l4 4" />
              </svg>
              Reset
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleExportPdf}
            disabled={pdfLoading}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60"
          >
            {pdfLoading ? (
              <>
                <div className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                <span className="hidden sm:inline">Generating...</span>
              </>
            ) : (
              <>
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                PDF
              </>
            )}
          </button>
          <ExportButtons
            text={resumeDataToText(resumeData)}
            filename="tailored-resume.txt"
            label="Tailored Resume"
          />
        </div>
      </div>

      {/* Resume content */}
      <div className="document-body">
        <h3 className="text-center text-sm font-bold text-slate-900">
          {resumeData.name}
        </h3>
        {resumeData.contact && (
          <p className="text-center text-[11px] text-slate-400 mt-0.5">
            {resumeData.contact}
          </p>
        )}
        <div className="mt-4">
          {resumeData.sections.map((section, idx) =>
            renderSection(section, idx)
          )}
        </div>
      </div>
    </div>
  );
}
