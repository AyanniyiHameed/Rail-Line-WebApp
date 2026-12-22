// Turns TfL's "line status" answer into simple rows the page can draw.
// Pure functions only (no network, no React), so they're easy to test.
//
// TfL's raw answer is one entry per line, and each line can have SEVERAL statuses
// at once (Bakerloo: "Severe delays" AND "Minor delays", for different parts of the
// line). The page wants one answer per line, so we keep the worst.

// How bad it is, in four steps. Each gets its own colour and icon on the page.
export type StatusTone = "good" | "minor" | "severe" | "closed";

// Which block of the list a line belongs to (the order is the order on screen)
export type StatusGroup = "tube" | "elizabeth" | "overground" | "dlr" | "tram";

export const GROUP_ORDER: StatusGroup[] = ["tube", "elizabeth", "overground", "dlr", "tram"];

export const GROUP_LABELS: Record<StatusGroup, string> = {
  tube: "Tube",
  elizabeth: "Elizabeth line",
  overground: "London Overground",
  dlr: "DLR",
  tram: "Trams",
};

// TfL's own names for the kinds of transport -> our groups. Anything else is ignored.
const GROUP_BY_MODE: Record<string, StatusGroup> = {
  tube: "tube",
  "elizabeth-line": "elizabeth",
  overground: "overground",
  dlr: "dlr",
  tram: "tram",
};

// The part of TfL's answer we use
export type RawLineStatus = {
  id: string;
  name: string;
  modeName: string;
  lineStatuses?: {
    statusSeverity: number;
    statusSeverityDescription: string;
    reason?: string;
    disruption?: { description?: string };
  }[];
};

export type LineStatusRow = {
  id: string; // TfL's line id, e.g. "bakerloo": also the key in lib/lines.ts
  name: string;
  group: StatusGroup;
  tone: StatusTone;
  label: string; // e.g. "Severe delays"
  reasons: string[]; // what TfL says is wrong; empty for a good service
};

export type LineStatusBoard = { lines: LineStatusRow[] };

// TfL numbers every status. 10 = "Good service", 9 = "Minor delays", 6 = "Severe delays"...
// (The full list is at https://api.tfl.gov.uk/Line/Meta/Severity.)
const TONE_BY_SEVERITY: Record<number, StatusTone> = {
  0: "minor", // Special service
  1: "closed",
  2: "closed", // Suspended
  3: "severe", // Part suspended
  4: "closed", // Planned closure
  5: "severe", // Part closure
  6: "severe", // Severe delays
  7: "minor", // Reduced service
  8: "severe", // Bus service
  9: "minor", // Minor delays
  10: "good",
  11: "severe", // Part closed
  12: "minor", // Exit only
  13: "minor", // No step free access
  14: "minor", // Change of frequency
  15: "minor", // Diverted
  16: "closed", // Not running
  17: "minor", // Issues reported
  18: "good", // No issues
  19: "minor", // Information
  20: "closed", // Service closed
};

const TONE_RANK: Record<StatusTone, number> = { good: 0, minor: 1, severe: 2, closed: 3 };

// A status number we've never seen is shown as a warning, never as "good":
// it's safer to alarm someone than to tell them everything is fine by mistake.
export function toneFor(severity: number): StatusTone {
  return TONE_BY_SEVERITY[severity] ?? "minor";
}

// "Severe Delays" -> "Severe delays"
export function sentenceCase(text: string): string {
  const trimmed = text.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

// TfL's wording starts with the line's name ("Bakerloo Line: Severe delays..."), and the
// page already shows the name next to it, so drop that. Also tidies stray spaces.
export function cleanReason(text: string, lineName: string): string {
  const escaped = lineName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const cleaned = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(new RegExp(`^${escaped}( line)?:\\s*`, "i"), "");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function buildLineStatus(raw: RawLineStatus[]): LineStatusBoard {
  const lines: LineStatusRow[] = [];

  for (const line of raw) {
    const group = GROUP_BY_MODE[line.modeName];
    const statuses = line.lineStatuses ?? [];
    // A line from a kind of transport we don't show, or with no status at all:
    // we can't say anything true about it, so leave it out.
    if (!group || statuses.length === 0) continue;

    // The worst status wins; if two are equally bad, the first one TfL listed
    let worst = statuses[0];
    for (const status of statuses) {
      if (TONE_RANK[toneFor(status.statusSeverity)] > TONE_RANK[toneFor(worst.statusSeverity)]) {
        worst = status;
      }
    }

    // Every explanation, with repeats removed (TfL often repeats one message per status)
    const seen = new Set<string>();
    const reasons: string[] = [];
    for (const status of statuses) {
      const text = status.reason ?? status.disruption?.description;
      if (!text) continue;
      const cleaned = cleanReason(text, line.name);
      if (cleaned && !seen.has(cleaned.toLowerCase())) {
        seen.add(cleaned.toLowerCase());
        reasons.push(cleaned);
      }
    }

    lines.push({
      id: line.id,
      name: line.name,
      group,
      tone: toneFor(worst.statusSeverity),
      label: sentenceCase(worst.statusSeverityDescription),
      reasons,
    });
  }

  // Tube first, then Elizabeth line, Overground, DLR, trams; A-Z inside each block
  lines.sort(
    (a, b) =>
      GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.name.localeCompare(b.name),
  );

  return { lines };
}
