'use client'

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { lineForRow } from "@/lib/lines";
import { useBoard } from "@/lib/use-board";
import {
  GROUP_LABELS,
  GROUP_ORDER,
  type LineStatusBoard,
  type LineStatusRow,
  type StatusTone,
} from "@/lib/tfl-status";
import ExternalLink from "./ExternalLink";
import { StatusIcon, swatchStyle, TONE_TEXT } from "./status-ui";

// The summary card at the top, by the worst thing happening anywhere
const SUMMARY_STYLE: Record<StatusTone, string> = {
  good: "bg-green-50 text-green-800",
  minor: "bg-amber-50 text-amber-800",
  severe: "bg-red-50 text-red-800",
  closed: "bg-zinc-100 text-zinc-900",
};

// Every Tube, Elizabeth line, Overground, DLR and tram line, and whether it's running
// properly. Styled after the TfL Go app: a coloured line name on the left, the status on
// the right, and a tap on a disrupted line opens TfL's explanation.
const LineStatus = () => {
  const [attempt, setAttempt] = useState(0); // bump to force a reload ("Try again")
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [openIds, setOpenIds] = useState<string[]>([]);

  const { data, error } = useBoard<LineStatusBoard>("/api/line-status", attempt);

  const lines = data?.lines ?? [];
  const issues = lines.filter((line) => line.tone !== "good");
  const shown = onlyIssues ? issues : lines;
  // The summary only needs three moods: all fine, some small problems, something serious.
  // (A planned closure on one line shouldn't hide severe delays on another.)
  const worst: StatusTone =
    issues.length === 0
      ? "good"
      : issues.some((line) => line.tone === "severe" || line.tone === "closed")
        ? "severe"
        : "minor";

  const toggle = (id: string) =>
    setOpenIds((open) => (open.includes(id) ? open.filter((openId) => openId !== id) : [...open, id]));

  return (
    // The page heading and the tabs come from app/live-times/page.tsx
    <section aria-labelledby="line-status-heading">
      <h2 id="line-status-heading" className="sr-only">
        Line status
      </h2>
      <div>

        {error && !data ? (
          <div className="mt-6 rounded-xl border border-dashed border-zinc-300 p-8 text-center">
            <p className="font-medium">Line status is unavailable</p>
            <p className="mt-1 text-sm text-zinc-500">{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-4 cursor-pointer rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-red-700"
            >
              Try again
            </button>
          </div>
        ) : !data ? (
          <div className="mt-6 space-y-2" role="status" aria-busy="true">
            <span className="sr-only">Loading line status</span>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-lg bg-zinc-100" />
            ))}
          </div>
        ) : (
          <>
            {/* aria-live: a screen reader announces it when a refresh changes the answer */}
            <div
              aria-live="polite"
              className={`mt-6 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${SUMMARY_STYLE[worst]}`}
            >
              <StatusIcon tone={worst} className="size-5 shrink-0" />
              {issues.length === 0
                ? "Good service on all lines"
                : `${issues.length} of ${lines.length} lines ${issues.length === 1 ? "has" : "have"} disruption`}
            </div>

            {error && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Couldn&apos;t refresh just now, so this is the last update we got.
              </p>
            )}

            <div
              role="group"
              aria-label="Which lines to show"
              className="mt-4 inline-flex rounded-lg bg-zinc-100 p-1 text-sm font-medium"
            >
              {(
                [
                  [false, "All lines"],
                  [true, `Disruptions (${issues.length})`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={onlyIssues === value}
                  onClick={() => setOnlyIssues(value)}
                  className={`rounded-md px-3.5 py-1.5 transition ${
                    onlyIssues === value
                      ? "bg-white text-zinc-900 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {shown.length === 0 ? (
              <p className="mt-8 text-center text-sm text-zinc-500">No disruptions right now.</p>
            ) : (
              GROUP_ORDER.map((group) => {
                const rows = shown.filter((line) => line.group === group);
                if (rows.length === 0) return null;

                return (
                  <div key={group} className="mt-8">
                    <h3
                      id={`group-${group}`}
                      className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-500"
                    >
                      {GROUP_LABELS[group]}
                    </h3>
                    <ul aria-labelledby={`group-${group}`} className="space-y-2">
                      {rows.map((line) => (
                        <StatusRow
                          key={line.id}
                          line={line}
                          open={openIds.includes(line.id)}
                          onToggle={() => toggle(line.id)}
                        />
                      ))}
                    </ul>
                  </div>
                );
              })
            )}

            <p className="mt-8 text-xs text-zinc-400">
              Powered by{" "}
              <ExternalLink href="https://tfl.gov.uk/info-for/open-data-users/">
                TfL Open Data
              </ExternalLink>
              . Updates about once a minute.
            </p>
          </>
        )}
      </div>
    </section>
  );
};

const StatusRow = ({
  line,
  open,
  onToggle,
}: {
  line: LineStatusRow;
  open: boolean;
  onToggle: () => void;
}) => {
  const hasReasons = line.reasons.length > 0;
  const panelId = `status-${line.id}`;

  const content = (
    <>
      <span
        className="flex w-32 shrink-0 items-center px-3 py-3 text-sm font-semibold sm:w-56 sm:px-4"
        style={swatchStyle(lineForRow({ lineId: line.id }))}
      >
        {line.name}
      </span>
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <span className={`flex items-center gap-2 whitespace-nowrap text-sm font-medium ${TONE_TEXT[line.tone]}`}>
          <StatusIcon tone={line.tone} className="size-5 shrink-0" />
          {line.label}
        </span>
        {hasReasons && (
          <ChevronDown
            aria-hidden="true"
            className={`size-4 shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}
          />
        )}
      </span>
    </>
  );

  return (
    <li className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
      {hasReasons ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full cursor-pointer items-stretch text-left transition hover:bg-zinc-50"
        >
          {content}
        </button>
      ) : (
        <div className="flex items-stretch">{content}</div>
      )}

      {hasReasons && open && (
        <div id={panelId} className="space-y-2 border-t border-zinc-100 bg-zinc-50 px-4 py-3">
          {line.reasons.map((reason) => (
            <p key={reason} className="text-sm leading-relaxed text-zinc-700">
              {reason}
            </p>
          ))}
        </div>
      )}
    </li>
  );
};

export default LineStatus;
