import type { CSSProperties } from "react";
import { textColorFor, type LineStyle } from "@/lib/lines";

// The coloured label for a LINE, like Mildmay or Elizabeth line. Two looks:
//   tube        solid colour, e.g. [ Bakerloo ] [ Elizabeth line ]
//   overground  colour with a white inner line, like the tube map
const LineBadge = ({ line }: { line: LineStyle }) => {
  const base = "inline-flex max-w-full items-center rounded px-2 py-0.5 text-xs font-semibold";

  const style: CSSProperties =
    line.kind === "overground"
      ? {
          backgroundColor: line.color,
          color: textColorFor(line.color),
          // white border inside, colour ring outside = the "double line" look
          border: "2px solid #FFFFFF",
          boxShadow: `0 0 0 1.5px ${line.color}`,
        }
      : { backgroundColor: line.color, color: textColorFor(line.color) };

  return (
    <span className={base} style={style} title={line.name}>
      <span className="truncate">{line.name}</span>
    </span>
  );
};

export default LineBadge;
