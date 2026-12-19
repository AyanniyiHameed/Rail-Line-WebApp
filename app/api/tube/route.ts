import { NextResponse } from "next/server";
import { fetchTflBoard, TflDataError } from "@/lib/tfl-api";

// GET /api/tube?station=HUBEUS  ->  { stationName, generatedAt, departures, incomplete }
// Live Tube, DLR, Overground and Elizabeth line times from TfL.
// The station is one of OUR station ids (from lib/tfl-stations.json), not a TfL address.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const station = (searchParams.get("station") ?? "").trim().toUpperCase();

  try {
    const board = await fetchTflBoard(station);
    return NextResponse.json(board);
  } catch (error) {
    if (error instanceof TflDataError && error.status === 404) {
      // The visitor's mistake: safe to tell them
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    // Our problem or TfL's: log the details here, tell the visitor nothing technical
    console.error("Tube board failed:", error);
    return NextResponse.json(
      { error: "Live times are unavailable right now. Please try again in a moment." },
      { status: 502 },
    );
  }
}
