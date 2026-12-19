'use client'

import { useEffect, useState } from "react";

const REFRESH_MS = 30_000;
export const GENERIC_ERROR = "Live times are unavailable right now. Please try again in a moment.";

type Result<T> = {
  key: string | null; // which request this answer belongs to
  data: T | null;
  error: string | null;
};

// Fetches a live board from one of our API routes, then again every 30 seconds.
// Pass `url = null` to fetch nothing (for example, before a station is chosen).
// Bump `attempt` to force a reload (the "Try again" button).
export function useBoard<T>(url: string | null, attempt: number) {
  const key = url ? `${url}|${attempt}` : null;
  const [result, setResult] = useState<Result<T>>({ key: null, data: null, error: null });

  useEffect(() => {
    if (!url || !key) return;

    const controller = new AbortController();

    // Keep the last good board (if this request has one) and just add the error
    const fail = (message: string) =>
      setResult((previous) =>
        previous.key === key ? { ...previous, error: message } : { key, data: null, error: message }
      );

    const load = async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });

        let body: { error?: string } | null = null;
        try {
          body = await response.json();
        } catch {
          // not JSON: handled below
        }

        if (!response.ok || !body) {
          fail(body?.error ?? GENERIC_ERROR);
          return;
        }

        setResult({ key, data: body as T, error: null });
      } catch {
        // an aborted request means we left this station on purpose: ignore it
        if (!controller.signal.aborted) fail(GENERIC_ERROR);
      }
    };

    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [url, key]);

  // An answer for a different station (or an earlier "Try again") counts as "not loaded yet",
  // so the page shows its loading skeleton without us having to reset anything.
  return result.key === key ? { data: result.data, error: result.error } : { data: null, error: null };
}
