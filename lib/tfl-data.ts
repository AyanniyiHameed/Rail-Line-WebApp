// Turn TfL's live "Arrivals" predictions into the Departure rows our board uses.
// Everything here is a pure function: no network, no secrets, easy to test.
// (The fetching lives in lib/tfl-api.ts, like rail-api.ts does for National Rail.)

import type { Departure } from "./departures";
import type { Board } from "./rail-data";

// The parts of one TfL prediction ("a train is due at this stop") that we read.
// TfL sends more; we ignore the rest.
export type RawPrediction = {
  id?: string;
  naptanId?: string; // the stop this prediction is for, e.g. "910GHGHI"
  lineId?: string; // "mildmay"
  lineName?: string; // "Mildmay"
  modeName?: string; // "tube" | "overground" | "dlr" | "elizabeth-line" | "tram"
  platformName?: string; // "Platform 8" | "Northbound - Platform 3" | "Platform Unknown"
  destinationName?: string; // "Stratford (London) Rail Station"
  towards?: string; // fallback when destinationName is missing
  timestamp?: string; // when TfL made this prediction
  expectedArrival?: string; // ISO time, always UTC ("...Z")
};

// A board that also says whether part of it is missing
export type TflBoard = Board & {
  // true if one of the station's stops (say its Overground one) failed to load,
  // so the list may be missing trains
  incomplete: boolean;
};

// Most rows to keep. A busy interchange can have 60+ predictions up to two hours away.
export const MAX_ROWS = 30;

// Who runs each kind of service. The two-letter codes are National Rail's, so the
// existing operator colours (Overground orange, Elizabeth purple) apply.
const OPERATORS: Record<string, { name: string; code?: string }> = {
  tube: { name: "London Underground" },
  overground: { name: "London Overground", code: "LO" },
  "elizabeth-line": { name: "Elizabeth line", code: "XR" },
  dlr: { name: "Docklands Light Railway" },
  tram: { name: "Tramlink" },
};

// "Brixton Underground Station" -> "Brixton". TfL adds these endings to most names
// (but not all: the Elizabeth line sends plain "Abbey Wood").
export function cleanPlaceName(name: string | undefined): string {
  const cleaned = (name ?? "")
    .replace(/\s+(Underground|Rail|DLR|Tram)\s+Station$/i, "")
    .trim();
  return cleaned || "Unknown";
}

// "Northbound - Platform 3" -> "3", "Platform 8" -> "8", "Platform Unknown" -> "TBC"
export function cleanPlatform(name: string | undefined): string {
  const match = (name ?? "").match(/platform\s+([A-Za-z0-9]+)\s*$/i);
  if (!match || match[1].toLowerCase() === "unknown") return "TBC";
  return match[1].toUpperCase();
}

// The clock time ("17:22") a UTC timestamp shows in London. Intl handles the switch
// between GMT and summer time for us, so we never do that sum ourselves.
const londonClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23", // 00:05, never "24:05"
});

export function toLondonClock(iso: string): string | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : londonClock.format(date);
}

// One prediction becomes one row, or null if we can't show it (no usable time).
export function toTflDeparture(prediction: RawPrediction, index: number): Departure | null {
  if (!prediction.expectedArrival) return null;
  const clock = toLondonClock(prediction.expectedArrival);
  if (!clock) return null;

  const operator = OPERATORS[prediction.modeName ?? ""];
  const destination = cleanPlaceName(prediction.destinationName || prediction.towards);

  return {
    id: `tfl-${prediction.naptanId ?? "stop"}-${prediction.id ?? `${clock}-${destination}-${index}`}`,
    scheduled: clock, // TfL has no timetable, so this is the expected time
    destination,
    platform: cleanPlatform(prediction.platformName),
    operator: operator?.name ?? prediction.lineName ?? "-",
    operatorCode: operator?.code,
    status: "No report", // see the note on Departure.dueAt
    lineId: prediction.lineId || undefined,
    dueAt: new Date(prediction.expectedArrival).toISOString(),
  };
}

// Predictions from one or more stops -> a board. Soonest first.
export function buildTflBoard(
  predictions: RawPrediction[],
  stationName: string | null,
  incomplete = false
): TflBoard {
  const rows = predictions
    .map((p, i) => toTflDeparture(p, i))
    .filter((row): row is Departure => row !== null)
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))
    .slice(0, MAX_ROWS);

  // The newest prediction time is the best "as of" we have
  const stamps = predictions
    .map((p) => Date.parse(p.timestamp ?? ""))
    .filter((t) => !Number.isNaN(t));

  return {
    generatedAt: stamps.length > 0 ? new Date(Math.max(...stamps)).toISOString() : null,
    stationName,
    // A Tube board shows what's coming next. TfL doesn't say where a train came from,
    // so there is no separate Arrivals list.
    departures: rows,
    arrivals: [],
    incomplete,
  };
}
