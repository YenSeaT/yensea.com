"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface BinaryData {
  name: string;
  bytes: Uint8Array;
}

const BYTES_PER_ROW = 16;
const ROWS_PER_PAGE = 64; // 1 KB per page keeps DOM ultra snappy even for large firmware dumps

function toHex(b: number, pad = 2): string {
  return b.toString(16).toUpperCase().padStart(pad, "0");
}

function toAscii(b: number): string {
  return b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : ".";
}

function buildSampleBinaries(): { left: BinaryData; right: BinaryData } {
  const lenL = 240;
  const lenR = 256;
  const left = new Uint8Array(lenL);
  const right = new Uint8Array(lenR);

  // Fill deterministic avionics frame pattern
  for (let i = 0; i < lenL; i++) {
    left[i] = (i * 7 + 0x10) & 0xff;
  }
  for (let i = 0; i < lenR; i++) {
    right[i] = i < lenL ? left[i] : 0xaa;
  }

  // ASCII magic header "FWS-CFG-v2.4\0\0\0\0" vs "FWS-CFG-v2.5\0\0\0\0"
  const hdrL = "FWS-CFG-v2.4";
  const hdrR = "FWS-CFG-v2.5";
  for (let i = 0; i < hdrL.length; i++) left[i] = hdrL.charCodeAt(i);
  for (let i = 0; i < hdrR.length; i++) right[i] = hdrR.charCodeAt(i);
  for (let i = hdrL.length; i < 16; i++) {
    left[i] = 0;
    right[i] = 0;
  }

  // Heartbeat & CRC differences
  left[0x24] = 0x32; // 50 ms
  right[0x24] = 0x19; // 25 ms
  left[0x50] = 0xde;
  left[0x51] = 0xad;
  right[0x50] = 0xbe;
  right[0x51] = 0xef;

  // Payload checksum at end of common region
  left[0xdf] = 0x4a;
  right[0xdf] = 0x9c;

  return {
    left: { name: "fws-fw-v2.4.bin", bytes: left },
    right: { name: "fws-fw-v2.5.bin", bytes: right },
  };
}

