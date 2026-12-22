"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * Picks up new captures by re-rendering server data while the tab is visible.
 * The database is far away, so one refresh costs about a second. A refresh never starts while the last one is still
 * running; otherwise several open tabs pile requests up faster than the database answers, and every page stalls.
 */
export function AutoRefresh({ ms = 30_000 }: { ms?: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const busy = useRef(false);
  useEffect(() => { busy.current = pending; }, [pending]);
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState !== "visible" || busy.current) return;
      if (location.pathname.startsWith("/settings")) return; // forms live here; nothing new to pick up
      start(() => router.refresh());
    }, ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}
