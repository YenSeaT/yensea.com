"use client";

import { useMemo, useState } from "react";
import {
  computeCrc16CcittFalse,
  computeCrc32,
  computeCrc8,
  computeSum8,
  computeXor8,
} from "@/lib/bitscope/customBitfield";

export function CrcStrip({ bytes, label = "Checksums & CRCs" }: { bytes: number[]; label?: string }) {
  const [excludeLast, setExcludeLast] = useState(false);

  const rangeBytes = useMemo(
    () => (excludeLast && bytes.length > 1 ? bytes.slice(0, -1) : bytes),
    [bytes, excludeLast]
  );

  const stats = useMemo(
    () => [
      ["XOR8", `0x${computeXor8(rangeBytes).toString(16).toUpperCase().padStart(2, "0")}`],
      ["Sum8", `0x${computeSum8(rangeBytes).toString(16).toUpperCase().padStart(2, "0")}`],
      ["CRC-8", `0x${computeCrc8(rangeBytes).toString(16).toUpperCase().padStart(2, "0")}`],
      ["CRC-16", `0x${computeCrc16CcittFalse(rangeBytes).toString(16).toUpperCase().padStart(4, "0")}`],
      ["CRC-32", `0x${computeCrc32(rangeBytes).toString(16).toUpperCase().padStart(8, "0")}`],
    ] as const,
    [rangeBytes]
  );

  if (bytes.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 font-mono text-[10px]">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-semibold uppercase text-[var(--t-text-muted)]">
          {label} ({rangeBytes.length}B)
        </span>
        {stats.map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1">
            <span className="text-[var(--t-text-faint)]">{k}</span>
            <strong className="text-[var(--t-text)]">{v}</strong>
          </span>
        ))}
      </div>
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--t-text-muted)]">
        <input
          type="checkbox"
          checked={excludeLast}
          onChange={(e) => setExcludeLast(e.target.checked)}
          className="accent-[var(--t-accent)]"
        />
        <span>Exclude last byte</span>
      </label>
    </div>
  );
}
