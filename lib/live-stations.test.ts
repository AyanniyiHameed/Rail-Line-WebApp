import { test } from "node:test";
import assert from "node:assert/strict";

import { combineStations, isRailCode } from "./live-stations";
import type { TflStation } from "./tfl-stations";

const rail = [
  { name: "London Euston", code: "EUS" },
  { name: "Brighton", code: "BTN" },
  { name: "Redbridge", code: "RDB" }, // the one near Southampton
];

const tfl: TflStation[] = [
  { id: "HUBEUS", name: "Euston", zones: "1", crs: "EUS", stops: [{ id: "940GZZLUEUS", lines: ["northern"] }] },
  { id: "940GZZLUOXC", name: "Oxford Circus", zones: "1", stops: [{ id: "940GZZLUOXC", lines: ["central"] }] },
  { id: "940GZZLURBG", name: "Redbridge", zones: "4", stops: [{ id: "940GZZLURBG", lines: ["central"] }] },
  { id: "940GZZDLSIT", name: "Euston", zones: "1", stops: [{ id: "940GZZDLSIT", lines: ["dlr"] }] },
];

test("a station on both networks appears once, with its TfL id", () => {
  const list = combineStations(rail, tfl);
  const euston = list.filter((s) => s.code === "EUS");
  assert.equal(euston.length, 1);
  assert.equal(euston[0].tflId, "HUBEUS");
  assert.equal(euston[0].name, "London Euston"); // keeps National Rail's name
});

test("a rail-only station is left alone", () => {
  const brighton = combineStations(rail, tfl).find((s) => s.code === "BTN");
  assert.deepEqual(brighton, { name: "Brighton", code: "BTN" });
});

test("a Tube-only station is added, using its TfL id as the code", () => {
  const oxford = combineStations(rail, tfl).find((s) => s.name === "Oxford Circus");
  assert.deepEqual(oxford, { name: "Oxford Circus", code: "940GZZLUOXC", tflId: "940GZZLUOXC" });
  assert.equal(isRailCode(oxford!.code), false);
});

test("a Tube station sharing a name with a rail station gets a label", () => {
  const list = combineStations(rail, tfl);
  assert.ok(list.some((s) => s.name === "Redbridge")); // National Rail's, untouched
  assert.ok(list.some((s) => s.name === "Redbridge (Underground)" && s.code === "940GZZLURBG"));
});

test("the 'London ' prefix counts as the same name", () => {
  // TfL's DLR "Euston" clashes with National Rail's "London Euston"
  const list = combineStations(rail, tfl);
  assert.ok(list.some((s) => s.name === "Euston (TfL)" && s.code === "940GZZDLSIT"));
});

test("nothing is lost or duplicated", () => {
  const list = combineStations(rail, tfl);
  assert.equal(list.length, 3 + 3); // 3 rail + 3 TfL-only (Euston hub merged into rail)
  assert.equal(new Set(list.map((s) => s.code)).size, list.length);
});

test("isRailCode tells National Rail codes from TfL ids", () => {
  assert.equal(isRailCode("EUS"), true);
  assert.equal(isRailCode("HUBEUS"), false);
  assert.equal(isRailCode("eus"), false);
  assert.equal(isRailCode(""), false);
});
