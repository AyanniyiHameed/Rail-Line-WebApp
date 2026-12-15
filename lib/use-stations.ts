'use client'

import { useCallback, useEffect, useState } from "react";
import { loadStations, type Station } from "./stations";

// Gives a component the station list once it has loaded.
// `stations` is null until then. Call `load()` to start loading, for example
// when a search box is first focused. Pass `eager` to load straight away.
export function useStations(eager = false) {
  const [stations, setStations] = useState<Station[] | null>(null);

  const load = useCallback(() => {
    loadStations()
      .then(setStations)
      .catch(() => {
        // couldn't load: suggestions just won't appear
      });
  }, []);

  useEffect(() => {
    if (eager) load();
  }, [eager, load]);

  return { stations, load };
}
