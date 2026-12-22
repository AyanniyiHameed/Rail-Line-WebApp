// Run with: npm test
// The samples are trimmed copies of real National Rail and TfL answers.

import { test } from "node:test";
import assert from "node:assert/strict";

import { nationalRailNotices, tflStationNotices } from "./notices";
import { buildBoard } from "./rail-data";
import { buildTflBoard, type LineService, type RawPrediction } from "./tfl-data";

test("nationalRailNotices: keeps the words, drops the HTML, turns the link into ours", () => {
  const [notice] = nationalRailNotices([
    {
      Value:
        '<p>Trains between Selby and Hull may be delayed or&nbsp;revised. More details can be found in the Disruptions area of the <a href="https://www.nationalrail.co.uk/disruptions/howden/">National Rail website</a>.</p>',
    },
  ]);
  assert.equal(notice.text, "Trains between Selby and Hull may be delayed or revised.");
  assert.equal(notice.url, "https://www.nationalrail.co.uk/disruptions/howden/");
});

test("nationalRailNotices: never links anywhere except National Rail", () => {
  for (const href of ["https://example.com/x", "javascript:alert(1)", "https://nationalrail.co.uk.evil.test/"]) {
    const [notice] = nationalRailNotices([{ Value: `Lift broken. <a href="${href}">Read</a>` }]);
    assert.equal(notice.url, undefined);
    assert.equal(notice.text, "Lift broken. Read");
  }
});

test("nationalRailNotices: nothing to say gives an empty list", () => {
  assert.deepEqual(nationalRailNotices(undefined), []);
  assert.deepEqual(nationalRailNotices([{ Value: "<p> </p>" }]), []);
});

test("buildBoard: cancelled and late trains carry their reason, on-time ones don't", () => {
  const { departures } = buildBoard({
    generatedAt: "2026-12-22T18:00:00+00:00",
    trainServices: [
      { std: "18:05", etd: "Cancelled", isCancelled: true, cancelReason: "A shortage of train drivers", serviceID: "a" },
      { std: "18:10", etd: "18:18", delayReason: "A fault on this train", serviceID: "b" },
      { std: "18:15", etd: "On time", delayReason: "Left over from earlier", serviceID: "c" },
    ],
  });
  assert.deepEqual(
    departures.map((row) => row.reason),
    ["A shortage of train drivers", "A fault on this train", undefined],
  );
});

test("tflStationNotices: only this station's current notices, once each", () => {
  const now = Date.parse("2026-12-22T12:00:00Z");
  const current = { fromDate: "2026-12-01T00:00:00Z", toDate: "2027-01-01T00:00:00Z" };

  const notices = tflStationNotices(
    [
      { atcoCode: "940GZZLUCWR", description: "CANADA WATER STATION: No step-free access.", ...current },
      { stationAtcoCode: "940GZZLUCWR", description: "CANADA WATER STATION: No step-free access.", ...current },
      { atcoCode: "940GZZLUOXC", description: "Another station", ...current },
      { atcoCode: "940GZZLUCWR", description: "Not yet", fromDate: "2027-02-01T00:00:00Z" },
      { atcoCode: "940GZZLUCWR", description: "Over", toDate: "2026-12-01T00:00:00Z" },
    ],
    ["940GZZLUCWR"],
    now,
  );

  assert.deepEqual(notices, [{ text: "No step-free access." }]);
});

const now = Date.parse("2026-12-22T18:00:00Z");

const cancelled: LineService = {
  lineId: "mildmay",
  service: {
    naptanId: "910GHGHI",
    destinationNaptanId: "910GSTFD",
    destinationName: "Stratford (London) Rail Station",
    platformName: "Platform 8",
    scheduledTimeOfDeparture: "2026-12-22T18:10:00Z",
    departureStatus: "Cancelled",
    cause: "This service has been cancelled because of trespassers on the railway",
  },
};

const prediction: RawPrediction = {
  id: "1",
  naptanId: "910GHGHI",
  lineId: "mildmay",
  modeName: "overground",
  destinationName: "Stratford (London) Rail Station",
  platformName: "Platform 8",
  expectedArrival: "2026-12-22T18:20:00Z",
};

test("buildTflBoard: a cancelled train appears in time order, with its reason and no countdown", () => {
  const { departures } = buildTflBoard([prediction], "Highbury & Islington", false, [cancelled], now);

  assert.deepEqual(
    departures.map((row) => [row.scheduled, row.status, row.dueAt === undefined]),
    [
      ["18:10", "Cancelled", true],
      ["18:20", "No report", false],
    ],
  );
  assert.match(departures[0].reason ?? "", /trespassers/);
});

test("buildTflBoard: skips repeats, old cancellations and trains terminating here", () => {
  const variant = (changes: Partial<LineService["service"]>): LineService => ({
    lineId: "mildmay",
    service: { ...cancelled.service, ...changes },
  });

  const { departures } = buildTflBoard(
    [],
    "x",
    false,
    [
      cancelled,
      cancelled,
      variant({ scheduledTimeOfDeparture: "2026-12-22T17:30:00Z" }),
      variant({ scheduledTimeOfDeparture: "2026-12-22T18:30:00Z", destinationNaptanId: "910GHGHI" }),
    ],
    now,
  );

  assert.equal(departures.length, 1);
});

test("buildTflBoard: a late train gets the reason from the matching timetabled service", () => {
  const late: LineService = {
    lineId: "mildmay",
    service: {
      ...cancelled.service,
      departureStatus: "Delayed",
      cause: "This service has been delayed by a signal fault",
      scheduledTimeOfDeparture: "2026-12-22T18:14:00Z",
      estimatedTimeOfDeparture: "2026-12-22T18:20:30Z",
    },
  };

  const [row] = buildTflBoard([prediction], "x", false, [late], now).departures;
  assert.match(row.reason ?? "", /signal fault/);

  // A different line must not borrow it
  const [other] = buildTflBoard([{ ...prediction, lineId: "windrush" }], "x", false, [late], now).departures;
  assert.equal(other.reason, undefined);
});

test("buildTflBoard: one train listed twice becomes one row that keeps its platform", () => {
  const unknown = { ...prediction, id: "2", platformName: "Platform Unknown", expectedArrival: "2026-12-22T18:20:01Z" };
  const { departures } = buildTflBoard([unknown, prediction], "x", false, [], now);
  assert.equal(departures.length, 1);
  assert.equal(departures[0].platform, "8");

  // Two named platforms really are two trains
  const other = { ...prediction, id: "3", platformName: "Platform 7" };
  assert.equal(buildTflBoard([prediction, other], "x", false, [], now).departures.length, 2);
});

test("buildTflBoard: a cancellation reported by two stops is listed once", () => {
  const secondStop = { ...cancelled, service: { ...cancelled.service, naptanId: "910GOTHER" } };
  assert.equal(buildTflBoard([], "x", false, [cancelled, secondStop], now).departures.length, 1);
});
