'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Station } from "@/lib/stations";
import { useStations } from "@/lib/use-stations";
import type { BoardMode, Departure } from "@/lib/departures";
import type { Board } from "@/lib/rail-data";
import StationInput from "./StationInput";
import ExternalLink from "./ExternalLink";

type Props = {
  initialStationCode?: string;
};

const REFRESH_MS = 30_000;
const STORAGE_KEY = "railline:live-board";
const GENERIC_ERROR = "Live times are unavailable right now. Please try again in a moment.";
const CRS_FORMAT = /^[A-Z]{3}$/;

const statusColor: Record<Departure["status"], string> = {
  "On time": "text-green-600",
  Delayed: "text-amber-600",
  Cancelled: "text-red-600",
  "No report": "text-zinc-500",
};

const LiveBoard = ({ initialStationCode }: Props) => {
  const router = useRouter();

  // The board only ever needs the station CODE (like "BTN").
  const [stationCode, setStationCode] = useState(initialStationCode?.toUpperCase() ?? "");
  // What the user is typing in the box. null means "show the chosen station's name".
  const [query, setQuery] = useState<string | null>(null);
  const [mode, setMode] = useState<BoardMode>("departures");
  const [data, setData] = useState<Board | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0); // bump to force a reload ("Try again")
  const [ready, setReady] = useState(false);

  // Loaded straight away here, so a code from the URL can be shown as a name
  const { stations } = useStations(true);
  const knownName = stations?.find((s) => s.code === stationCode)?.name;
  const stationName = knownName ?? data?.stationName ?? "";

  // Runs once when the page opens: bring back what the user last looked at.
  // This has to be an effect, not the useState starting value, because the
  // server can't see localStorage and the two renders would disagree.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");

      // A station in the URL wins over the remembered one
      if (!initialStationCode && CRS_FORMAT.test(saved?.stationCode ?? "")) {
        setStationCode(saved.stationCode);
      }
      if (saved?.mode === "departures" || saved?.mode === "arrivals") {
        setMode(saved.mode);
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
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ stationCode, mode }));
    } catch {
      // storage blocked: nothing to do
    }
  }, [ready, stationCode, mode]);

  // Fetch the real board from our own /api/board route, then again every
  // REFRESH_MS. One response holds both tabs, so switching between Departures
  // and Arrivals doesn't need another request.
  useEffect(() => {
    setData(null);
    setLoadError(null);
    if (!stationCode) return;

    const controller = new AbortController();

    const load = async () => {
      try {
        const response = await fetch(`/api/board?station=${stationCode}`, {
          signal: controller.signal,
        });

        let body: { error?: string } | null = null;
        try {
          body = await response.json();
        } catch {
          // not JSON: handled below
        }

        if (!response.ok || !body) {
          setLoadError(body?.error ?? GENERIC_ERROR);
          return;
        }

        setData(body as Board);
        setLoadError(null);
      } catch {
        // an aborted request means we left this station on purpose: ignore it
        if (!controller.signal.aborted) setLoadError(GENERIC_ERROR);
      }
    };

    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [stationCode, attempt]);

  const handleSelect = (station: Station) => {
    setStationCode(station.code);
    setQuery(null);
    router.replace(`/live-times?station=${station.code}`);
  };

  const rows = data ? (mode === "departures" ? data.departures : data.arrivals) : null;
  // "03:06:07" from "2026-11-26T03:06:07.55+00:00" (National Rail's own UK clock)
  const updatedAt = data?.generatedAt?.match(/T(\d{2}:\d{2}:\d{2})/)?.[1];

  return (
    <main className="mx-auto max-w-3xl px-6 pb-20 pt-10 sm:pt-16">
      <h1 className="text-2xl font-semibold tracking-tight">Live Train Times</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Departures and arrivals for any UK station.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-[1fr_auto]">
        <StationInput
          label="Station"
          placeholder="Search for a station"
          value={query ?? stationName}
          onChange={setQuery}
          onSelect={handleSelect}
          onBlur={() => setQuery(null)}
        />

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
      </div>

      {ready && !stationCode && (
        <p className="mt-16 text-center text-sm text-zinc-500">
          Pick a station above to see its board.
        </p>
      )}

      {stationCode && (
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between text-xs text-zinc-500">
            <span>
              {stationName || stationCode} · {mode === "departures" ? "Departures" : "Arrivals"}
            </span>
            {updatedAt && <span>Updated {updatedAt}</span>}
          </div>

          {/* We have an older board but the latest refresh failed */}
          {loadError && data && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Couldn&apos;t refresh just now, so this is the last update we got.
            </p>
          )}

          {loadError && !data ? (
            <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center">
              <p className="font-medium">Live times are unavailable</p>
              <p className="mt-1 text-sm text-zinc-500">{loadError}</p>
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="mt-4 cursor-pointer rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
              >
                Try again
              </button>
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
              <div className="grid grid-cols-[56px_1fr_auto] gap-2 bg-zinc-900 px-4 py-2.5 text-xs font-semibold uppercase text-zinc-300 sm:grid-cols-[70px_1fr_60px_1fr_110px]">
                <span>Time</span>
                <span>{mode === "departures" ? "Destination" : "From"}</span>
                <span className="hidden sm:block">Plat.</span>
                <span className="hidden sm:block">Operator</span>
                <span className="text-right">Status</span>
              </div>

              {rows.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-zinc-500">
                  No {mode} in the next 2 hours.
                </p>
              )}

              {rows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-[56px_1fr_auto] gap-2 border-t border-zinc-100 px-4 py-3 text-sm sm:grid-cols-[70px_1fr_60px_1fr_110px]"
                >
                  <span className="font-semibold">{row.scheduled}</span>
                  <span>
                    {row.destination}
                    {row.isBus && (
                      <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase text-zinc-600">
                        Bus
                      </span>
                    )}
                    {/* phone only: platform + operator go under the destination */}
                    <span className="mt-0.5 block text-xs text-zinc-500 sm:hidden">
                      Platform {row.platform} · {row.operator}
                    </span>
                  </span>
                  <span className="hidden text-zinc-500 sm:block">{row.platform}</span>
                  <span className="hidden text-zinc-500 sm:block">{row.operator}</span>
                  <span className={`text-right font-medium ${statusColor[row.status]}`}>
                    {row.status === "Delayed" && row.expected
                      ? `Exp ${row.expected}`
                      : row.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          <p className="mt-4 text-xs text-zinc-500">
            Live train data provided by{" "}
            <ExternalLink href="https://www.nationalrail.co.uk/">National Rail</ExternalLink>.
          </p>
        </div>
      )}
    </main>
  );
};

export default LiveBoard;
