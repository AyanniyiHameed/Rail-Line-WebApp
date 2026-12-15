import { NextResponse } from "next/server";
import { fetchBoard, RailDataError } from "@/lib/rail-api";

// GET /api/board?station=BTN  ->  { stationName, generatedAt, departures, arrivals }
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const station = (searchParams.get("station") ?? "").trim().toUpperCase();

  try {
    const board = await fetchBoard(station);
    return NextResponse.json(board);
  } catch (error) {
    if (error instanceof RailDataError && (error.status === 400 || error.status === 404)) {
      // The visitor's mistake: safe to tell them
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    // Our problem or National Rail's: log the details here, tell the visitor nothing technical
    console.error("Live board failed:", error);
    return NextResponse.json(
      { error: "Live times are unavailable right now. Please try again in a moment." },
      { status: 502 },
    );
  }
}
