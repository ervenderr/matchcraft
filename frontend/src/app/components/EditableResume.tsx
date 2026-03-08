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

  // Re-parse when resumeText changes (new analysis)
  useEffect(() => {
    const parsed = parseResume(resumeText);
    setResumeData(parsed);
    setOriginalData(parsed);
    setEditingField(null);
    setHasEdits(false);
  }, [resumeText]);

  // Notify parent of data changes
  useEffect(() => {
    onDataChange?.(resumeData);
  }, [resumeData, onDataChange]);

  // Focus input when editing starts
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
      const response = await fetch("http://localhost:8000/resume/pdf", {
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
            className="w-full rounded border border-blue-300 px-1 py-0.5 text-sm text-gray-700 outline-none focus:ring-2 focus:ring-blue-200"
            onBlur={handleBlur}
            onKeyDown={(e) => handleKeyDown(e, true)}
          />
        );
      }
      return (
        <textarea
          ref={(el) => { inputRef.current = el; }}
          defaultValue={text}
          rows={Math.max(2, Math.ceil(text.length / 80))}
          className="w-full rounded border border-blue-300 px-1 py-0.5 text-sm text-gray-700 outline-none focus:ring-2 focus:ring-blue-200"
          onBlur={handleBlur}
          onKeyDown={(e) => handleKeyDown(e, false)}
        />
      );
    }

    return (
      <span
        className="cursor-pointer rounded px-1 -mx-1 transition-colors hover:bg-blue-50"
        onClick={() =>
          handleEdit({ section: sectionIdx, entry: entryIdx, field, bulletIndex: bulletIdx })
        }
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
      <div key={entryIdx} className="mb-3">
        {/* Org / Location line */}
        {entry.org && (
          <div className="flex justify-between">
            <span className="font-semibold text-gray-900">{entry.org}</span>
            {entry.location && (
              <span className="text-gray-600">{entry.location}</span>
            )}
          </div>
        )}

        {/* Role / Dates line */}
        {entry.role && (
          <div className="flex justify-between">
            <span className="italic text-gray-700">
              {renderEditableText(entry.role, sectionIdx, entryIdx, "role")}
            </span>
            {entry.dates && (
              <span className="text-gray-600">{entry.dates}</span>
            )}
          </div>
        )}

        {/* Bullets */}
        {entry.bullets.length > 0 && (
          <ul className={isSkills ? "mt-1 space-y-0.5" : "mt-1 list-disc space-y-1 pl-5"}>
            {entry.bullets.map((bullet, bIdx) => (
              <li key={bIdx} className="text-sm text-gray-700">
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
      <div key={sectionIdx} className="mb-4">
        <h3 className="mb-2 border-b border-gray-300 pb-1 text-sm font-bold uppercase tracking-wide text-gray-900">
          {section.title}
        </h3>
        {section.entries.map((entry, entryIdx) =>
          renderEntry(entry, sectionIdx, entryIdx, section.title)
        )}
      </div>
    );
  }

  return (
    <section className="w-full rounded-lg bg-white p-6 shadow">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Tailored Resume</h2>
        <div className="flex items-center gap-2">
          {hasEdits && (
            <button
              onClick={resetToOriginal}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
            >
              <svg
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 10h10a5 5 0 015 5v2M3 10l4-4m-4 4l4 4"
                />
              </svg>
              Reset to Original
            </button>
          )}
          <button
            onClick={handleExportPdf}
            disabled={pdfLoading}
            className="inline-flex items-center gap-1 rounded bg-green-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-green-700 disabled:opacity-60"
          >
            {pdfLoading && (
              <div className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
            )}
            {pdfLoading ? "Generating..." : "Export PDF"}
          </button>
          <ExportButtons
            text={resumeDataToText(resumeData)}
            filename="tailored-resume.txt"
            label="Tailored Resume"
          />
        </div>
      </div>

      {/* Resume content */}
      <div className="space-y-2">
        {/* Name */}
        <h3 className="text-center text-lg font-bold text-gray-900">
          {resumeData.name}
        </h3>

        {/* Contact */}
        {resumeData.contact && (
          <p className="text-center text-xs text-gray-600">
            {resumeData.contact}
          </p>
        )}

        {/* Sections */}
        <div className="mt-4">
          {resumeData.sections.map((section, idx) =>
            renderSection(section, idx)
          )}
        </div>
      </div>
    </section>
  );
}
