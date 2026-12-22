'use client'

import { useSyncExternalStore } from "react";
import { todayUK } from "./dates";

// Nothing to listen to: the date is simply read again whenever the component redraws
const noSubscribe = () => () => {};

// Today's date in the UK ("YYYY-MM-DD"), worked out in the visitor's browser.
//
// 📌 React: useSyncExternalStore takes a browser answer and a server answer. The server
// one is "" on purpose: a page built yesterday must not show yesterday's date.
export function useToday() {
  return useSyncExternalStore(noSubscribe, todayUK, () => "");
}
