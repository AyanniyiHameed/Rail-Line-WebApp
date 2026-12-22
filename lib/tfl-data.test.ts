// Run with: npm test
// Uses Node's built-in test runner, so there's no testing library to learn.
// The sample predictions are trimmed copies of real TfL responses.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildTflBoard,
  cleanPlaceName,
  cleanPlatform,
  MAX_ROWS,
  toLondonClock,
  toTflDeparture,
  type RawPrediction,
} from "./tfl-data";

// A real Mildmay line prediction at Highbury & Islington
const mildmay: RawPrediction = {
  id: "362618870",
  naptanId: "910GHGHI",
  lineId: "mildmay",
  lineName: "Mildmay",
  modeName: "overground",
  platformName: "Platform 8",
  destinationName: "Stratford (London) Rail Station",
  towards: "",
  timestamp: "2026-12-19T17:18:11.5057165Z",
  expectedArrival: "2026-12-19T17:22:00Z",
};

const northern: RawPrediction = {
  id: "1",
  naptanId: "940GZZLUEUS",
  lineId: "northern",
  lineName: "Northern",
  modeName: "tube",
  platformName: "Southbound - Platform 6",
  destinationName: "Kennington Underground Station",
  towards: "Kennington via CX",
  timestamp: "2026-12-19T17:18:30Z",
  expectedArrival: "2026-12-19T17:19:30Z",
};

test("cleanPlaceName strips TfL's endings but keeps the rest", () => {
  assert.equal(cleanPlaceName("Brixton Underground Station"), "Brixton");
  assert.equal(cleanPlaceName("Stratford (London) Rail Station"), "Stratford (London)");
  assert.equal(cleanPlaceName("Woolwich Arsenal DLR Station"), "Woolwich Arsenal");
  assert.equal(cleanPlaceName("Abbey Wood"), "Abbey Wood"); // Elizabeth line sends no ending
  // "Station" is part of this name, so only the ending TfL adds is removed
  assert.equal(
    cleanPlaceName("Battersea Power Station Underground Station"),
    "Battersea Power Station"
  );
  assert.equal(cleanPlaceName("Battersea Power Station"), "Battersea Power Station");
});

test("cleanPlaceName never returns an empty name", () => {
  assert.equal(cleanPlaceName(undefined), "Unknown");
  assert.equal(cleanPlaceName(""), "Unknown");
  assert.equal(cleanPlaceName("   "), "Unknown");
});

test("cleanPlatform keeps just the number or letter", () => {
  assert.equal(cleanPlatform("Platform 8"), "8");
  assert.equal(cleanPlatform("Northbound - Platform 3"), "3");
  assert.equal(cleanPlatform("Platform 2a"), "2A");
  assert.equal(cleanPlatform("Platform B"), "B");
});

test("cleanPlatform says TBC when TfL doesn't know", () => {
  assert.equal(cleanPlatform("Platform Unknown"), "TBC");
  assert.equal(cleanPlatform(""), "TBC");
  assert.equal(cleanPlatform(undefined), "TBC");
  assert.equal(cleanPlatform("Bay 4"), "TBC"); // a shape we don't recognise: don't guess
});

test("toLondonClock follows London time, winter and summer", () => {
  assert.equal(toLondonClock("2026-12-19T17:22:00Z"), "17:22"); // GMT: same as UTC
  assert.equal(toLondonClock("2026-07-01T17:22:00Z"), "18:22"); // BST: one hour ahead
});

test("toLondonClock writes midnight as 00:xx, never 24:xx", () => {
  assert.equal(toLondonClock("2026-12-19T00:05:00Z"), "00:05");
  assert.equal(toLondonClock("2026-07-01T23:30:00Z"), "00:30"); // 23:30 UTC is 00:30 BST
});

test("toLondonClock rejects nonsense", () => {
  assert.equal(toLondonClock("not a date"), null);
  assert.equal(toLondonClock(""), null);
});

test("an Overground prediction becomes a row with its exact line", () => {
  const row = toTflDeparture(mildmay, 0);
  assert.ok(row);
  assert.equal(row.lineId, "mildmay"); // the whole point: National Rail can't tell us this
  assert.equal(row.destination, "Stratford (London)");
  assert.equal(row.platform, "8");
  assert.equal(row.scheduled, "17:22");
  assert.equal(row.dueAt, "2026-12-19T17:22:00.000Z");
  assert.equal(row.operator, "London Overground");
  assert.equal(row.operatorCode, "LO"); // so the existing Overground orange applies
  assert.equal(row.status, "No report"); // TfL has no timetable to compare with
  assert.equal(row.id, "tfl-910GHGHI-362618870");
});

