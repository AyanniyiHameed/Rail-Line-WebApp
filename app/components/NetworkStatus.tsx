'use client'

import Link from "next/link";
import { lineForRow } from "@/lib/lines";
import { useBoard } from "@/lib/use-board";
import type { LineStatusBoard } from "@/lib/tfl-status";
import { StatusIcon, TONE_TEXT } from "./status-ui";

// A compact "is my line running?" strip for the home page, using the same data as the
// full list on the live-times page. If TfL can't be reached it simply isn't shown:
// an empty box on the home page would look broken, and nobody needs an error here.
const NetworkStatus = () => {
  const { data, error } = useBoard<LineStatusBoard>("/api/line-status", 0);

  if (error && !data) return null;

  const lines = data?.lines ?? [];
  const issues = lines.filter((line) => line.tone !== "good").length;

  return (
    <section className="relative z-10 bg-gray-100 py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-10">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-red-600">Live now</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">
              Is my line running?
            </h2>
            <p className="mt-3 text-base text-gray-600" aria-live="polite">
              {!data
                ? "Checking the network…"
                : issues === 0
                  ? "Good service on every line."
                  : `${issues} of ${lines.length} lines ${issues === 1 ? "has" : "have"} disruption right now.`}
            </p>
          </div>
          <Link
            href="/live-times?view=status"
            className="text-sm font-semibold text-red-600 underline-offset-4 hover:underline"
          >
            See full line status →
          </Link>
        </div>

        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {!data
            ? [0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                <li key={n} className="h-16 animate-pulse rounded-xl bg-white/70" />
              ))
            : lines.map((line) => (
                <li
                  key={line.id}
                  className="flex overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
                >
                  <span
                    aria-hidden="true"
                    className="w-2 shrink-0"
                    style={{ backgroundColor: lineForRow({ lineId: line.id })?.color ?? "#71717A" }}
                  />
                  <div className="min-w-0 px-3 py-3">
                    <p className="truncate text-sm font-semibold text-gray-900">{line.name}</p>
                    <p className={`mt-0.5 flex items-center gap-1.5 text-xs font-medium ${TONE_TEXT[line.tone]}`}>
                      <StatusIcon tone={line.tone} className="size-3.5 shrink-0" />
                      <span className="truncate">{line.label}</span>
                    </p>
                  </div>
                </li>
              ))}
        </ul>
      </div>
    </section>
  );
};

export default NetworkStatus;