export function HexDiffView({
  externalDrop,
}: {
  externalDrop?: { rev: number; files: File[] } | null;
}) {
  const [left, setLeft] = useState<BinaryData | null>(null);
  const [right, setRight] = useState<BinaryData | null>(null);
  const [diffsOnly, setDiffsOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [jumpInput, setJumpInput] = useState("");
  const [selectedOffset, setSelectedOffset] = useState<number | null>(null);
  const [dragSide, setDragSide] = useState<"left" | "right" | null>(null);

  const leftScrollRef = useRef<HTMLDivElement>(null);
  const rightScrollRef = useRef<HTMLDivElement>(null);
  const syncRef = useRef<"left" | "right" | null>(null);

  const loadBinary = async (file: File | undefined, side: "left" | "right") => {
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    setPage(0);
    setSelectedOffset(null);
    if (side === "left") setLeft({ name: file.name, bytes });
    else setRight({ name: file.name, bytes });
  };

  useEffect(() => {
    if (!externalDrop?.files?.length) return;
    const [f0, f1] = externalDrop.files;
    queueMicrotask(() => {
      if (f0) void loadBinary(f0, "left");
      if (f1) void loadBinary(f1, "right");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDrop?.rev]);

  const loadSample = () => {
    const s = buildSampleBinaries();
    setLeft(s.left);
    setRight(s.right);
    setPage(0);
    setSelectedOffset(0x0b); // Highlight '4' vs '5' in header immediately
  };

  const syncScroll = useCallback((side: "left" | "right") => {
    if (syncRef.current && syncRef.current !== side) return;
    const src = side === "left" ? leftScrollRef.current : rightScrollRef.current;
    const dst = side === "left" ? rightScrollRef.current : leftScrollRef.current;
    if (!src || !dst) return;
    syncRef.current = side;
    dst.scrollTop = src.scrollTop;
    dst.scrollLeft = src.scrollLeft;
    requestAnimationFrame(() => {
      syncRef.current = null;
    });
  }, []);

  const stats = useMemo(() => {
    if (!left || !right) return null;
    const maxLen = Math.max(left.bytes.length, right.bytes.length);
    const totalRows = Math.ceil(maxLen / BYTES_PER_ROW);
    let diffBytes = 0;
    const diffRowIndices: number[] = [];

    for (let r = 0; r < totalRows; r++) {
      const start = r * BYTES_PER_ROW;
      let rowHasDiff = false;
      for (let c = 0; c < BYTES_PER_ROW; c++) {
        const idx = start + c;
        if (idx >= maxLen) break;
        const lv = idx < left.bytes.length ? left.bytes[idx] : undefined;
        const rv = idx < right.bytes.length ? right.bytes[idx] : undefined;
        if (lv !== rv) {
          diffBytes++;
          rowHasDiff = true;
        }
      }
      if (rowHasDiff) diffRowIndices.push(r);
    }

    return { maxLen, totalRows, diffBytes, diffRowIndices };
  }, [left, right]);

  const rowList = useMemo(() => {
    if (!stats) return [];
    if (diffsOnly) return stats.diffRowIndices;
    return Array.from({ length: stats.totalRows }, (_, i) => i);
  }, [stats, diffsOnly]);

  const totalPages = Math.max(1, Math.ceil(rowList.length / ROWS_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = rowList.slice(safePage * ROWS_PER_PAGE, (safePage + 1) * ROWS_PER_PAGE);

  const handleJumpOffset = () => {
    if (!stats) return;
    const cleaned = jumpInput.trim().replace(/^0x/i, "");
    const offset = parseInt(cleaned, 16);
    if (!Number.isFinite(offset) || offset < 0 || offset >= stats.maxLen) return;
    const targetRow = Math.floor(offset / BYTES_PER_ROW);
    const listIdx = rowList.indexOf(targetRow);
    if (listIdx >= 0) {
      setPage(Math.floor(listIdx / ROWS_PER_PAGE));
      setSelectedOffset(offset);
    }
  };

  const renderHexPane = (side: "left" | "right") => {
    const isLeft = side === "left";
    const data = isLeft ? left : right;
    const other = isLeft ? right : left;
    const scrollRef = isLeft ? leftScrollRef : rightScrollRef;

    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--t-surface)]">
        <div className="flex h-7 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[10px]">
          <span className="truncate font-semibold text-[var(--t-text)]">
            <span className="mr-1.5 rounded bg-[var(--t-surface-3)] px-1 py-0.5 text-[9px] text-[var(--t-text-muted)]">
              {isLeft ? "L" : "R"}
            </span>
            {data?.name ?? ""}
          </span>
          <span className="shrink-0 text-[var(--t-text-faint)]">
            {data ? `${data.bytes.length.toLocaleString()} bytes` : ""}
          </span>
        </div>

        <div
          ref={scrollRef}
          onScroll={() => syncScroll(side)}
          className="min-h-0 flex-1 overflow-auto font-mono text-[11px]"
        >
          {pageRows.map((rowIdx) => {
            const baseOff = rowIdx * BYTES_PER_ROW;
            return (
              <div
                key={`${side}-${rowIdx}`}
                className="flex h-6 items-center gap-3 border-b border-[var(--t-border-subtle)]/60 px-2.5 whitespace-pre"
              >
                <span className="w-16 shrink-0 select-none text-[10px] text-[var(--t-text-faint)]">
                  {toHex(baseOff, 8)}
                </span>

                {/* 16 Hex Bytes */}
                <div className="flex shrink-0 items-center gap-0.5">
                  {Array.from({ length: BYTES_PER_ROW }).map((_, c) => {
                    const idx = baseOff + c;
                    const hasThis = data && idx < data.bytes.length;
                    const hasOther = other && idx < other.bytes.length;
                    const val = hasThis ? data.bytes[idx] : undefined;
                    const oval = hasOther ? other.bytes[idx] : undefined;
                    const isDiff = (hasThis || hasOther) && val !== oval;
                    const isSel = selectedOffset === idx;

                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => (hasThis || hasOther) && setSelectedOffset(idx)}
                        className={`rounded-[2px] px-[3px] py-[1px] ${c === 8 ? "ml-1.5" : ""} ${
                          isSel
                            ? "ring-2 ring-[var(--t-accent)]"
                            : ""
                        } ${
                          !hasThis && !hasOther
                            ? "invisible"
                            : isDiff
                              ? isLeft
                                ? hasThis
                                  ? "bg-[var(--diff-del-bg)] font-bold text-[var(--diff-del-text)]"
                                  : "diff-filler-cell text-transparent"
                                : hasThis
                                  ? "bg-[var(--diff-add-bg)] font-bold text-[var(--diff-add-text)]"
                                  : "diff-filler-cell text-transparent"
                              : "text-[var(--t-text)] hover:bg-[var(--t-surface-2)]"
                        }`}
                      >
                        {hasThis ? toHex(val!) : "--"}
                      </button>
                    );
                  })}
                </div>

                {/* ASCII Column */}
                <div className="flex shrink-0 border-l border-[var(--t-border-subtle)] pl-2 text-[var(--t-text-muted)]">
                  {Array.from({ length: BYTES_PER_ROW }).map((_, c) => {
                    const idx = baseOff + c;
                    const hasThis = data && idx < data.bytes.length;
                    const hasOther = other && idx < other.bytes.length;
                    const val = hasThis ? data.bytes[idx] : undefined;
                    const oval = hasOther ? other.bytes[idx] : undefined;
                    const isDiff = (hasThis || hasOther) && val !== oval;
                    return (
                      <span
                        key={c}
                        className={`inline-block w-[7px] text-center ${
                          isDiff
                            ? isLeft
                              ? "bg-[var(--diff-del-bg)] font-bold text-[var(--diff-del-text)]"
                              : "bg-[var(--diff-add-bg)] font-bold text-[var(--diff-add-text)]"
                            : ""
                        }`}
                      >
                        {hasThis ? toAscii(val!) : " "}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const selLeft =
    selectedOffset !== null && left && selectedOffset < left.bytes.length
      ? left.bytes[selectedOffset]
      : undefined;
  const selRight =
    selectedOffset !== null && right && selectedOffset < right.bytes.length
      ? right.bytes[selectedOffset]
      : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--t-bg)]">
      {/* Binary File Loader Strip */}
      <div className="grid shrink-0 items-center gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 sm:grid-cols-12">
        {(["left", "right"] as const).map((side) => {
          const data = side === "left" ? left : right;
          return (
            <label
              key={side}
              onDragOver={(e) => {
                e.preventDefault();
                setDragSide(side);
              }}
              onDragLeave={() => setDragSide(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragSide(null);
                void loadBinary(e.dataTransfer.files?.[0], side);
              }}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-1.5 text-xs sm:col-span-5 ${
                dragSide === side
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface-2)] hover:border-[var(--t-accent)]"
              }`}
            >
              <span className="truncate font-mono text-[11px] text-[var(--t-text)]">
                {data ? `${data.name} (${data.bytes.length.toLocaleString()} B)` : `Drop or open ${side} binary file`}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-[var(--t-accent)]">Browse</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => void loadBinary(e.target.files?.[0], side)}
              />
            </label>
          );
        })}

        <div className="sm:col-span-2">
          <button
            type="button"
            onClick={loadSample}
            className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 font-mono text-[11px] font-medium hover:border-[var(--t-accent)] hover:text-[var(--t-accent)]"
          >
            Load Sample
          </button>
        </div>
      </div>

      {!left || !right ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="text-sm font-semibold text-[var(--t-text)]">
            Binary / Hex Byte Comparator
          </div>
          <p className="mt-1 max-w-md text-xs text-[var(--t-text-muted)]">
            Inspect firmware dumps, telemetry packets, or any binary files side-by-side at byte
            level (Offset · Hex · ASCII) with fast 1 KB/page pagination.
          </p>
          <button
            type="button"
            onClick={loadSample}
            className="mt-4 rounded-lg bg-[var(--t-accent)] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[var(--t-accent-hover)]"
          >
            Load Sample Firmware Binary Diff
          </button>
        </div>
      ) : (
        <>
          {/* Controls Toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-[11px] font-mono">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[var(--t-text)]">
                <strong>{stats?.diffBytes.toLocaleString() ?? 0}</strong> differing byte(s) across{" "}
                <strong>{stats?.diffRowIndices.length ?? 0}</strong> row(s)
              </span>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={diffsOnly}
                  onChange={(e) => {
                    setDiffsOnly(e.target.checked);
                    setPage(0);
                  }}
                />
                <span>Diffs only</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleJumpOffset();
                }}
                placeholder="Jump hex (0x50)"
                className="h-6 w-32 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 text-[10px]"
              />
              <button
                type="button"
                onClick={handleJumpOffset}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 text-[10px] hover:border-[var(--t-accent)]"
              >
                Go
              </button>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 text-[10px] disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="text-[10px] text-[var(--t-text-muted)]">
                    {safePage + 1}/{totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 text-[10px] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Synchronized Split Hex Panes */}
          <div className="flex min-h-0 flex-1 divide-x-2 divide-[var(--t-border)] overflow-hidden">
            {renderHexPane("left")}
            {renderHexPane("right")}
          </div>

          {/* Byte Inspector Bar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 font-mono text-[11px]">
            {selectedOffset !== null ? (
              <div className="flex flex-wrap items-center gap-4">
                <span className="font-bold text-[var(--t-accent)]">
                  OFFSET 0x{toHex(selectedOffset, 8)} ({selectedOffset})
                </span>
                <span className="text-[var(--diff-del-text)]">
                  L:{" "}
                  {selLeft !== undefined
                    ? `0x${toHex(selLeft)} · dec ${selLeft} · bin ${selLeft
                        .toString(2)
                        .padStart(8, "0")} · '${toAscii(selLeft)}'`
                    : "EOF"}
                </span>
                <span className="text-[var(--diff-add-text)]">
                  R:{" "}
                  {selRight !== undefined
                    ? `0x${toHex(selRight)} · dec ${selRight} · bin ${selRight
                        .toString(2)
                        .padStart(8, "0")} · '${toAscii(selRight)}'`
                    : "EOF"}
                </span>
              </div>
            ) : (
              <span className="text-[var(--t-text-muted)]">
                Click any hex byte to inspect Hex / Decimal / Binary / ASCII
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
