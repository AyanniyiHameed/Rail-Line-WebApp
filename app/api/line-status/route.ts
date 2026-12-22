import { NextResponse } from "next/server";
import { fetchLineStatus } from "@/lib/tfl-api";

// GET /api/line-status  ->  { lines: [{ id, name, group, tone, label, reasons }] }
// How every Tube, Elizabeth line, Overground, DLR and tram line is running right now.
// It takes no input from the visitor, so there is nothing for them to get wrong.
export async function GET() {
  try {
    return NextResponse.json(await fetchLineStatus());
  } catch (error) {
    // Log the detail here; the visitor only gets a plain message
    console.error("Line status failed:", error);
    return NextResponse.json(
      { error: "Line status is unavailable right now. Please try again in a moment." },
      { status: 502 },
    );
  }
}
