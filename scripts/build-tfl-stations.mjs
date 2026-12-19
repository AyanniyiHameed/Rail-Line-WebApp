// Rebuilds lib/tfl-stations.json from TfL's "station data" download.
//
//   npm run tfl-stations
//
// TfL publishes a zip of CSV files describing every TfL-run station: the Tube,
// DLR, Overground, Elizabeth line and trams. We keep only what the live boards
// need:
//   - which stop IDs to ask TfL's Arrivals API about (a station can have several:
//     one for the Tube platforms, another for the Overground platforms)
//   - which lines call at each stop
//   - the National Rail code (CRS), so Euston-the-Tube and Euston-the-rail-station
//     show up as ONE place
//
// The result is committed, so the live site never downloads the zip.

import { writeFileSync, renameSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { unzipSync, strFromU8 } from "fflate";

const ZIP_URL = "https://api.tfl.gov.uk/stationdata/tfl-stationdata-detailed.zip";
const OUTPUT = fileURLToPath(new URL("../lib/tfl-stations.json", import.meta.url));
const NR_STATIONS = fileURLToPath(new URL("../lib/stations-data.json", import.meta.url));

// If fewer stations than this come out, something is wrong: keep the old file.
const MIN_EXPECTED = 400;

// National Rail trains come from the Rail Data feed, not from TfL, so these
// "lines" are not shown on the TfL side.
const NATIONAL_RAIL_LINES = new Set(["national-rail", "thameslink"]);

// For the rare station whose name doesn't match National Rail's spelling.
// Format: "TfL hub or stop id": "CRS". Fill this in from the "No rail code" list
// the script prints.
const MANUAL_CRS = {
  "910GPCKHMQD": "QRP", // Queens Road Peckham: National Rail writes "Queens Road (Peckham)"
  HUBCUS: "CUS", //  Custom House for ExCel: National Rail says "Custom House (Elizabeth line)"
  HUBKPA: "KPA", //  Kensington (Olympia): National Rail says "Kensington Olympia"
  HUBQPW: "QPW", //  Queen's Park: National Rail has two, "(London)" and "(Glasgow)"
  // King's Cross St Pancras is TWO National Rail stations: KGX and STP (Eurostar etc.).
  // A place has one code for now, so we use KGX. Supporting both is a later improvement.
  HUBKGX: "KGX",
  // Interchanges where TfL's data lists only the Tube/DLR platforms, so the script
  // can't tell there is a National Rail station too. Checked by hand.
  HUBWAT: "WAT", //  Waterloo
  HUBLEW: "LEW", //  Lewisham
  "940GZZDLSIT": "SFA", // Stratford International
  // Do NOT add by name: Redbridge (RDB is near Southampton), and the Tube stations
  // Bethnal Green / West Hampstead (their codes belong to the Overground stations).
};

function fail(message) {
  console.error(`\nStopped: ${message}\nlib/tfl-stations.json was NOT changed.`);
  process.exit(1);
}

// --- Step 1: a small CSV reader -----------------------------------------------
// Real CSV is not just "split on commas": a field wrapped in quotes can contain
// commas, quote marks (written as "") and even line breaks.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((cell) => cell !== "")) rows.push(row);

  // First row is the header: turn each remaining row into { Header: value }
  const [header, ...body] = rows;
  const cleanHeader = header.map((h) => h.replace(/^\uFEFF/, "").trim());
  return body.map((cells) =>
    Object.fromEntries(cleanHeader.map((h, i) => [h, (cells[i] ?? "").trim()]))
  );
}

// --- Step 2: download and open the zip ----------------------------------------
console.log("Downloading TfL station data...");

let response;
try {
  response = await fetch(ZIP_URL, {
    headers: { "User-Agent": "rail-line-build-script" },
    signal: AbortSignal.timeout(60_000),
  });
} catch {
  fail("could not reach TfL.");
}
if (!response.ok) fail(`TfL answered with HTTP ${response.status}.`);

let files;
try {
  files = unzipSync(new Uint8Array(await response.arrayBuffer()));
} catch {
  fail("the download was not a valid zip file.");
}

function table(name) {
  const file = files[name];
  if (!file) fail(`the zip has no ${name}, so TfL may have changed its format.`);
  return parseCsv(strFromU8(file));
}

