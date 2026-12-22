'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isRailCode, type LiveStation } from "@/lib/live-stations";
import { useStations } from "@/lib/use-stations";
import { useBoard } from "@/lib/use-board";
import type { BoardMode, Departure } from "@/lib/departures";
import type { Board } from "@/lib/rail-data";
import { lineForRow, type LineStyle } from "@/lib/lines";
import StationInput from "./StationInput";
import ExternalLink from "./ExternalLink";
import LineBadge from "./LineBadge";
import OperatorBadge from "./OperatorBadge";
import PlatformBadge from "./PlatformBadge";
import StationNotices from "./StationNotices";
import type { LineStatusRow } from "@/lib/tfl-status";

type Props = {
  initialStationCode?: string;
};

// "rail" = National Rail's board, "tfl" = TfL's (Tube, DLR, Overground, Elizabeth line)
type Source = "rail" | "tfl";
// What both of our API routes send back. The optional extras are only set by the TfL one.
type LoadedBoard = Board & {
  incomplete?: boolean;
  lineProblems?: LineStatusRow[];
  checksFailed?: boolean;
};

const STORAGE_KEY = "railline:live-board";
// National Rail codes are 3 letters; TfL-only stations use longer ids like "940GZZLUOXC"
const CODE_FORMAT = /^[A-Z0-9]{3,16}$/;
const TFL_CREDIT_URL = "https://tfl.gov.uk/info-for/open-data-users/";

// One grid shared by the header and every row so the columns line up.
// Phone:   time | destination (+ line and operator underneath) | platform | status
// Desktop: time | destination | platform | line | operator | status
// The Line and Operator columns only appear when at least one row has something to show.
// (Tailwind only finds class names written out in full, so all four layouts are listed.)
const GRID_BASE = "grid items-center gap-2 grid-cols-[48px_1fr_40px_auto] sm:gap-3";
const GRID = {
  both: `${GRID_BASE} sm:grid-cols-[64px_1fr_48px_120px_170px_96px]`,
  lineOnly: `${GRID_BASE} sm:grid-cols-[64px_1fr_48px_120px_96px]`,
  operatorOnly: `${GRID_BASE} sm:grid-cols-[64px_1fr_48px_170px_96px]`,
  neither: `${GRID_BASE} sm:grid-cols-[64px_1fr_48px_96px]`,
};

// The line carries the colour; the operator tag is only worth showing when it adds
// something: Overground (orange), or a train we couldn't give a line.
// (Elizabeth line / Tube / DLR as the operator would just repeat the line.)
function showsOperator(line: LineStyle | null): boolean {
  return !line || line.kind === "overground";
}

const statusColor: Record<Departure["status"], string> = {
  "On time": "text-green-600",
  Delayed: "text-amber-600",
  Cancelled: "text-red-600",
  "No report": "text-zinc-500",
};

// TfL gives "due at 17:22", not "on time / delayed", so the board shows a countdown
function dueLabel(dueAt: string, now: number): string {
  const minutes = Math.floor((Date.parse(dueAt) - now) / 60_000);
  return minutes < 1 ? "Due" : `${minutes} min`;
}

// "17:22:05" in London time, from an ISO timestamp that is in UTC (TfL's)
function londonTime(iso: string | null | undefined): string | undefined {
  if (!iso || Number.isNaN(Date.parse(iso))) return undefined;
  return new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Europe/London" });
}

