'use client'

import { useId, useMemo, useState } from "react";
import { searchStations } from "@/lib/stations";
import type { LiveStation } from "@/lib/live-stations";
import { useStations, type StationKind } from "@/lib/use-stations";

type Props = {
  label?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  // Fires when a suggestion is chosen, so the parent also gets the station code
  onSelect?: (station: LiveStation) => void;
  // "rail" (default) = National Rail stations only, for booking journeys.
  // "live" = also Tube / DLR / Overground stations, for live times.
  kind?: StationKind;
  onBlur?: () => void;
  variant?: "light" | "dark";
};

const inputStyles = {
  light:
    "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-base outline-none transition focus:border-red-500 focus:bg-white focus:ring-4 focus:ring-red-500/10",
  dark:
    "w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-300 outline-none backdrop-blur-md transition focus:border-white focus:ring-0",
};

const StationInput = ({
  label,
  placeholder,
  value,
  onChange,
  onSelect,
  onBlur,
  variant = "light",
  kind = "rail",
}: Props) => {
  const listId = useId();
  const { stations, load } = useStations(false, kind);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const matches = useMemo(
    () => (stations ? searchStations(stations, value) : []),
    [stations, value]
  );
  const showList =
    open && matches.length > 0 && !(matches.length === 1 && matches[0].name === value);

  const choose = (station: LiveStation) => {
    onChange(station.name);
    onSelect?.(station);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!showList) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(matches[Math.min(highlighted, matches.length - 1)]);
    }
  };

  return (
    <div className="relative">
      {label && (
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {label}
        </label>
      )}
      <input
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setHighlighted(0);
          setOpen(true);
        }}
        onFocus={() => {
          load(); // fetch the station list the first time a box is used
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          onBlur?.();
        }}
        onKeyDown={handleKeyDown}
        className={inputStyles[variant]}
      />

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-xl"
        >
          {matches.map((station, index) => (
            <li
              key={station.code}
              role="option"
              aria-selected={index === highlighted}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus so the box doesn't close first
                choose(station);
              }}
              onMouseEnter={() => setHighlighted(index)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-sm text-zinc-900 ${
                index === highlighted ? "bg-red-50 text-red-700" : ""
              }`}
            >
              <span>{station.name}</span>
              <span className="text-xs font-medium text-zinc-400">{station.code.length === 3 ? station.code : "TfL"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default StationInput;
