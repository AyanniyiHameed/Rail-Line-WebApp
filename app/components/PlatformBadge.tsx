// The platform number: clear, but not shouting. A small light square.
const PlatformBadge = ({ platform, isBus }: { platform: string; isBus?: boolean }) => {
  if (isBus) {
    return (
      <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500" title="Replacement bus">
        Bus
      </span>
    );
  }

  // National Rail hasn't decided the platform yet
  if (platform === "TBC") {
    return (
      <span className="text-[11px] font-medium text-zinc-400" title="Platform not announced yet">
        TBC
      </span>
    );
  }

  return (
    <span
      className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-zinc-100 px-1.5 text-sm font-semibold tabular-nums text-zinc-800"
      title={`Platform ${platform}`}
    >
      {platform}
    </span>
  );
};

export default PlatformBadge;
