// Fetch live Tube / DLR / Overground / Elizabeth line times from TfL.
// This file reads the secret API key, so it must never reach the browser.
// "server-only" makes the build fail if client code ever imports it.
import "server-only";

import { tflStationNotices, type RawStopDisruption } from "./notices";
import {
  buildTflBoard,
  type LineService,
  type RawPrediction,
  type RawTimetabledService,
  type TflBoard,
} from "./tfl-data";
import { findTflStation } from "./tfl-stations";
import { buildLineStatus, type LineStatusBoard, type LineStatusRow, type RawLineStatus } from "./tfl-status";

const BASE_URL = "https://api.tfl.gov.uk"; // the same for everyone, so not a secret
const CACHE_SECONDS = 30; // reuse an answer this long, however many visitors ask
const TIMEOUT_MS = 8000;

// An error that is safe to show or log: it never contains the key or the URL.
export class TflDataError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "TflDataError";
    this.status = status;
  }
}

// Ask TfL about ONE stop. The stop id comes from our own station list, never from
// the visitor, so it can't be used to reach other TfL addresses.
async function fetchStopPredictions(stopId: string, key: string): Promise<RawPrediction[]> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/StopPoint/${stopId}/Arrivals`, {
      // In a header, not the URL: URLs end up in logs, headers don't
      headers: { app_key: key },
      next: { revalidate: CACHE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new TflDataError("Could not reach TfL", 502);
  }

  // TfL answers 429 ("too many requests") for a wrong key as well as for real
  // rate limiting. Either way the visitor gets the same generic message.
  if (!response.ok) {
    throw new TflDataError(`TfL returned ${response.status}`, 502);
  }

  try {
    const body: unknown = await response.json();
    if (!Array.isArray(body)) throw new Error("not a list");
    return body as RawPrediction[];
  } catch {
    throw new TflDataError("TfL sent an unreadable response", 502);
  }
}

// Station notices change rarely, and one list covers every station
const NOTICE_CACHE_SECONDS = 300;
const NOTICE_URL = `${BASE_URL}/StopPoint/Mode/tube,elizabeth-line,overground,dlr,tram/Disruption`;
// The only lines whose cancelled trains TfL lists one by one
const TIMETABLED_LINES = new Set(["elizabeth", "liberty", "lioness", "mildmay", "suffragette", "weaver", "windrush"]);

// A TfL request whose answer is a list
async function getList<T>(url: string, key: string, cacheSeconds: number): Promise<T[]> {
  const response = await fetch(url, {
    headers: { app_key: key },
    next: { revalidate: cacheSeconds },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new TflDataError(`TfL returned ${response.status}`, 502);

  const body: unknown = await response.json();
  if (!Array.isArray(body)) throw new TflDataError("TfL sent an unreadable response", 502);
  return body as T[];
}

export type TflStationBoard = TflBoard & {
  lineProblems: LineStatusRow[]; // disrupted lines that serve this station
  checksFailed: boolean; // true = we couldn't check for cancellations or notices
};

export async function fetchTflBoard(stationId: string): Promise<TflStationBoard> {
  const station = findTflStation(stationId);
  if (!station) {
    throw new TflDataError("Station not found", 404);
  }

  const key = process.env.TFL_API_KEY;
  if (!key) {
    throw new TflDataError("Live data is not configured", 500);
  }

  // A station can have several stops (Tube platforms, Overground platforms...).
  // Ask for all of them at the same time, and let one failing without sinking the rest.
  // One request per stop AND line, because the answer doesn't say which line it is
  const timetabled = station.stops
    .filter((stop) => stop.id.startsWith("910G"))
    .flatMap((stop) =>
      stop.lines
        .filter((line) => TIMETABLED_LINES.has(line))
        .map(async (lineId): Promise<LineService[]> => {
          const services = await getList<RawTimetabledService>(
            `${BASE_URL}/StopPoint/${stop.id}/ArrivalDepartures?lineIds=${lineId}`,
            key,
            CACHE_SECONDS
          );
          return services.map((service) => ({ lineId, service }));
        })
    );

  // Everything at once. The extras are allowed to fail without losing the times.
  const [results, serviceResults, [status], [disruptions]] = await Promise.all([
    Promise.allSettled(station.stops.map((stop) => fetchStopPredictions(stop.id, key))),
    Promise.allSettled(timetabled),
    Promise.allSettled([fetchLineStatus()]),
    Promise.allSettled([getList<RawStopDisruption>(NOTICE_URL, key, NOTICE_CACHE_SECONDS)]),
  ]);

  const predictions: RawPrediction[] = [];
  let failed = 0;
  let firstError: unknown;

  for (const result of results) {
    if (result.status === "fulfilled") {
      predictions.push(...result.value);
    } else {
      failed++;
      firstError ??= result.reason;
    }
  }

  // Every stop failed: nothing to show
  if (failed === results.length) {
    throw firstError instanceof TflDataError ? firstError : new TflDataError("TfL failed", 502);
  }

  // Some failed: show what we have, but say the list may be missing trains
  if (failed > 0) console.error(`TfL: ${failed} of ${results.length} stops failed for ${station.id}`);

  const services = serviceResults.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const checksFailed =
    serviceResults.some((r) => r.status === "rejected") ||
    status.status === "rejected" ||
    disruptions.status === "rejected";
  if (checksFailed) console.error(`TfL: couldn't check all disruptions for ${station.id}`);

  const served = new Set(station.stops.flatMap((stop) => stop.lines));
  const now = Date.now();

  return {
    ...buildTflBoard(predictions, station.name, failed > 0, services, now),
    lineProblems:
      status.status === "fulfilled"
        ? status.value.lines.filter((line) => served.has(line.id) && line.tone !== "good")
        : [],
    notices:
      disruptions.status === "fulfilled"
        ? tflStationNotices(
            disruptions.value,
            [station.id, ...station.stops.map((stop) => stop.id)],
            now
          )
        : [],
    checksFailed,
  };
}

// Line status changes slowly (minutes, not seconds), so reuse one answer for a minute
const STATUS_CACHE_SECONDS = 60;
// The five kinds of transport we show, in TfL's own names. This is a fixed address,
// not something a visitor can change.
const STATUS_URL = `${BASE_URL}/Line/Mode/tube,elizabeth-line,overground,dlr,tram/Status`;

export async function fetchLineStatus(): Promise<LineStatusBoard> {
  const key = process.env.TFL_API_KEY;
  if (!key) {
    throw new TflDataError("Live data is not configured", 500);
  }

  let response: Response;
  try {
    response = await fetch(STATUS_URL, {
      headers: { app_key: key },
      next: { revalidate: STATUS_CACHE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new TflDataError("Could not reach TfL", 502);
  }

  if (!response.ok) {
    throw new TflDataError(`TfL returned ${response.status}`, 502);
  }

  try {
    const body: unknown = await response.json();
    if (!Array.isArray(body)) throw new Error("not a list");
    return buildLineStatus(body as RawLineStatus[]);
  } catch {
    throw new TflDataError("TfL sent an unreadable response", 502);
  }
}
