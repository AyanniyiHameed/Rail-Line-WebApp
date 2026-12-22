// Run with: npm test
// The samples below are trimmed copies of real answers from TfL's line status API.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  buildLineStatus,
  cleanReason,
  sentenceCase,
  toneFor,
  type RawLineStatus,
} from "./tfl-status";

const good = { statusSeverity: 10, statusSeverityDescription: "Good Service" };

const bakerloo: RawLineStatus = {
  id: "bakerloo",
  name: "Bakerloo",
  modeName: "tube",
  // Two statuses for one line, both with the same explanation (that's how TfL sends it)
  lineStatuses: [
    {
      statusSeverity: 6,
      statusSeverityDescription: "Severe Delays",
      reason: "Bakerloo Line: Severe delays between Queen's Park and Harrow & Wealdstone. ",
    },
    {
      statusSeverity: 9,
      statusSeverityDescription: "Minor Delays",
      reason: "Bakerloo Line: Severe delays between Queen's Park and Harrow & Wealdstone. ",
    },
  ],
};

test("toneFor: groups TfL's numbers into four tones", () => {
  assert.equal(toneFor(10), "good");
  assert.equal(toneFor(9), "minor");
  assert.equal(toneFor(6), "severe");
  assert.equal(toneFor(4), "closed");
  assert.equal(toneFor(20), "closed");
});

test("toneFor: a number we don't know is a warning, never 'good'", () => {
  assert.equal(toneFor(99), "minor");
});

test("sentenceCase: 'Severe Delays' -> 'Severe delays'", () => {
  assert.equal(sentenceCase("Severe Delays"), "Severe delays");
  assert.equal(sentenceCase(" GOOD SERVICE "), "Good service");
});

test("cleanReason: drops the line's name, tidies spaces, keeps a capital letter", () => {
  assert.equal(
    cleanReason("Bakerloo Line:  Severe delays   due to a signal failure. ", "Bakerloo"),
    "Severe delays due to a signal failure.",
  );
  assert.equal(cleanReason("Elizabeth line: minor delays", "Elizabeth line"), "Minor delays");
  assert.equal(cleanReason("DLR: Part closure", "DLR"), "Part closure");
});

test("cleanReason: names with & or other symbols don't break it", () => {
  assert.equal(
    cleanReason("Hammersmith & City Line: Minor delays", "Hammersmith & City"),
    "Minor delays",
  );
});

test("cleanReason: only drops the name at the very start", () => {
  assert.equal(
    cleanReason("Replacement buses run between X and Y. Bakerloo Line: ok", "Bakerloo"),
    "Replacement buses run between X and Y. Bakerloo Line: ok",
  );
});

test("buildLineStatus: a line with several statuses shows the worst one", () => {
  const [row] = buildLineStatus([bakerloo]).lines;
  assert.equal(row.tone, "severe");
  assert.equal(row.label, "Severe delays");
});

test("buildLineStatus: the same explanation is only listed once", () => {
  const [row] = buildLineStatus([bakerloo]).lines;
  assert.deepEqual(row.reasons, ["Severe delays between Queen's Park and Harrow & Wealdstone."]);
});

test("buildLineStatus: a good service has no reasons", () => {
  const [row] = buildLineStatus([
    { id: "circle", name: "Circle", modeName: "tube", lineStatuses: [good] },
  ]).lines;
  assert.equal(row.tone, "good");
  assert.equal(row.label, "Good service");
  assert.deepEqual(row.reasons, []);
});

test("buildLineStatus: the reason can come from the disruption when 'reason' is missing", () => {
  const [row] = buildLineStatus([
    {
      id: "district",
      name: "District",
      modeName: "tube",
      lineStatuses: [
        {
          statusSeverity: 6,
          statusSeverityDescription: "Severe Delays",
          disruption: { description: "District Line: Signal failure at Earl's Court." },
        },
      ],
    },
  ]).lines;
  assert.deepEqual(row.reasons, ["Signal failure at Earl's Court."]);
});

test("buildLineStatus: sorted Tube, Elizabeth, Overground, DLR, tram; A-Z inside a group", () => {
  const make = (id: string, name: string, modeName: string): RawLineStatus => ({
    id,
    name,
    modeName,
    lineStatuses: [good],
  });

  const { lines } = buildLineStatus([
    make("tram", "Tram", "tram"),
    make("dlr", "DLR", "dlr"),
    make("windrush", "Windrush", "overground"),
    make("mildmay", "Mildmay", "overground"),
    make("victoria", "Victoria", "tube"),
    make("elizabeth", "Elizabeth line", "elizabeth-line"),
    make("bakerloo", "Bakerloo", "tube"),
  ]);

  assert.deepEqual(
    lines.map((line) => line.id),
    ["bakerloo", "victoria", "elizabeth", "mildmay", "windrush", "dlr", "tram"],
  );
});

test("buildLineStatus: leaves out other transport and lines with no status", () => {
  const { lines } = buildLineStatus([
    { id: "river-tour", name: "Tour", modeName: "river-tour", lineStatuses: [good] },
    { id: "circle", name: "Circle", modeName: "tube", lineStatuses: [] },
    { id: "jubilee", name: "Jubilee", modeName: "tube" },
    { id: "victoria", name: "Victoria", modeName: "tube", lineStatuses: [good] },
  ]);
  assert.deepEqual(
    lines.map((line) => line.id),
    ["victoria"],
  );
});
