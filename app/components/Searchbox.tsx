'use client'

import { useState } from "react";
import { useRouter } from "next/navigation";
import { searchStations } from "@/lib/stations";
import { useStations } from "@/lib/use-stations";
import { useToday } from "@/lib/use-today";

const Searchbox = () => {
  const router = useRouter();
  const today = useToday();

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Like Google Maps: the date is already today unless the visitor picks another one
  const [pickedDate, setDate] = useState("");
  const date = pickedDate || today;

  const [isReturn, setIsReturn] = useState(false);
  // The return starts on the same day, and can never be before the outward date
  const [pickedReturnDate, setReturnDate] = useState("");
  const returnDate = pickedReturnDate >= date ? pickedReturnDate : date;
  const [passengers, setPassengers] = useState(1);

  // Station autocomplete: which box is open, and the matches for what's typed in it
  const { stations, load } = useStations();
  const [activeInput, setActiveInput] = useState<"from" | "to" | null>(null);
  const fromMatches = activeInput === "from" && stations ? searchStations(stations, from) : [];
  const toMatches = activeInput === "to" && stations ? searchStations(stations, to) : [];

  // Swap
  const handleSwap = () => {
    setFrom(to);
    setTo(from);
  };

  //Passenger logic
  const increasePassengers = () => {
    setPassengers((prev) => prev + 1);
  };

  const decreasePassengers = () => {
    setPassengers((prev) => (prev > 1 ? prev - 1 : 1));
  };

  const handleSearch = () => {
    if (!from || !to || !date || date < today) return;
    if (isReturn && !returnDate) return;

    let url = `/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(date)}&passengers=${passengers}`;

    if (isReturn && returnDate) {
      url += `&returnDate=${encodeURIComponent(returnDate)}`;
    }

    router.push(url);
  };

  return (
    <div id="search" className="intro-search relative z-50 mx-auto -mt-38 mb-10 w-[calc(100%-2rem)] max-w-[75rem] rounded-2xl bg-white p-6 shadow-md sm:w-[calc(100%-5rem)]">

      <h2 className="mb-4 text-lg font-semibold tracking-tight text-zinc-900">
        Plan your journey
      </h2>

      {/* TOP ROW */}
      <div className="grid gap-4 md:grid-cols-6 items-center">

        {/* FROM + SWAP + TO */}
        <div className="relative md:col-span-3">
          <div className="flex items-center border rounded-lg overflow-hidden">

            <input
              type="text"
              placeholder="Departure"
              value={from}
              autoComplete="off"
              onChange={(e) => {
                setFrom(e.target.value);
                setActiveInput("from");
              }}
              onFocus={() => {
                load(); // fetch the station list the first time a box is used
                setActiveInput("from");
              }}
              onBlur={() => setActiveInput(null)}
              className="w-full p-3 text-sm outline-none"
            />

            {/* Swap */}
            <button
              onClick={handleSwap}
              className="px-3 text-lg text-gray-500 hover:text-black hover:bg-gray-100 transition"
            >
              ⇄
            </button>

            {/* TO */}
            <input
              type="text"
              placeholder="Arrival"
              value={to}
              autoComplete="off"
              onChange={(e) => {
                setTo(e.target.value);
                setActiveInput("to");
              }}
              onFocus={() => {
                load();
                setActiveInput("to");
              }}
              onBlur={() => setActiveInput(null)}
              className="w-full p-3 text-sm outline-none"
            />
          </div>

          {/* Dropdown for FROM */}
          {fromMatches.length > 0 && (
            <div className="absolute left-0 top-full w-1/2 bg-white border rounded-lg shadow-lg z-50 mt-1 max-h-60 overflow-y-auto">
              {fromMatches.map((station) => (
                <div
                  key={station.code}
                  onMouseDown={(e) => {
                    e.preventDefault(); // keep focus so the dropdown doesn't close first
                    setFrom(station.name);
                    setActiveInput(null);
                  }}
                  className="flex items-center justify-between gap-3 p-2 text-sm hover:bg-gray-100 cursor-pointer"
                >
                  <span>{station.name}</span>
                  <span className="text-xs font-medium text-gray-400">{station.code}</span>
                </div>
              ))}
            </div>
          )}

          {/* Dropdown for TO */}
          {toMatches.length > 0 && (
            <div className="absolute right-0 top-full w-1/2 bg-white border rounded-lg shadow-lg z-50 mt-1 max-h-60 overflow-y-auto">
              {toMatches.map((station) => (
                <div
                  key={station.code}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setTo(station.name);
                    setActiveInput(null);
                  }}
                  className="flex items-center justify-between gap-3 p-2 text-sm hover:bg-gray-100 cursor-pointer"
                >
                  <span>{station.name}</span>
                  <span className="text-xs font-medium text-gray-400">{station.code}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* DATE */}
        <input
          type="date"
          value={date}
          min={today}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border p-3 text-sm md:col-span-2"
        />

        {/* SEARCH */}
        <button
          onClick={handleSearch}
          className="rounded-lg bg-red-600 text-white font-semibold cursor-pointer hover:bg-red-700 transition h-full py-3"
        >
          Search
        </button>
      </div>

      {/* BOTTOM ROW */}
      <div className="mt-4 flex flex-wrap items-center gap-6">

        {/* RETURN */}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isReturn}
            onChange={() => setIsReturn(!isReturn)}
          />
          Add return trip
        </label>

        {isReturn && (
          <input
            type="date"
            value={returnDate}
            min={date || today}
            onChange={(e) => setReturnDate(e.target.value)}
            className="rounded-lg border p-2 text-sm"
          />
        )}

        {/* PASSENGERS */}
        <div className="flex items-center gap-3 border rounded-lg px-3 py-2">
          <button onClick={decreasePassengers}>−</button>
          <span className="text-sm">{passengers} Adult</span>
          <button onClick={increasePassengers}>+</button>
        </div>

      </div>
    </div>
  );
};

export default Searchbox;
