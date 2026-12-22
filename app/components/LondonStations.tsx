import Link from "next/link";

// The codes are National Rail's three-letter station codes, the same ones the
// live-times page uses in its address (/live-times?station=EUS).
const stations = [
  { name: "London Euston", code: "EUS", note: "Midlands, North West and Scotland" },
  { name: "London King's Cross", code: "KGX", note: "North East, Scotland and Cambridge" },
  { name: "London St Pancras", code: "STP", note: "East Midlands, Kent and Europe" },
  { name: "London Paddington", code: "PAD", note: "West, Wales and Heathrow" },
  { name: "London Victoria", code: "VIC", note: "Gatwick and the south coast" },
  { name: "London Waterloo", code: "WAT", note: "South West and Surrey" },
  { name: "London Liverpool Street", code: "LST", note: "East Anglia and Stansted" },
  { name: "London Bridge", code: "LBG", note: "Kent, Sussex and Thameslink" },
];

const LondonStations = () => {
  return (
    <section className="relative z-10 mx-auto max-w-7xl px-4 pb-16 sm:px-10 sm:pb-24">
      <div className="mb-10">
        <h2 className="text-3xl font-semibold tracking-tight text-gray-900">
          Live boards for London&apos;s big stations
        </h2>
        <p className="mt-2 text-[17px] text-zinc-600">
          Jump straight to what&apos;s leaving next. Tube, Overground and Elizabeth line times are
          one tap away at most of them.
        </p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stations.map((station) => (
          <li key={station.code}>
            <Link
              href={`/live-times?station=${station.code}`}
              className="group flex h-full flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-red-200 hover:shadow-lg"
            >
              <div>
                <span className="rounded bg-zinc-900 px-2 py-0.5 text-xs font-bold tracking-wider text-white">
                  {station.code}
                </span>
                <h3 className="mt-3 font-semibold text-gray-900">{station.name}</h3>
                <p className="mt-1 text-sm text-gray-500">{station.note}</p>
              </div>
              <p className="mt-5 text-sm font-semibold text-red-600 group-hover:underline">
                Live board →
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default LondonStations;
