'use client'

import { useState } from "react";
import { Info } from "lucide-react";
import { lineForRow } from "@/lib/lines";
import type { Notice } from "@/lib/notices";
import type { LineStatusRow } from "@/lib/tfl-status";
import ExternalLink from "./ExternalLink";
import LineBadge from "./LineBadge";
import { StatusIcon, TONE_TEXT } from "./status-ui";

// How many to show before "Show all": enough to see, without pushing the trains away
const PREVIEW = 2;

type Props = {
  notices: Notice[];
  lineProblems: LineStatusRow[];
};

// What's wrong at this station: disrupted lines first, then the station's own notices.
const StationNotices = ({ notices, lineProblems }: Props) => {
  const [showAll, setShowAll] = useState(false);

  const total = lineProblems.length + notices.length;
  if (total === 0) return null;

  const lines = showAll ? lineProblems : lineProblems.slice(0, PREVIEW);
  const messages = showAll ? notices : notices.slice(0, PREVIEW - lines.length);

  return (
    <section
      aria-label="Disruption and station notices"
      className="mb-4 overflow-hidden rounded-xl border border-amber-200 bg-amber-50"
    >
      <ul className="divide-y divide-amber-200/70">
        {lines.map((problem) => {
          const line = lineForRow({ lineId: problem.id });
          return (
            <li key={problem.id} className="px-4 py-3">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                {line && <LineBadge line={line} />}
                <span className={`flex items-center gap-1.5 ${TONE_TEXT[problem.tone]}`}>
                  <StatusIcon tone={problem.tone} className="size-4" />
                  {problem.label}
                </span>
              </p>
              {problem.reasons.map((reason) => (
                <p key={reason} className={`mt-1.5 text-sm text-zinc-700 ${showAll ? "" : "line-clamp-2"}`}>
                  {reason}
                </p>
              ))}
            </li>
          );
        })}

        {messages.map((notice) => (
          <li key={notice.text} className="flex gap-2.5 px-4 py-3">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <div className="min-w-0 text-sm text-zinc-700">
              <p className={showAll ? "" : "line-clamp-2"}>{notice.text}</p>
              {notice.url && <ExternalLink href={notice.url}>More details</ExternalLink>}
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        aria-expanded={showAll}
        onClick={() => setShowAll((all) => !all)}
        className="w-full cursor-pointer border-t border-amber-200 px-4 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
      >
        {showAll ? "Show less" : `Read all ${total === 1 ? "of this notice" : `${total} notices`}`}
      </button>
    </section>
  );
};

export default StationNotices;