test("operators: Elizabeth line, Tube, DLR", () => {
  const elizabeth = toTflDeparture(
    { ...mildmay, lineId: "elizabeth", modeName: "elizabeth-line" },
    0
  );
  assert.equal(elizabeth?.operatorCode, "XR");

  const tube = toTflDeparture(northern, 0);
  assert.equal(tube?.operator, "London Underground");
  assert.equal(tube?.operatorCode, undefined); // no National Rail code for the Tube
  assert.equal(tube?.platform, "6");

  const dlr = toTflDeparture({ ...mildmay, lineId: "dlr", modeName: "dlr" }, 0);
  assert.equal(dlr?.operator, "Docklands Light Railway");
});

test("an unknown mode falls back to the line's own name", () => {
  const row = toTflDeparture({ ...mildmay, modeName: "hovercraft", lineName: "Channel" }, 0);
  assert.equal(row?.operator, "Channel");
});

test("a missing destination falls back to 'towards', then 'Unknown'", () => {
  const noDestination = { ...mildmay, destinationName: undefined, towards: "Richmond" };
  assert.equal(toTflDeparture(noDestination, 0)?.destination, "Richmond");

  const nothing = { ...mildmay, destinationName: "", towards: "" };
  assert.equal(toTflDeparture(nothing, 0)?.destination, "Unknown");
});

test("a prediction without a usable time is dropped, not shown with a wrong time", () => {
  assert.equal(toTflDeparture({ ...mildmay, expectedArrival: undefined }, 0), null);
  assert.equal(toTflDeparture({ ...mildmay, expectedArrival: "garbage" }, 0), null);
});

test("a missing id still gives each row a distinct id", () => {
  const a = toTflDeparture({ ...mildmay, id: undefined }, 0);
  const b = toTflDeparture({ ...mildmay, id: undefined }, 1);
  assert.ok(a && b);
  assert.notEqual(a.id, b.id);
});

test("buildTflBoard sorts soonest first, across stops", () => {
  const board = buildTflBoard([mildmay, northern], "Euston"); // northern is due first
  assert.deepEqual(
    board.departures.map((d) => d.lineId),
    ["northern", "mildmay"]
  );
  assert.equal(board.stationName, "Euston");
  assert.equal(board.arrivals.length, 0);
  assert.equal(board.incomplete, false);
});

test("buildTflBoard keeps only the soonest MAX_ROWS", () => {
  const many: RawPrediction[] = Array.from({ length: MAX_ROWS + 10 }, (_, i) => ({
    ...mildmay,
    id: String(i),
    // one train a minute, in reverse order to prove sorting happens before the cut
    expectedArrival: new Date(Date.UTC(2026, 11, 19, 18, 0) - i * 60_000).toISOString(),
  }));
  const board = buildTflBoard(many, "Test");

  assert.equal(board.departures.length, MAX_ROWS);
  // the soonest 30 survive: the last 30 of the reversed list
  assert.equal(board.departures[0].id, `tfl-910GHGHI-${MAX_ROWS + 9}`);
});

test("buildTflBoard uses the newest prediction time as 'generated at'", () => {
  const board = buildTflBoard([mildmay, northern], null);
  assert.equal(board.generatedAt, "2026-12-19T17:18:30.000Z");
  assert.equal(board.stationName, null);
});

test("buildTflBoard copes with nothing at all", () => {
  const board = buildTflBoard([], "Quiet");
  assert.deepEqual(board.departures, []);
  assert.equal(board.generatedAt, null);
});

test("buildTflBoard passes the 'incomplete' flag through and skips bad rows", () => {
  const board = buildTflBoard([mildmay, { ...northern, expectedArrival: undefined }], "X", true);
  assert.equal(board.incomplete, true);
  assert.equal(board.departures.length, 1);
});

test("buildTflBoard leaves out trains that end at this station", () => {
  const endsHere = { ...mildmay, id: "ends", destinationNaptanId: mildmay.naptanId };
  const goesOn = { ...mildmay, id: "goes", destinationNaptanId: "910GSTFD" };
  const board = buildTflBoard([endsHere, goesOn], "X");
  assert.deepEqual(board.departures.map((d) => d.id), ["tfl-910GHGHI-goes"]);
});

test("buildTflBoard gives every row its own ID when TfL repeats one", () => {
  // The same train calling twice: once on the way out, again on the way back
  const again = { ...mildmay, destinationName: "Richmond", expectedArrival: "2030-01-01T12:00:00Z" };
  const ids = buildTflBoard([mildmay, again], "X").departures.map((d) => d.id);
  assert.equal(ids.length, 2);
  assert.equal(new Set(ids).size, 2);
});
