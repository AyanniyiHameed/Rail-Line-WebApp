export type Station = {
  name: string;
  code: string; // National Rail CRS code, e.g. "EUS" for London Euston
};

// The station list lives in stations-data.json. It's loaded on demand (the
// first time someone clicks a station box) so it never slows down a page load.
let loading: Promise<Station[]> | null = null;

export function loadStations(): Promise<Station[]> {
  loading ??= import("./stations-data.json")
    .then((module) => module.default as Station[])
    .catch((error) => {
      loading = null; // let the next attempt try again
      throw error;
    });

  return loading;
}

// "King's Cross" and "kings cross" should match, and so should accents and hyphens.
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Best matches first:
//   0 the station code itself ("btn")      1 name starts with the text
//   2 a word in the name starts with it    3 the text appears anywhere in the name
export function searchStations<T extends Station>(stations: T[], query: string, limit = 8): T[] {
  const q = normalise(query);
  if (q.length < 2) return [];

  const scored: { station: T; score: number }[] = [];

  for (const station of stations) {
    const name = normalise(station.name);
    let score: number | null = null;

    if (station.code.toLowerCase() === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (` ${name}`.includes(` ${q}`)) score = 2;
    else if (name.includes(q)) score = 3;

    if (score !== null) scored.push({ station, score });
  }

  return scored
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.station.name.length - b.station.name.length ||
        a.station.name.localeCompare(b.station.name)
    )
    .slice(0, limit)
    .map((entry) => entry.station);
}
