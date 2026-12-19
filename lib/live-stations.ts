// The station list for LIVE TIMES: National Rail stations plus TfL-only stations.
//
// One place = one search result. London Euston is a National Rail station AND a
// Tube station, so it appears once, with its TfL id attached. Oxford Circus has no
// National Rail trains, so it's added on its own.
//
// Journey search keeps using the plain National Rail list (you can't book a Tube
// ride), so this list is only used on the live-times pages.

import { loadStations, normalise, type Station } from "./stations";
import type { TflStation } from "./tfl-stations";

export type LiveStation = Station & {
  // The TfL station id (e.g. "HUBEUS"), when TfL runs trains here too.
  // For a Tube-only station, `code` is this same id, since it has no CRS code.
  tflId?: string;
};

// National Rail's codes are always exactly three letters. TfL's ids are longer.
export function isRailCode(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

// Pure function, so it's easy to test: no loading, no browser.
export function combineStations(rail: Station[], tfl: TflStation[]): LiveStation[] {
  // Which TfL station is the same place as each National Rail code?
  const tflByCrs = new Map<string, string>();
  for (const t of tfl) if (t.crs) tflByCrs.set(t.crs, t.id);

  const combined: LiveStation[] = rail.map((station) => {
    const tflId = tflByCrs.get(station.code);
    return tflId ? { ...station, tflId } : station;
  });

  // TfL stations with no rail code are added as their own entries. If one shares a
  // name with a National Rail station (Redbridge, Bethnal Green...), label it so the
  // two can be told apart in the search list.
  const railNames = new Set(rail.map((s) => normalise(s.name)));

  for (const t of tfl) {
    if (t.crs) continue;
    const clash = railNames.has(normalise(t.name)) || railNames.has(normalise(`London ${t.name}`));
    const suffix = t.id.startsWith("940GZZLU") ? "Underground" : "TfL";
    combined.push({ name: clash ? `${t.name} (${suffix})` : t.name, code: t.id, tflId: t.id });
  }

  return combined;
}

// Loaded on demand and remembered, like loadStations(). The TfL list is only
// downloaded when the live-times search is first used.
let loading: Promise<LiveStation[]> | null = null;

export function loadLiveStations(): Promise<LiveStation[]> {
  loading ??= Promise.all([loadStations(), import("./tfl-stations")])
    .then(([rail, module]) => combineStations(rail, module.tflStations))
    .catch((error) => {
      loading = null; // let the next attempt try again
      throw error;
    });

  return loading;
}
