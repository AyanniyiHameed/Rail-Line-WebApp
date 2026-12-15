// Rebuilds lib/stations-data.json from National Rail's Knowledgebase Stations feed.
//
//   npm run stations
//
// The feed is huge (about 50 MB of facilities and accessibility details), so we
// download it once here and keep only what search needs: each station's name and
// 3-letter code. The small result is committed, so the live site never has to
// fetch the big feed.

import { writeFileSync, renameSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const url = process.env.RAIL_DATA_STATIONS_URL;
const key = process.env.RAIL_DATA_STATIONS_KEY;
const OUTPUT = fileURLToPath(new URL("../lib/stations-data.json", import.meta.url));

// If fewer stations than this come back, something is wrong: keep the old file.
const MIN_EXPECTED = 1500;

function fail(message) {
  console.error(`\nStopped: ${message}\nlib/stations-data.json was NOT changed.`);
  process.exit(1);
}

if (!url || !key) {
  fail("RAIL_DATA_STATIONS_URL and RAIL_DATA_STATIONS_KEY must be set in .env.local.");
}

console.log("Downloading the stations feed (large, this can take 10-20 seconds)...");

let response;
try {
  response = await fetch(url, {
    headers: { "x-apikey": key },
    signal: AbortSignal.timeout(120_000),
  });
} catch {
  fail("could not reach the Rail Data Marketplace.");
}

if (!response.ok) {
  // Status only. Never print the body or URL, in case they hold anything private.
  fail(`the feed answered with HTTP ${response.status}.`);
}

let feed;
try {
  feed = await response.json();
} catch {
  fail("the response was not valid JSON.");
}

if (!Array.isArray(feed?.stations)) {
  fail("the response has no `stations` list, so the feed format may have changed.");
}

const dropped = { noName: 0, badCode: 0, duplicate: 0 };
const byCode = new Map();

for (const entry of feed.stations) {
  const name = typeof entry?.name === "string" ? entry.name.trim() : "";
  const code = typeof entry?.crsCode === "string" ? entry.crsCode.trim().toUpperCase() : "";

  if (!name) {
    dropped.noName++;
  } else if (!/^[A-Z]{3}$/.test(code)) {
    dropped.badCode++;
  } else if (byCode.has(code)) {
    dropped.duplicate++;
  } else {
    byCode.set(code, { name, code });
  }
}

const stations = [...byCode.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));

if (stations.length < MIN_EXPECTED) {
  fail(`only ${stations.length} usable stations found (expected at least ${MIN_EXPECTED}).`);
}

// One station per line, so changes show up clearly in git
const text = `[\n${stations.map((s) => "  " + JSON.stringify(s)).join(",\n")}\n]\n`;

// Write to a temporary file first, so a crash can't leave a half-written list
writeFileSync(`${OUTPUT}.tmp`, text);
renameSync(`${OUTPUT}.tmp`, OUTPUT);

console.log(`\nSaved ${stations.length} stations (${(text.length / 1024).toFixed(0)} KB) to lib/stations-data.json`);
console.log(
  `Dropped: ${dropped.noName} with no name, ${dropped.badCode} with a bad code, ${dropped.duplicate} duplicates`
);
