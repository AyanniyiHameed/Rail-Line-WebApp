// Step 2: fetch a live board from National Rail (Rail Data Marketplace).
// This file reads the secret API key, so it must never reach the browser.
// "server-only" makes the build fail if client code ever imports it.
import "server-only";

import { buildBoard, type Board, type RawBoard } from "./rail-data";

const CRS_FORMAT = /^[A-Z]{3}$/;

const NUM_ROWS = 30; // most services to ask for
const WINDOW_MINUTES = 120; // how far ahead to look
const CACHE_SECONDS = 30; // reuse an answer this long, however many visitors ask
const TIMEOUT_MS = 8000;

// An error that is safe to show or log: it never contains the key or the URL.
export class RailDataError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RailDataError";
    this.status = status;
  }
}

export function isValidCrs(code: string): boolean {
  return CRS_FORMAT.test(code);
}

export async function fetchBoard(crs: string): Promise<Board> {
  // Check the input first, before it goes anywhere near National Rail
  if (!isValidCrs(crs)) {
    throw new RailDataError("Invalid station code", 400);
  }

  const key = process.env.RAIL_DATA_API_KEY;
  const base = process.env.RAIL_DATA_BASE_URL;
  if (!key || !base) {
    throw new RailDataError("Live data is not configured", 500);
  }

  const url = `${base.replace(/\/+$/, "")}/GetArrivalDepartureBoard/${crs}?numRows=${NUM_ROWS}&timeWindow=${WINDOW_MINUTES}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "x-apikey": key },
      next: { revalidate: CACHE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new RailDataError("Could not reach National Rail", 502);
  }

  // National Rail answers 400 for a code that looks right but isn't a real station
  if (response.status === 400) {
    throw new RailDataError("Station not found", 404);
  }

  if (!response.ok) {
    // 401/403 here means a bad or expired key. Either way, the visitor gets a
    // generic message and we never pass National Rail's text along.
    throw new RailDataError(`National Rail returned ${response.status}`, 502);
  }

  let raw: RawBoard;
  try {
    raw = (await response.json()) as RawBoard;
  } catch {
    throw new RailDataError("National Rail sent an unreadable response", 502);
  }

  return buildBoard(raw);
}
