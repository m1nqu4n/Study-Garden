"use client";

import { useSyncExternalStore } from "react";

let cachedNow = Date.now();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return cachedNow;
}

function getServerSnapshot() {
  return null;
}

if (typeof window !== "undefined") {
  window.setInterval(() => {
    cachedNow = Date.now();
    listeners.forEach((listener) => listener());
  }, 1000);
}

export function useNow(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
