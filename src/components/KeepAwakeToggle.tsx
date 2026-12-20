"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function KeepAwakeToggle() {
  const [active, setActive] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [supported, setSupported] = useState(true);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const acquireLock = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) {
      setSupported(false);
      return false;
    }
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      sentinelRef.current = sentinel;
      sentinel.addEventListener("release", () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
        }
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const releaseLock = useCallback(async () => {
    if (sentinelRef.current) {
      try {
        await sentinelRef.current.release();
      } catch {
        // Ignore release errors if already released
      }
      sentinelRef.current = null;
    }
  }, []);

  const toggle = async () => {
    if (active) {
      await releaseLock();
      setActive(false);
      setElapsed(0);
    } else {
      const ok = await acquireLock();
      if (ok) {
        setElapsed(0);
        setActive(true);
      }
    }
  };

  useEffect(() => {
    if (!active) return;

    const timer = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible" && active && !sentinelRef.current) {
        void acquireLock();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [active, acquireLock]);

  useEffect(() => {
    return () => {
      void releaseLock();
    };
  }, [releaseLock]);

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!supported}
      aria-pressed={active}
      title={
        !supported
          ? "Screen Wake Lock is not supported in this browser"
          : active
            ? "Screen Wake Lock active — click to allow sleep"
            : "Keep screen awake (Screen Wake Lock)"
      }
      className={`inline-flex h-9 items-center gap-2 rounded-full border px-3 font-mono text-xs font-medium transition-all ${
        active
          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : "border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          active ? "bg-emerald-500 animate-status-blink" : "bg-[var(--text-secondary)]/50"
        }`}
      />
      <span>{active ? formatDuration(elapsed) : "Awake"}</span>
    </button>
  );
}
