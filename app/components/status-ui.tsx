import type { CSSProperties } from "react";
import { Ban, CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { textColorFor, type LineStyle } from "@/lib/lines";
import type { StatusTone } from "@/lib/tfl-status";

// Small pieces shared by the full status list (live-times page) and the
// little status strip on the home page.

// Colour is never the only signal: each tone also has its own icon and its own words.
export const TONE_TEXT: Record<StatusTone, string> = {
  good: "text-green-700",
  minor: "text-amber-700",
  severe: "text-red-700",
  closed: "text-zinc-900",
};

const TONE_ICON = {
  good: CircleCheck,
  minor: TriangleAlert,
  severe: CircleAlert,
  closed: Ban,
};

export const StatusIcon = ({ tone, className }: { tone: StatusTone; className?: string }) => {
  const Icon = TONE_ICON[tone];
  return <Icon aria-hidden="true" className={className} />;
};

// The line's colour block. Overground lines get the white inner line, like the tube map.
// A line we have no colour for yet falls back to grey rather than disappearing.
export function swatchStyle(line: LineStyle | null): CSSProperties {
  const color = line?.color ?? "#71717A";
  const base: CSSProperties = { backgroundColor: color, color: textColorFor(color) };
  return line?.kind === "overground"
    ? { ...base, boxShadow: `inset 0 0 0 2px ${color}, inset 0 0 0 4px #FFFFFF` }
    : base;
}
