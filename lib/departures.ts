export type BoardMode = "departures" | "arrivals";
export type DepartureStatus = "On time" | "Delayed" | "Cancelled" | "No report";

// One row on the live board. Built from National Rail's data in lib/rail-data.ts,
// or from TfL's data in lib/tfl-data.ts (Tube, DLR, Overground, Elizabeth line).
export type Departure = {
  id: string;
  scheduled: string;
  destination: string; // where it's going (Departures) or came from (Arrivals)
  platform: string;
  operator: string;
  operatorCode?: string; // National Rail's 2-letter code, e.g. "XR" (Elizabeth line)
  status: DepartureStatus;
  expected?: string;
  isBus?: boolean;
  reason?: string; // why it's cancelled or delayed, in the operator's own words

  // TfL rows only (National Rail rows leave these out):
  lineId?: string; // TfL's line id, e.g. "mildmay": the exact line, which National Rail never says
  dueAt?: string; // when TfL expects the train, as an ISO time, e.g. "2026-12-19T17:22:00Z".
  // TfL has no timetable to compare with, so these rows have status "No report";
  // the board shows a countdown from dueAt instead of on time / delayed.
};
