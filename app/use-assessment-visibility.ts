"use client";

import { useEffect, useRef, useState } from "react";

type HiddenPeriod = { eventId: string; startedAt: number };

export function useAssessmentVisibility(runId?: string) {
  const [notice, setNotice] = useState("");
  const pending = useRef(new Set<Promise<void>>());

  useEffect(() => {
    setNotice("");
    if (!runId) return;
    const key = "iot-assessment-hidden:" + runId;
    let hidden: HiddenPeriod | null = null;
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) {
        const event = JSON.parse(saved);
        if (typeof event.eventId === "string" && Number.isFinite(event.startedAt))
          hidden = event;
      }
    } catch {
      // Visibility can still be tracked for the open page when storage is unavailable.
    }

    function record(eventId: string, durationMs: number | null) {
      const queue = pending.current;
      const request = fetch("/api/club/assessment/visibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: runId, eventId, durationMs }),
        keepalive: true,
        signal: AbortSignal.timeout(4000),
      }).then(() => {}).catch(() => {});
      queue.add(request);
      void request.finally(() => queue.delete(request));
    }

    function sync() {
      if (document.visibilityState === "hidden" && !hidden) {
        hidden = { eventId: crypto.randomUUID(), startedAt: Date.now() };
        try {
          sessionStorage.setItem(key, JSON.stringify(hidden));
        } catch {}
        record(hidden.eventId, null);
      } else if (document.visibilityState === "visible" && hidden) {
        const duration = Math.min(86_400_000, Math.max(0, Date.now() - hidden.startedAt));
        record(hidden.eventId, duration);
        hidden = null;
        try {
          sessionStorage.removeItem(key);
        } catch {}
        setNotice(`检测到答题页曾切到后台，约 ${Math.round(duration / 1000)} 秒。你可以继续作答。`);
      }
    }

    document.addEventListener("visibilitychange", sync);
    sync();
    return () => document.removeEventListener("visibilitychange", sync);
  }, [runId]);

  return { notice, flush: () => Promise.all(pending.current) };
}
