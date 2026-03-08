export interface ResumeEntry {
  org: string | null;
  location: string | null;
  role: string | null;
  dates: string | null;
  bullets: string[];
}

export interface ResumeSection {
  title: string;
  entries: ResumeEntry[];
}

export interface ResumeData {
  name: string;
  contact: string;
  sections: ResumeSection[];
}

const SECTION_HEADERS = new Set([
  "EDUCATION",
  "PROFESSIONAL EXPERIENCE",
  "WORK EXPERIENCE",
  "EXPERIENCE",
  "TECHNICAL SKILLS",
  "SKILLS",
  "PROJECTS",
]);

function isSectionHeader(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // Must be ALL CAPS and match a known header
  if (trimmed !== trimmed.toUpperCase()) return false;
  return SECTION_HEADERS.has(trimmed);
}

function isBullet(line: string): boolean {
  return /^[-*\u2022]\s/.test(line.trim());
}

function stripBullet(line: string): string {
  return line.trim().replace(/^[-*\u2022]\s+/, "");
}

/**
 * Split a line into left/right parts by detecting 2+ consecutive spaces.
 * Returns [left, right] or [line, null] if no delimiter found.
 */
function splitBySpaces(line: string): [string, string | null] {
  const match = line.match(/^(.+?)\s{2,}(.+)$/);
  if (match) {
    return [match[1].trim(), match[2].trim()];
  }
  return [line.trim(), null];
}

function isSkillsSection(title: string): boolean {
  return title === "TECHNICAL SKILLS" || title === "SKILLS";
}

function parseEntries(lines: string[], sectionTitle: string): ResumeEntry[] {
  if (isSkillsSection(sectionTitle)) {
    return parseSkillsEntries(lines);
  }

  const entries: ResumeEntry[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    // Skip if it looks like a bullet without an org context yet -- shouldn't happen but be safe
    if (isBullet(line) && entries.length === 0) {
      // Orphan bullet -- create a minimal entry
      const entry: ResumeEntry = {
        org: null,
        location: null,
        role: null,
        dates: null,
        bullets: [],
      };
      while (i < lines.length && isBullet(lines[i].trim())) {
        entry.bullets.push(stripBullet(lines[i]));
        i++;
      }
      entries.push(entry);
      continue;
    }

    if (isBullet(line)) {
      // Append bullets to the last entry
      const lastEntry = entries[entries.length - 1];
      lastEntry.bullets.push(stripBullet(lines[i]));
      i++;
      // Check for continuation lines (non-bullet, non-empty, not a new org line)
      while (i < lines.length) {
        const nextLine = lines[i].trim();
        if (!nextLine || isBullet(nextLine)) break;
        // Check if this could be a new org line (has content on both sides with spacing)
        // A continuation line is unlikely to have 2+ spaces in the middle
        const [, right] = splitBySpaces(nextLine);
        if (right !== null) break; // Looks like a new org/role line
        // It's a continuation -- append to last bullet
        lastEntry.bullets[lastEntry.bullets.length - 1] += " " + nextLine;
        i++;
      }
      continue;
    }

    // Non-bullet, non-empty line -- this is an org line (start of a new entry)
    const [orgText, locationText] = splitBySpaces(line);
    const entry: ResumeEntry = {
      org: orgText,
      location: locationText,
      role: null,
      dates: null,
      bullets: [],
    };
    i++;

    // Check for role line (next non-empty, non-bullet line)
    while (i < lines.length && !lines[i].trim()) i++;
    if (i < lines.length && !isBullet(lines[i].trim()) && lines[i].trim()) {
      const [roleText, datesText] = splitBySpaces(lines[i].trim());
      entry.role = roleText;
      entry.dates = datesText;
      i++;
    }

    // Collect bullets
    while (i < lines.length) {
      const nextLine = lines[i].trim();
      if (!nextLine) {
        i++;
        continue;
      }
      if (isBullet(nextLine)) {
        entry.bullets.push(stripBullet(lines[i]));
        i++;
        // Handle continuation lines
        while (i < lines.length) {
          const contLine = lines[i].trim();
          if (!contLine || isBullet(contLine)) break;
          const [, right] = splitBySpaces(contLine);
          if (right !== null) break; // New org/role line
          entry.bullets[entry.bullets.length - 1] += " " + contLine;
          i++;
        }
      } else {
        // Non-bullet, non-empty -- could be a new entry's org line
        break;
      }
    }

    entries.push(entry);
  }

  return entries;
}

function parseSkillsEntries(lines: string[]): ResumeEntry[] {
  const bullets: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // Skills lines may or may not have bullet prefixes
    bullets.push(isBullet(trimmed) ? stripBullet(line) : trimmed);
  }
  if (bullets.length === 0) return [];
  return [
    {
      org: null,
      location: null,
      role: null,
      dates: null,
      bullets,
    },
  ];
}

export function parseResume(text: string): ResumeData {
  const lines = text.split("\n");
  const nonEmptyLines: { index: number; text: string }[] = [];

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim()) {
      nonEmptyLines.push({ index: i, text: lines[i].trim() });
    }
  }

  // Extract name and contact
  const name = nonEmptyLines.length > 0 ? nonEmptyLines[0].text : "";
  let contact = "";
  if (nonEmptyLines.length > 1) {
    const secondLine = nonEmptyLines[1].text;
    // Contact line typically has @ or | or phone patterns
    if (
      secondLine.includes("@") ||
      secondLine.includes("|") ||
      /\+?\d[\d\s-]{6,}/.test(secondLine)
    ) {
      contact = secondLine;
    }
  }

  // Find section boundaries
  const sectionBounds: { title: string; startLine: number }[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (isSectionHeader(lines[i])) {
      sectionBounds.push({ title: lines[i].trim(), startLine: i });
    }
  }

  // Parse each section
  const sections: ResumeSection[] = [];
  for (let s = 0; s < sectionBounds.length; s++) {
    const startLine = sectionBounds[s].startLine + 1;
    const endLine =
      s + 1 < sectionBounds.length
        ? sectionBounds[s + 1].startLine
        : lines.length;
    const sectionLines = lines.slice(startLine, endLine);
    const entries = parseEntries(sectionLines, sectionBounds[s].title);
    sections.push({ title: sectionBounds[s].title, entries });
  }

  return { name, contact, sections };
}
