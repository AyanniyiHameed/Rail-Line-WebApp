// TfL's stations, from lib/tfl-stations.json (rebuild it with `npm run tfl-stations`).

import data from "./tfl-stations.json";

// One place. A big interchange has several stops: Euston's Tube platforms and its
// Overground/Lioness platforms are different stops, and TfL's Arrivals feed is asked
// about one stop at a time.
export type TflStop = {
  id: string; // e.g. "940GZZLUEUS": what we ask TfL's Arrivals feed for
  lines: string[]; // TfL line ids that call here, e.g. ["northern", "victoria"]
};

export type TflStation = {
  id: string; // e.g. "HUBEUS": what our own pages and API use
  name: string;
  zones: string;
  stops: TflStop[];
  crs?: string; // National Rail code, when it's also a National Rail station
};

export const tflStations = data as TflStation[];

const byId = new Map(tflStations.map((station) => [station.id, station]));

export function findTflStation(id: string): TflStation | undefined {
  return byId.get(id.trim().toUpperCase());
}
