// What each LINE and each OPERATOR looks like on the board.
//
//   Line     = the route name people know: "Mildmay", "Bakerloo", "Elizabeth line"
//   Operator = the company that runs the trains: "London Overground", "Avanti West Coast"
//
// They're separate on purpose (like Google Maps): Mildmay is the line, drawn
// in its own blue, and London Overground is the operator, drawn in orange.
// This is plain data, so it works on the server and in the browser.

export type LineKind =
  | "tube" // solid colour pill (Tube, Elizabeth line, DLR)
  | "overground"; // colour pill with a white inner line, like the tube map

export type LineStyle = {
  kind: LineKind;
  name: string;
  color: string; // hex, like "#B26300"
};

export type OperatorStyle = {
  color: string; // hex
  known: boolean; // false = we don't have this operator's brand colour yet
};

// Line colours from TfL's published digital colour standard. The ids are
// TfL's own line ids, so the Tube board can look lines up here directly later.
// If one ever looks wrong, this is the only place to change it.
export const TFL_LINES: Record<string, LineStyle> = {
  // Tube
  bakerloo: { kind: "tube", name: "Bakerloo", color: "#B26300" },
  central: { kind: "tube", name: "Central", color: "#DC241F" },
  circle: { kind: "tube", name: "Circle", color: "#FFC80A" },
  district: { kind: "tube", name: "District", color: "#007D32" },
  "hammersmith-city": { kind: "tube", name: "Hammersmith & City", color: "#F4A9BE" },
  jubilee: { kind: "tube", name: "Jubilee", color: "#A1A5A7" },
  metropolitan: { kind: "tube", name: "Metropolitan", color: "#9B0058" },
  northern: { kind: "tube", name: "Northern", color: "#000000" },
  piccadilly: { kind: "tube", name: "Piccadilly", color: "#0019A8" },
  victoria: { kind: "tube", name: "Victoria", color: "#0098D8" },
  "waterloo-city": { kind: "tube", name: "Waterloo & City", color: "#93CEBA" },

  // Other TfL railways
  elizabeth: { kind: "tube", name: "Elizabeth line", color: "#6950A1" },
  dlr: { kind: "tube", name: "DLR", color: "#00AFAD" },
  tram: { kind: "tube", name: "Tram", color: "#84B817" },

  // The six Overground lines (named in November 2024)
  liberty: { kind: "overground", name: "Liberty", color: "#61686B" },
  lioness: { kind: "overground", name: "Lioness", color: "#FFA600" },
  mildmay: { kind: "overground", name: "Mildmay", color: "#006FE6" },
  suffragette: { kind: "overground", name: "Suffragette", color: "#18A95D" },
  weaver: { kind: "overground", name: "Weaver", color: "#9B0058" },
  windrush: { kind: "overground", name: "Windrush", color: "#DC241F" },
};

// National Rail's board gives us the OPERATOR for every train, but only gives
// a line name for the Elizabeth line. (It says "London Overground" but never
// which of the six Overground lines, so those rows show no line for now.)
// Keyed by National Rail's 2-letter operator code.
const LINE_BY_OPERATOR: Record<string, LineStyle> = {
  XR: TFL_LINES.elizabeth,
};

export function lineForOperator(operatorCode: string | undefined): LineStyle | null {
  return (operatorCode && LINE_BY_OPERATOR[operatorCode]) || null;
}

// The line to show for one board row. TfL rows carry their exact line id ("mildmay"),
// which is better than anything we can guess, so that wins. National Rail rows only
// have an operator, so they fall back to the operator rule above.
export function lineForRow(row: { lineId?: string; operatorCode?: string }): LineStyle | null {
  if (row.lineId) return TFL_LINES[row.lineId] ?? null;
  return lineForOperator(row.operatorCode);
}

// Operator brand colours, keyed by National Rail's operator code.
// Taken from Wikipedia's "National Rail colour" template; the two TfL-run
// services use TfL's own colours.
const OPERATOR_COLORS: Record<string, string> = {
  VT: "#004354", // Avanti West Coast
  GW: "#0A493E", // Great Western Railway
  SN: "#8CC63E", // Southern
  SE: "#389CFF", // Southeastern
  TL: "#FF5AA4", // Thameslink
  GN: "#0099FF", // Great Northern
  GR: "#D70E35", // LNER
  CC: "#B7007C", // c2c
  LE: "#D70428", // Greater Anglia
  HX: "#532E63", // Heathrow Express
  GX: "#EB1E2D", // Gatwick Express
  GC: "#1D1D1B", // Grand Central
  LD: "#2B6EF5", // Lumo
  NT: "#262262", // Northern
  TP: "#09A4EC", // TransPennine Express
  XC: "#660F21", // CrossCountry
  EM: "#703E69", // East Midlands Railway
  WM: "#FF8300", // West Midlands Railway
  LM: "#00BF6F", // "LNR & WMR": shown in London Northwestern Railway's green
  CH: "#00BFFF", // Chiltern Railways
  SR: "#1E467D", // ScotRail
  AW: "#FF0000", // Transport for Wales
  ME: "#FFF200", // Merseyrail
  LO: "#E87722", // London Overground (the operator; its LINES have their own colours)
  XR: "#6950A1", // Elizabeth line
};

const UNKNOWN_OPERATOR = "#A1A1AA"; // neutral grey for operators we haven't coloured yet

export function operatorStyle(operatorCode: string | undefined): OperatorStyle {
  const color = operatorCode ? OPERATOR_COLORS[operatorCode] : undefined;
  return color ? { color, known: true } : { color: UNKNOWN_OPERATOR, known: false };
}

// Light colours (yellow, pink) need dark text; dark colours need white text.
// Uses the standard "relative luminance" formula from web accessibility rules.
export function textColorFor(hex: string): "#FFFFFF" | "#111111" {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);

  // Contrast of each text colour against this background: (lighter + 0.05) / (darker + 0.05)
  const againstWhite = 1.05 / (luminance + 0.05);
  const againstBlack = (luminance + 0.05) / (0.0056 + 0.05); // #111111 has luminance ≈ 0.0056
  return againstWhite >= againstBlack ? "#FFFFFF" : "#111111";
}
