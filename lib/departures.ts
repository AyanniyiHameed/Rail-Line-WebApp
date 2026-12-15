export type BoardMode = "departures" | "arrivals";
export type DepartureStatus = "On time" | "Delayed" | "Cancelled" | "No report";

// One row on the live board. Built from National Rail's data in lib/rail-data.ts.
export type Departure = {
  id: string;
  scheduled: string;
  destination: string; // where it's going (Departures) or came from (Arrivals)
  platform: string;
  operator: string;
  status: DepartureStatus;
  expected?: string;
  isBus?: boolean;
};
