"use client";

import { useEffect } from "react";

/** Registers the service worker. Only in production: in development it would serve old code. */
export function Offline() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void (async () => {
      await navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD}`);
      const { active } = await navigator.serviceWorker.ready;
      const loaded = performance.getEntriesByType("resource").map((r) => r.name);
      active?.postMessage([location.pathname, ...loaded.filter((url) => url.startsWith(location.origin) && !url.includes("/sw.js"))]);
    })().catch((e) => console.warn("Offline mode is not available", e));
  }, []);
  return null;
}