const LiveBoard = ({ initialStationCode }: Props) => {
  const router = useRouter();

  // The board only ever needs the station CODE: "BTN", or a TfL id for Tube-only stations.
  const [stationCode, setStationCode] = useState(initialStationCode?.toUpperCase() ?? "");
  // What the user is typing in the box. null means "show the chosen station's name".
  const [query, setQuery] = useState<string | null>(null);
  const [mode, setMode] = useState<BoardMode>("departures");
  // Which network to show at a station that has both (Euston, Highbury & Islington...)
  const [source, setSource] = useState<Source>("rail");
  const [attempt, setAttempt] = useState(0); // bump to force a reload ("Try again")
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Loaded straight away here, so a code from the URL can be shown as a name and
  // we know whether TfL runs trains at this station
  const { stations } = useStations(true, "live");
  const live: LiveStation | undefined = stations?.find((s) => s.code === stationCode);

  const hasRail = isRailCode(stationCode);
  const tflId = live?.tflId;
  const hasBoth = hasRail && !!tflId;
  // At a station with only one network there's nothing to choose
  const activeSource: Source = hasBoth ? source : tflId ? "tfl" : "rail";

  // Runs once when the page opens: bring back what the user last looked at.
  // This has to be an effect, not the useState starting value, because the
  // server can't see localStorage and the two renders would disagree.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");

      // A station in the URL wins over the remembered one
      if (!initialStationCode && CODE_FORMAT.test(saved?.stationCode ?? "")) {
        setStationCode(saved.stationCode);
      }
      if (saved?.mode === "departures" || saved?.mode === "arrivals") {
        setMode(saved.mode);
      }
      if (saved?.source === "rail" || saved?.source === "tfl") {
        setSource(saved.source);
      }
    } catch {
      // storage blocked or corrupted: just start fresh
    }
    setReady(true);
  }, []);

  // Remember the current choice for next time. This waits until the restore
  // above has finished, or it would overwrite the saved choice with the
  // starting values before they've been read.
  useEffect(() => {
    if (!ready || !stationCode) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ stationCode, mode, source }));
    } catch {
      // storage blocked: nothing to do
    }
  }, [ready, stationCode, mode, source]);

  // Fetch only the board being shown: National Rail's, or TfL's. Each is reloaded
  // every 30 seconds by the hook. One National Rail response holds both Departures
  // and Arrivals, so switching between them doesn't need another request.
  const railUrl = hasRail && activeSource === "rail" ? `/api/board?station=${stationCode}` : null;
  const tflUrl = tflId && activeSource === "tfl" ? `/api/tube?station=${tflId}` : null;
  const rail = useBoard<LoadedBoard>(railUrl, attempt);
  const tfl = useBoard<LoadedBoard>(tflUrl, attempt);
  const current = activeSource === "tfl" ? tfl : rail;
  const data = current.data;

  // A code that is neither a rail code nor in the Tube list (a mistyped link)
  const unknownStation = !!stations && !live && !hasRail;
  const loadError = unknownStation ? "We couldn't find that station." : current.error;

  // The countdowns ("3 min") need the current time, so tick every 15 seconds.
  // It always runs, so `now` is never more than 15 seconds old when you switch tabs.
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(interval);
  }, []);

  const stationName = live?.name ?? data?.stationName ?? "";

  const handleSelect = (station: LiveStation) => {
    setStationCode(station.code);
    setQuery(null);
    router.replace(`/live-times?station=${station.code}`);
  };

  const allRows = data
    ? activeSource === "tfl" || mode === "departures"
      ? data.departures
      : data.arrivals
    : null;
  // Between refreshes a Tube train can leave; hide it a minute after it was due
  const rows =
    allRows && activeSource === "tfl"
      ? allRows.filter((row) => !row.dueAt || Date.parse(row.dueAt) > now - 60_000)
      : allRows;

  const showLineColumn = !!rows?.some((row) => lineForRow(row));
  const showOperatorColumn = !rows || rows.some((row) => showsOperator(lineForRow(row)));
  const rowGrid =
    GRID[showLineColumn ? (showOperatorColumn ? "both" : "lineOnly") : showOperatorColumn ? "operatorOnly" : "neither"];
  // National Rail's own digits are already UK time: "03:06:07" from "2026-11-26T03:06:07.55+00:00"
  const updatedAt =
    activeSource === "tfl"
      ? londonTime(data?.generatedAt)
      : data?.generatedAt?.match(/T(\d{2}:\d{2}:\d{2})/)?.[1];

  return (
    // The page around this (heading, tabs, <main>) lives in app/live-times/page.tsx
    <div>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <StationInput
          label="Station"
          placeholder="Search for a station"
          value={query ?? stationName}
          onChange={setQuery}
          onSelect={handleSelect}
          onBlur={() => setQuery(null)}
          kind="live"
        />

        {/* Departures / Arrivals only exist for National Rail: TfL just shows what's due next */}
        {activeSource === "rail" && (
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setMode("departures")}
              className={`rounded-lg px-4 py-3.5 text-sm font-medium transition ${
                mode === "departures"
                  ? "bg-red-600 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              Departures
            </button>
            <button
              type="button"
              onClick={() => setMode("arrivals")}
              className={`rounded-lg px-4 py-3.5 text-sm font-medium transition ${
                mode === "arrivals"
                  ? "bg-red-600 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              Arrivals
            </button>
          </div>
        )}
      </div>

      {/* Only at stations where both National Rail and TfL run trains */}
      {hasBoth && (
        <div
          role="group"
          aria-label="Which trains to show"
          className="mt-4 inline-flex rounded-lg bg-zinc-100 p-1 text-sm font-medium"
        >
          {(
            [
              ["rail", "National Rail"],
              ["tfl", "Tube & Overground"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeSource === key}
              onClick={() => setSource(key)}
              className={`rounded-md px-3.5 py-1.5 transition ${
                activeSource === key
                  ? "bg-white text-zinc-900 shadow-sm"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {ready && !stationCode && (
        <p className="mt-16 text-center text-sm text-zinc-500">
          Pick a station above to see its board.
        </p>
      )}

      {stationCode && (
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between text-xs text-zinc-500">
            <span>
              {stationName || stationCode} ·{" "}
              {activeSource === "tfl"
                ? "Next trains"
                : mode === "departures"
                  ? "Departures"
                  : "Arrivals"}
            </span>
            {updatedAt && <span>Updated {updatedAt}</span>}
          </div>

          {/* We have an older board but the latest refresh failed */}
          {loadError && data && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Couldn&apos;t refresh just now, so this is the last update we got.
            </p>
          )}

          {/* One of the station's TfL stops didn't load, so some trains may be missing */}
          {data?.incomplete && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Some services couldn&apos;t be loaded right now, so this list may be missing trains.
            </p>
          )}

          {/* We couldn't ask about cancellations: say so, rather than look problem-free */}
          {data?.checksFailed && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              We couldn&apos;t check every cancellation or station notice just now.
            </p>
          )}

          {/* key: start collapsed again for each station and network */}
          {data && (
            <StationNotices
              key={`${stationCode}-${activeSource}`}
              notices={data.notices ?? []}
              lineProblems={data.lineProblems ?? []}
            />
          )}

          {loadError && !data ? (
            <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center">
              <p className="font-medium">Live times are unavailable</p>
              <p className="mt-1 text-sm text-zinc-500">{loadError}</p>
              {!unknownStation && (
                <button
                  type="button"
                  onClick={() => setAttempt((n) => n + 1)}
                  className="mt-4 cursor-pointer rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
                >
                  Try again
                </button>
              )}
            </div>
          ) : !rows ? (
            <div
              className="overflow-hidden rounded-xl border border-zinc-200"
              role="status"
              aria-busy="true"
            >
              <span className="sr-only">Loading live times</span>
              <div className="h-10 bg-zinc-900" />
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="border-t border-zinc-100 px-4 py-3">
                  <div className="h-5 animate-pulse rounded bg-zinc-100" />
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-zinc-200">
              <div
                className={`${rowGrid} bg-zinc-900 px-4 py-2.5 text-xs font-semibold uppercase text-zinc-300`}
              >
                <span>Time</span>
                <span>{activeSource === "tfl" || mode === "departures" ? "Destination" : "From"}</span>
                <span className="text-center">Plat.</span>
                {showLineColumn && <span className="hidden sm:block">Line</span>}
                {showOperatorColumn && <span className="hidden sm:block">Operator</span>}
                <span className="text-right">{activeSource === "tfl" ? "Due" : "Status"}</span>
              </div>

              {rows.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-zinc-500">
                  {activeSource === "tfl"
                    ? "No trains due right now."
                    : `No ${mode} in the next 2 hours.`}
                </p>
              )}

              {rows.map((row) => {
                const line = lineForRow(row);
                const showOperator = showsOperator(line);
                return (
                  <div
                    key={row.id}
                    className={`${rowGrid} border-t border-zinc-100 px-4 py-3 text-sm`}
                  >
                    <span
                      className={`font-semibold tabular-nums ${row.status === "Cancelled" ? "text-zinc-400 line-through" : ""}`}
                    >
                      {row.scheduled}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium">{row.destination}</span>
                      {row.reason && (
                        <span
                          className={`mt-0.5 block text-xs leading-snug ${row.status === "Cancelled" ? "text-red-700" : "text-amber-700"}`}
                        >
                          {row.reason}
                        </span>
                      )}
                      {/* phone only: line and operator sit under the destination */}
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:hidden">
                        {line && <LineBadge line={line} />}
                        {showOperator && <OperatorBadge code={row.operatorCode} name={row.operator} />}
                      </span>
                    </span>
                    <span className="flex justify-center">
                      <PlatformBadge platform={row.platform} isBus={row.isBus} />
                    </span>
                    {showLineColumn && (
                      <span className="hidden min-w-0 sm:block">{line && <LineBadge line={line} />}</span>
                    )}
                    {showOperatorColumn && (
                      <span className="hidden min-w-0 sm:block">
                        {showOperator && <OperatorBadge code={row.operatorCode} name={row.operator} />}
                      </span>
                    )}
                    {row.dueAt ? (
                      <span className="text-right text-xs font-semibold tabular-nums text-zinc-900 sm:text-sm">
                        {dueLabel(row.dueAt, now)}
                      </span>
                    ) : (
                      <span className={`text-right text-xs font-semibold sm:text-sm ${statusColor[row.status]}`}>
                        {row.status === "Delayed" && row.expected
                          ? `Exp ${row.expected}`
                          : row.status}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-4 text-xs text-zinc-500">
            {activeSource === "tfl" ? (
              <>
                Powered by{" "}
                <ExternalLink href={TFL_CREDIT_URL}>TfL Open Data</ExternalLink>.
              </>
            ) : (
              <>
                Live train data provided by{" "}
                <ExternalLink href="https://www.nationalrail.co.uk/">National Rail</ExternalLink>.
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
};

export default LiveBoard;
