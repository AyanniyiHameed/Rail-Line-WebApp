import { operatorStyle } from "@/lib/lines";

// The company running the train: a thick bar in the operator's own colour,
// plus a light wash of the same colour behind the name. The text itself stays
// dark grey, so it's readable even on light colours like Merseyrail yellow.
const OperatorBadge = ({ code, name }: { code?: string; name: string }) => {
  const { color } = operatorStyle(code);

  return (
    <span
      className="inline-flex max-w-full items-center rounded-l-none rounded-r-md py-0.5 pl-2 pr-2.5 text-xs font-medium text-zinc-800"
      // "26" on the end of a hex colour means 15% opaque
      style={{ borderLeft: `5px solid ${color}`, backgroundColor: `${color}26` }}
      title={name}
    >
      {/* wraps onto two lines on a phone; shortens with "…" on wider screens */}
      <span className="sm:truncate">{name}</span>
    </span>
  );
};

export default OperatorBadge;
