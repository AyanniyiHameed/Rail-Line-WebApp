// Step 1: turn National Rail's raw board into the Departure rows our UI uses.
// Everything here is a pure function: no network, no secrets, easy to test.

import type { Departure, DepartureStatus } from "./departures";
import { nationalRailNotices, type Notice, type RawNrccMessage } from "./notices";

// The parts of National Rail's response that we actually read
export type RawLocation = {
  locationName?: string;
  crs?: string;
};

export type RawService = {
  std?: string; // scheduled departure, "HH:MM"
  etd?: string; // "On time" | "Delayed" | "Cancelled" | "No report" | "HH:MM"
  sta?: string; // scheduled arrival
  eta?: string;
  platform?: string;
  operator?: string;
  operatorCode?: string;
  origin?: RawLocation[];
  destination?: RawLocation[];
  isCancelled?: boolean;
  serviceID?: string;
  cancelReason?: string;
  delayReason?: string;
};

export type RawBoard = {
  generatedAt?: string;
  locationName?: string;
  trainServices?: RawService[];
  busServices?: RawService[];
  nrccMessages?: RawNrccMessage[]; // station notices
};

export type Board = {
  generatedAt: string | null;
  stationName: string | null;
  departures: Departure[];
  arrivals: Departure[];
  notices?: Notice[];
};

type Mode = "departures" | "arrivals";

const CLOCK = /^\d{2}:\d{2}$/;

function toMinutes(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
}

// Works out the status from the scheduled time and National Rail's estimate.
export function toStatus(
  scheduled: string,
  estimated: string | undefined,
  isCancelled = false
): { status: DepartureStatus; expected?: string } {
  if (isCancelled || estimated === "Cancelled") return { status: "Cancelled" };
  if (estimated === "On time") return { status: "On time" };
  if (estimated === "Delayed") return { status: "Delayed" };

  if (estimated && CLOCK.test(estimated)) {
    // How many minutes later than scheduled? The % 1440 handles crossing midnight.
    const lateBy = (toMinutes(estimated) - toMinutes(scheduled) + 1440) % 1440;
    if (lateBy === 0) return { status: "On time" };
    // Up to 12 hours "later" counts as late; anything beyond that is really early.
    if (lateBy <= 720) return { status: "Delayed", expected: estimated };
    return { status: "On time" };
  }

  // "No report", empty, or anything we don't recognise: don't claim "On time"
  return { status: "No report" };
}

function placeNames(places: RawLocation[] | undefined): string {
  const names = (places ?? []).map((p) => p.locationName).filter(Boolean);
  return names.length > 0 ? names.join(" & ") : "Unknown";
}

// One raw service becomes one row, or null if it doesn't belong on this tab
// (a train that starts here has no arrival time, so it isn't on Arrivals).
export function toDeparture(
  service: RawService,
  mode: Mode,
  index: number,
  isBus = false
): Departure | null {
  const departures = mode === "departures";
  const scheduled = departures ? service.std : service.sta;
  const estimated = departures ? service.etd : service.eta;

  if (!scheduled) return null;

  // Departures show where the train is going; Arrivals show where it came from
  const place = placeNames(departures ? service.destination : service.origin);
  const { status, expected } = toStatus(scheduled, estimated, service.isCancelled);

  // A reason only makes sense on a train that's actually cancelled or late
  const reason =
    status === "Cancelled"
      ? service.cancelReason
      : status === "Delayed"
        ? service.delayReason
        : undefined;

  return {
    id: `${mode}-${service.serviceID ?? `${scheduled}-${place}-${index}`}`,
    scheduled,
    destination: place,
    platform: service.platform?.trim() || "TBC",
    operator: service.operator?.trim() || "-",
    operatorCode: service.operatorCode?.trim().toUpperCase() || undefined,
    status,
    expected,
    isBus,
    reason: reason?.trim() || undefined,
  };
}

// "03:06" from "2026-11-26T03:06:07.55+00:00". National Rail's own digits are UK local time.
function clockFromTimestamp(generatedAt: string | undefined): number | null {
  const match = generatedAt?.match(/T(\d{2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function buildBoard(raw: RawBoard): Board {
  const nowMinutes = clockFromTimestamp(raw.generatedAt);

  // Sort by "minutes from now". Trains can be up to 6 hours late, so something
  // scheduled shortly before now is still on the board and sorts first, and
  // 23:50 correctly sorts before 00:10 when it's late evening.
  const offset = (clock: string) => {
    if (nowMinutes === null) return toMinutes(clock);
    return (((toMinutes(clock) - nowMinutes + 360) % 1440) + 1440) % 1440 - 360;
  };

  const build = (mode: Mode): Departure[] => {
    const trains = (raw.trainServices ?? []).map((s, i) => toDeparture(s, mode, i));
    const buses = (raw.busServices ?? []).map((s, i) => toDeparture(s, mode, i, true));

    return [...trains, ...buses]
      .filter((row): row is Departure => row !== null)
      .sort((a, b) => offset(a.scheduled) - offset(b.scheduled));
  };

  return {
    generatedAt: raw.generatedAt ?? null,
    stationName: raw.locationName ?? null,
    departures: build("departures"),
    arrivals: build("arrivals"),
    notices: nationalRailNotices(raw.nrccMessages),
  };
}
