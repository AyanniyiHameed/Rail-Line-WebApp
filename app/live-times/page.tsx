import Link from "next/link";
import LiveBoard from "../components/LiveBoard";
import LineStatus from "../components/LineStatus";

type LiveTimesPageProps = {
  searchParams: Promise<{ station?: string; view?: string }>;
};

// 📌 Next.js: a page can read the address's ?query=values through `searchParams`.
// The two tabs below are just links to /live-times and /live-times?view=status, so the
// address says which one is open: it can be bookmarked, shared, and the back button works.
export default async function LiveTimesPage({ searchParams }: LiveTimesPageProps) {
  const params = await searchParams;
  const view = params.view === "status" ? "status" : "board";

  // Going back to the board keeps the station that was in the address, if there was one
  const boardHref = params.station
    ? `/live-times?station=${encodeURIComponent(params.station)}`
    : "/live-times";

  const tabs = [
    { key: "board", label: "Station board", href: boardHref },
    { key: "status", label: "Line status", href: "/live-times?view=status" },
  ] as const;

  return (
    <main className="mx-auto max-w-4xl px-6 pb-24 pt-10 sm:pt-16">
      <h1 className="text-2xl font-semibold tracking-tight">Live Train Times</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Departures and arrivals for any UK station, plus live Tube, DLR, Overground and
        Elizabeth line times in London.
      </p>

      <nav aria-label="Live times views" className="mt-6 inline-flex rounded-lg bg-zinc-100 p-1 text-sm font-medium">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={view === tab.key ? "page" : undefined}
            className={`rounded-md px-4 py-1.5 transition ${
              view === tab.key ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="mt-8">
        {view === "status" ? (
          <LineStatus />
        ) : (
          <LiveBoard key={params.station} initialStationCode={params.station} />
        )}
      </div>
    </main>
  );
}
