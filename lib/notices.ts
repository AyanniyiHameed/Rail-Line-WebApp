// Station notices ("lift out of service", "trains through Bromley may be delayed").
// Pure functions that tidy up what National Rail and TfL send, so they're easy to test.

export type Notice = {
  text: string;
  url?: string; // "more details" link, National Rail website only
};

// ---- National Rail ----

export type RawNrccMessage = { Value?: string; value?: string };

const ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  ndash: "–",
  rsquo: "’",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code: string) => {
    if (!code.startsWith("#")) return ENTITIES[code.toLowerCase()] ?? whole;
    const hex = code[1].toLowerCase() === "x";
    const number = parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : whole;
  });
}

// Only ever link to National Rail itself, whatever the message contains
function nationalRailLink(html: string): string | undefined {
  const href = html.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!href) return undefined;
  try {
    const url = new URL(decodeEntities(href));
    const trusted = url.hostname === "nationalrail.co.uk" || url.hostname === "www.nationalrail.co.uk";
    return trusted && url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

// National Rail sends little pieces of HTML. We never put their HTML on our page:
// the tags are removed and only the words are kept.
export function nationalRailNotices(messages: RawNrccMessage[] | undefined): Notice[] {
  const notices: Notice[] = [];

  for (const message of messages ?? []) {
    const html = message.Value ?? message.value ?? "";
    const url = nationalRailLink(html);
    let text = decodeEntities(html.replace(/<[^>]*>/g, " "))
      .replace(/\s+/g, " ")
      .replace(/ ([.,])/g, "$1")
      .trim();

    // "More details can be found in the Disruptions area of..." becomes our own link
    if (url) {
      text = text
        .replace(/\s*(More details|Latest information) can be found [^.]*\.?$/i, "")
        .trim();
    }

    if (text) notices.push({ text, url });
  }

  return notices;
}

// ---- TfL ----

export type RawStopDisruption = {
  atcoCode?: string;
  stationAtcoCode?: string;
  description?: string;
  fromDate?: string;
  toDate?: string;
};

// TfL publishes every station's notices in one list, so we pick out this station's.
export function tflStationNotices(
  disruptions: RawStopDisruption[],
  stopIds: string[],
  now: number,
): Notice[] {
  const ours = new Set(stopIds);
  const seen = new Set<string>();
  const notices: Notice[] = [];

  for (const item of disruptions) {
    if (!ours.has(item.atcoCode ?? "") && !ours.has(item.stationAtcoCode ?? "")) continue;
    // Skip notices that haven't started yet, or have finished
    if (item.fromDate && Date.parse(item.fromDate) > now) continue;
    if (item.toDate && Date.parse(item.toDate) < now) continue;

    const text = (item.description ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^[^:]{0,60}STATION:\s*/, ""); // "CANADA WATER STATION: ..." -> "..."

    // TfL repeats one notice for every platform group and line
    if (text && !seen.has(text.toLowerCase())) {
      seen.add(text.toLowerCase());
      notices.push({ text });
    }
  }

  return notices;
}
