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
  destinationNaptanId?: string; // the stop it ends at
  towards?: string; // fallback when destinationName is missing
  timestamp?: string; // when TfL made this prediction
  expectedArrival?: string; // ISO time, always UTC ("...Z")
};

// One timetabled train from TfL's "ArrivalDepartures" feed. Unlike predictions, this
// feed includes CANCELLED trains and says why. Only the Overground and Elizabeth line have it.
export type RawTimetabledService = {
  naptanId?: string;
  platformName?: string;
  destinationNaptanId?: string;
  destinationName?: string;
  scheduledTimeOfArrival?: string;
  scheduledTimeOfDeparture?: string;
  estimatedTimeOfArrival?: string;
  estimatedTimeOfDeparture?: string;
  cause?: string;
  departureStatus?: string; // "OnTime" | "Delayed" | "Cancelled" | ...
};

// The feed doesn't name the line, so we note which line we asked about
export type LineService = { lineId: string; service: RawTimetabledService };

// How far around "now" a cancelled train is still worth showing
const CANCELLED_PAST_MS = 10 * 60_000;
const CANCELLED_AHEAD_MS = 90 * 60_000;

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

// One prediction becomes one row, or null if we shouldn't show it.
export function toTflDeparture(prediction: RawPrediction, index: number): Departure | null {
  if (!prediction.expectedArrival) return null;
  // A train that terminates here isn't one you can catch
  if (prediction.destinationNaptanId && prediction.destinationNaptanId === prediction.naptanId) return null;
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

// A cancelled train as a board row. It has no `dueAt` (it isn't coming), so the board
// shows the word "Cancelled" instead of a countdown.
function toCancelledRow({ lineId, service }: LineService, now: number) {
  if (service.departureStatus !== "Cancelled") return null;
  // A train that terminates here isn't one you can catch
  if (service.destinationNaptanId && service.destinationNaptanId === service.naptanId) return null;

  const scheduled = service.scheduledTimeOfDeparture ?? service.scheduledTimeOfArrival;
  const at = Date.parse(scheduled ?? "");
  if (Number.isNaN(at) || at < now - CANCELLED_PAST_MS || at > now + CANCELLED_AHEAD_MS) return null;

  const clock = toLondonClock(scheduled!)!;
  const destination = cleanPlaceName(service.destinationName);
  const operator = OPERATORS[lineId === "elizabeth" ? "elizabeth-line" : "overground"];

  const row: Departure = {
    id: `tfl-cancelled-${service.naptanId ?? "stop"}-${lineId}-${clock}-${destination}`,
    scheduled: clock,
    destination,
    platform: cleanPlatform(service.platformName),
    operator: operator.name,
    operatorCode: operator.code,
    status: "Cancelled",
    lineId,
    reason: service.cause?.trim() || undefined,
  };
  return { row, at };
}

// TfL's predictions don't say why a train is late, but the timetabled feed does.
// Match them up: same line, same destination, expected within two minutes of each other.
function delayReasonFor(row: Departure, services: LineService[]): string | undefined {
  for (const { lineId, service } of services) {
    if (lineId !== row.lineId || !service.cause || service.departureStatus === "Cancelled") continue;
    if (cleanPlaceName(service.destinationName) !== row.destination) continue;

    const expected = Date.parse(service.estimatedTimeOfDeparture ?? service.estimatedTimeOfArrival ?? "");
    const planned = Date.parse(service.scheduledTimeOfDeparture ?? service.scheduledTimeOfArrival ?? "");
    const isLate = expected - planned >= 2 * 60_000;
    if (isLate && Math.abs(expected - Date.parse(row.dueAt!)) <= 2 * 60_000) return service.cause.trim();
  }
  return undefined;
}

// TfL often lists one train twice: once with its platform and once as "Platform Unknown",
// or once from each of a station's two stops. Same line, destination and minute = same
// train, unless the two name different platforms. The list must already be in time order.
function withoutRepeats<T extends { row: Departure }>(items: T[]): T[] {
  const kept: T[] = [];

  for (const item of items) {
    const { row } = item;
    const index = kept.findIndex(
      ({ row: other }) =>
        other.status === row.status &&
        other.lineId === row.lineId &&
        other.destination === row.destination &&
        other.scheduled === row.scheduled &&
        (other.platform === row.platform || other.platform === "TBC" || row.platform === "TBC")
    );

    if (index === -1) kept.push(item);
    else if (kept[index].row.platform === "TBC") kept[index] = item; // keep the one that knows
  }

  return kept;
}

// TfL reuses a train's number when it calls at the same stop twice (out and back), so
// two rows can share an ID. React needs every row in a list to have a different one.
function withUniqueIds(rows: Departure[]): Departure[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const count = (seen.get(row.id) ?? 0) + 1;
    seen.set(row.id, count);
    return count === 1 ? row : { ...row, id: `${row.id}-${count}` };
  });
}

// Predictions from one or more stops -> a board. Soonest first.
export function buildTflBoard(
  predictions: RawPrediction[],
  stationName: string | null,
  incomplete = false,
  services: LineService[] = [],
  now = Date.now()
): TflBoard {
  const coming = predictions
    .map((p, i) => toTflDeparture(p, i))
    .filter((row): row is Departure => row !== null)
    .map((row) => {
      const reason = delayReasonFor(row, services);
      return { row: reason ? { ...row, reason } : row, at: Date.parse(row.dueAt!) };
    });

  const cancelled = services.map((s) => toCancelledRow(s, now)).filter((item) => item !== null);

  const rows = withoutRepeats([...coming, ...cancelled].sort((a, b) => a.at - b.at))
    .slice(0, MAX_ROWS)
    .map((item) => item.row);

  // The newest prediction time is the best "as of" we have
  const stamps = predictions
    .map((p) => Date.parse(p.timestamp ?? ""))
    .filter((t) => !Number.isNaN(t));

  return {
    generatedAt: stamps.length > 0 ? new Date(Math.max(...stamps)).toISOString() : null,
    stationName,
    // A Tube board shows what's coming next. TfL doesn't say where a train came from,
    // so there is no separate Arrivals list.
    departures: withUniqueIds(rows),
    arrivals: [],
    incomplete,
  };
}