const stations = table("Stations.csv");
const platforms = table("Platforms.csv");
const services = table("PlatformServices.csv");

// --- Step 3: work out which lines call at which stop, for each station --------
// Platforms.csv says "platform P belongs to station S".
// PlatformServices.csv says "platform P is on line L, and its stop ID is X".
const stationOfPlatform = new Map(platforms.map((p) => [p.UniqueId, p.StationUniqueId]));

// stationId -> Map(stopId -> Set(lines))
const stopsByStation = new Map();
const hasNationalRail = new Set();

for (const svc of services) {
  const stationId = stationOfPlatform.get(svc.PlatformUniqueId);
  const stopId = svc.StopAreaNaptanCode;
  const line = svc.Line;
  if (!stationId || !stopId || !line) continue;

  if (NATIONAL_RAIL_LINES.has(line)) {
    hasNationalRail.add(stationId);
    continue;
  }
  if (!stopsByStation.has(stationId)) stopsByStation.set(stationId, new Map());
  const stops = stopsByStation.get(stationId);
  if (!stops.has(stopId)) stops.set(stopId, new Set());
  stops.get(stopId).add(line);
}

// --- Step 4: match stations to National Rail codes by name --------------------
// TfL's data has no CRS codes, but the NAMES agree (checked on a sample of
// interchanges), so we compare names after tidying them up.
function normalise(name) {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(rail|underground|dlr|tram)?\s*station\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const nrStations = JSON.parse(readFileSync(NR_STATIONS, "utf8"));
const crsByName = new Map();
for (const s of nrStations) {
  const key = normalise(s.name);
  // If two stations share a tidied name, don't guess: leave it out
  crsByName.set(key, crsByName.has(key) ? null : s.code);
}

// --- Step 5: build the output --------------------------------------------------
const output = [];
const noRailCode = [];
let skippedNoStops = 0;

for (const st of stations) {
  const stops = stopsByStation.get(st.UniqueId);
  if (!stops || stops.size === 0) {
    // Only National Rail trains call here, so TfL has no live times for it
    skippedNoStops++;
    continue;
  }

  const entry = {
    id: st.UniqueId,
    name: st.Name,
    zones: st.FareZones,
    stops: [...stops]
      .map(([id, lines]) => ({ id, lines: [...lines].sort() }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  };

  // Has a rail-style stop (910G...) or National Rail platforms: it should have a CRS
  const isRailish =
    hasNationalRail.has(st.UniqueId) ||
    entry.stops.some((s) => s.id.startsWith("910G")) ||
    st.UniqueId in MANUAL_CRS;
  if (isRailish) {
    // National Rail calls the big terminals "London Euston", "London Victoria"...,
    // while TfL just says "Euston". Try the "London " version FIRST: a bare name
    // can belong to a different town (plain "Charing Cross" is Glasgow's).
    const crs =
      MANUAL_CRS[st.UniqueId] ??
      crsByName.get(normalise(`London ${st.Name}`)) ??
      crsByName.get(normalise(st.Name));
    if (crs) entry.crs = crs;
    else noRailCode.push(`${st.Name} (${st.UniqueId})`);
  }

  output.push(entry);
}

output.sort((a, b) => a.name.localeCompare(b.name, "en"));

if (output.length < MIN_EXPECTED) {
  fail(`only ${output.length} stations came out (expected at least ${MIN_EXPECTED}).`);
}

// One station per line, so changes show up clearly in git
const text = `[\n${output.map((s) => "  " + JSON.stringify(s)).join(",\n")}\n]\n`;

// Write to a temporary file first, so a crash can't leave a half-written list
writeFileSync(`${OUTPUT}.tmp`, text);
renameSync(`${OUTPUT}.tmp`, OUTPUT);

const withCrs = output.filter((s) => s.crs).length;
console.log(`\nSaved ${output.length} stations (${(text.length / 1024).toFixed(0)} KB) to lib/tfl-stations.json`);
console.log(`  ${withCrs} linked to a National Rail code`);
console.log(`  ${skippedNoStops} left out (only National Rail trains call there)`);
if (noRailCode.length > 0) {
  console.log(`\nNo rail code found for ${noRailCode.length} (add to MANUAL_CRS if they matter):`);
  for (const line of noRailCode) console.log("  - " + line);
}
