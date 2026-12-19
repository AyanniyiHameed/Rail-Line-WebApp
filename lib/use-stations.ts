'use client'

import { useCallback, useEffect, useState } from "react";
import { loadStations } from "./stations";
import { loadLiveStations, type LiveStation } from "./live-stations";

// "rail" = National Rail only (journey search). "live" = National Rail plus TfL's
// Tube / DLR / Overground / Elizabeth line stations (live times).
export type StationKind = "rail" | "live";

// Gives a component the station list once it has loaded.
// `stations` is null until then. Call `load()` to start loading, for example
// when a search box is first focused. Pass `eager` to load straight away.
export function useStations(eager = false, kind: StationKind = "rail") {
  const [stations, setStations] = useState<LiveStation[] | null>(null);

  const load = useCallback(() => {
    (kind === "live" ? loadLiveStations() : loadStations())
      .then(setStations)
      .catch(() => {
        // couldn't load: suggestions just won't appear
      });
  }, [kind]);

  useEffect(() => {
    if (eager) load();
  }, [eager, load]);

  return { stations, load };
}
