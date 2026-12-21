"use client";

import { useMemo, useState } from "react";
import {
  formatCArray,
  formatHexBytes,
  parseHexBytes,
  toMarkdownTable,
} from "@/lib/bitscope/bytes";
import {
  CAN_PRESETS,
  extractCanSignal,
  getCanFdDlc,
  parseDbcText,
  type CanByteOrder,
  type CanSignalDef,
  type CanValueType,
  type DbcMessage,
} from "@/lib/bitscope/can";
import { CrcStrip } from "@/components/tools/bitscope/CrcStrip";

export function CanFrameView({
  onSendToBitfields,
}: {
  onSendToBitfields?: (hex: string) => void;
}) {
  const [canId, setCanId] = useState(CAN_PRESETS[0].canId);
  const [selectedPreset, setSelectedPreset] = useState(CAN_PRESETS[0].name);
  const [isExtended, setIsExtended] = useState(CAN_PRESETS[0].isExtended);
  const [isFd, setIsFd] = useState(CAN_PRESETS[0].isFd);
  const [payloadInput, setPayloadInput] = useState(CAN_PRESETS[0].payload);
  const [signal, setSignal] = useState<CanSignalDef>(CAN_PRESETS[0].signal);
  const [dbcMessages, setDbcMessages] = useState<DbcMessage[]>([]);
  const [selectedDbcId, setSelectedDbcId] = useState<string>("");
  const [dbcError, setDbcError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parsed = useMemo(() => parseHexBytes(payloadInput), [payloadInput]);
  const bytes = parsed.bytes;
  const maxBytes = isFd ? 64 : 8;
  const clippedBytes = bytes.slice(0, maxBytes);
  const dlc = getCanFdDlc(clippedBytes.length);

  const activeDbcMsg = useMemo(() => {
    if (!dbcMessages.length) return null;
    if (selectedDbcId) {
      const m = dbcMessages.find((msg) => msg.id.toString() === selectedDbcId);
      if (m) return m;
    }
    const numId = parseInt(canId.replace(/^0x/i, ""), 16);
    if (Number.isFinite(numId)) {
      return dbcMessages.find((msg) => msg.id === numId) ?? null;
    }
    return null;
  }, [dbcMessages, selectedDbcId, canId]);

  const manualExtracted = useMemo(
    () => extractCanSignal(clippedBytes, signal),
    [clippedBytes, signal]
  );

  const dbcDecoded = useMemo(() => {
    if (!activeDbcMsg) return [];
    return activeDbcMsg.signals.map((sig) => ({
      sig,
      extracted: extractCanSignal(clippedBytes, sig),
    }));
  }, [activeDbcMsg, clippedBytes]);

  // Build map from bitIndex (byte*8 + bitInByte) -> footprint style
  const bitFootprints = useMemo(() => {
    const map = new Map<number, { color: string; isMsb: boolean; isLsb: boolean; name: string }>();
    if (activeDbcMsg) {
      for (const item of dbcDecoded) {
        const color = item.sig.color ?? "#38bdf8";
        for (const pos of item.extracted.bitPositions) {
          map.set(pos, {
            color,
            isMsb: pos === item.extracted.msbBit,
            isLsb: pos === item.extracted.lsbBit,
            name: item.sig.name,
          });
        }
      }
    } else {
      const color = signal.color ?? "#38bdf8";
      for (const pos of manualExtracted.bitPositions) {
        map.set(pos, {
          color,
          isMsb: pos === manualExtracted.msbBit,
          isLsb: pos === manualExtracted.lsbBit,
          name: signal.name,
        });
      }
    }
    return map;
  }, [activeDbcMsg, dbcDecoded, manualExtracted, signal]);

  const toggleBit = (byteIdx: number, bitInByte: number) => {
    const next = [...clippedBytes];
    if (byteIdx >= next.length) return;
    next[byteIdx] = (next[byteIdx] ^ (1 << bitInByte)) & 0xff;
    setPayloadInput(formatHexBytes(next));
  };

  const handleDbcFile = async (file: File | undefined) => {
    if (!file) return;
    setDbcError(null);
    try {
      const text = await file.text();
      const msgs = parseDbcText(text);
      if (msgs.length === 0) {
        setDbcError("No BO_ message definitions found in this .dbc file.");
        return;
      }
      setDbcMessages(msgs);
      const first = msgs[0];
      setSelectedDbcId(first.id.toString());
      setCanId(`0x${first.id.toString(16).toUpperCase()}`);
      setIsExtended(first.isExtended);
    } catch {
      setDbcError("Failed to read .dbc file.");
    }
  };

  const copy = (key: string, text: string) => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  const exportMarkdown = () => {
    if (activeDbcMsg) {
      return toMarkdownTable(
        ["Signal", "Start|Len", "Order", "Raw", "Physical", "Unit/Enum"],
        dbcDecoded.map(({ sig, extracted }) => [
          sig.name,
          `${sig.startBit}|${sig.length}`,
          sig.byteOrder,
          extracted.rawUnsigned.toString(10),
          Number(extracted.physicalValue.toPrecision(6)).toString(),
          extracted.enumLabel ?? sig.unit ?? "",
        ])
      );
    }
    return toMarkdownTable(
      ["Signal", "Start|Len", "Order", "Type", "Raw", "Physical", "Unit"],
      [
        [
          signal.name,
          `${signal.startBit}|${signal.length}`,
          signal.byteOrder,
          signal.valueType,
          manualExtracted.rawUnsigned.toString(10),
          Number(manualExtracted.physicalValue.toPrecision(6)).toString(),
          signal.unit ?? "",
        ],
      ]
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setIsFd(false)}
              className={`rounded px-2 py-0.5 font-semibold ${
                !isFd ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]" : "text-[var(--t-text-muted)]"
              }`}
            >
              CAN 2.0 (8B)
            </button>
            <button
              type="button"
              onClick={() => setIsFd(true)}
              className={`rounded px-2 py-0.5 font-semibold ${
                isFd ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]" : "text-[var(--t-text-muted)]"
              }`}
            >
              CAN FD (64B)
            </button>
          </div>

          <input
            type="text"
            value={canId}
            onChange={(e) => setCanId(e.target.value)}
            aria-label="CAN Arbitration ID"
            className="h-7 w-28 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 font-bold text-[var(--t-accent)] focus:border-[var(--t-accent)] focus:outline-none"
          />

          <button
            type="button"
            onClick={() => setIsExtended((v) => !v)}
            className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[10px] text-[var(--t-text)]"
          >
            {isExtended ? "29-bit EXT" : "11-bit STD"}
          </button>

          <span className="rounded bg-[var(--t-surface-3)] px-2 py-1 text-[10px] text-[var(--t-text-muted)]">
            {clippedBytes.length} B · DLC {dlc}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Load CAN preset"
            value={selectedPreset}
            onChange={(e) => {
              const p = CAN_PRESETS.find((x) => x.name === e.target.value);
              if (p) {
                setSelectedPreset(p.name);
                setCanId(p.canId);
                setIsExtended(p.isExtended);
                setIsFd(p.isFd);
                setPayloadInput(p.payload);
                setSignal(p.signal);
                setSelectedDbcId("");
              }
            }}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px] text-[var(--t-text)]"
          >
            <option value="" disabled>
              Load Preset…
            </option>
            {CAN_PRESETS.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>

          <label className="cursor-pointer rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white">
            Import .dbc
            <input
              type="file"
              accept=".dbc"
              className="hidden"
              onChange={(e) => void handleDbcFile(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      {/* Payload Input */}
      <div className="space-y-1.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
            Hex Payload ({isFd ? "up to 64 bytes" : "up to 8 bytes"})
          </span>
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            <button
              type="button"
              onClick={() => copy("c", formatCArray(clippedBytes))}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 hover:border-[var(--t-accent)]"
            >
              {copiedKey === "c" ? "Copied ✓" : "Copy C Array"}
            </button>
            <button
              type="button"
              onClick={() => copy("md", exportMarkdown())}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 hover:border-[var(--t-accent)]"
            >
              {copiedKey === "md" ? "Copied ✓" : "Copy Markdown"}
            </button>
            {onSendToBitfields && clippedBytes.length > 0 && (
              <button
                type="button"
                onClick={() => onSendToBitfields(formatHexBytes(clippedBytes))}
                className="rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2 py-0.5 font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white"
              >
                Send to Bitfields →
              </button>
            )}
          </div>
        </div>
        <input
          type="text"
          value={payloadInput}
          onChange={(e) => setPayloadInput(e.target.value)}
          placeholder="F0 7D 84 40 27 00 00 00"
          className="h-9 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 text-sm font-semibold tracking-wider text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
        />
        {parsed.error && <div className="text-[11px] text-red-500">{parsed.error}</div>}
        {dbcError && <div className="text-[11px] text-red-500">{dbcError}</div>}
        {bytes.length > maxBytes && (
          <div className="text-[11px] text-[var(--diff-mod-text)]">
            Showing first {maxBytes} bytes (switch to CAN FD for up to 64 bytes).
          </div>
        )}
      </div>

      <CrcStrip bytes={clippedBytes} label="Frame CRC" />

      {/* Main Split: Matrix + Signal Extractor / DBC */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Interactive Byte-by-Bit Matrix */}
        <div className="overflow-auto rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs lg:col-span-7">
          <div className="mb-2 flex items-center justify-between text-[10px] text-[var(--t-text-muted)]">
            <span className="font-semibold uppercase text-[var(--t-text)]">
              Interactive Byte-by-Bit Matrix (click any bit)
            </span>
            <span>M = MSB · L = LSB</span>
          </div>

          <table className="w-full border-collapse text-center">
            <thead>
              <tr className="text-[10px] text-[var(--t-text-faint)]">
                <th className="px-1.5 py-1 text-left">Byte</th>
                <th className="px-1.5 py-1">Hex</th>
                {[7, 6, 5, 4, 3, 2, 1, 0].map((b) => (
                  <th key={b} className="px-1 py-1">
                    b{b}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {clippedBytes.map((byteVal, byteIdx) => (
                <tr key={byteIdx} className="border-t border-[var(--t-border-subtle)]">
                  <td className="px-1.5 py-1 text-left text-[10px] text-[var(--t-text-muted)]">
                    B{byteIdx}
                  </td>
                  <td className="px-1.5 py-1 font-bold text-[var(--t-accent)]">
                    {byteVal.toString(16).toUpperCase().padStart(2, "0")}
                  </td>
                  {[7, 6, 5, 4, 3, 2, 1, 0].map((bitInByte) => {
                    const globalBit = byteIdx * 8 + bitInByte;
                    const bitVal = (byteVal >>> bitInByte) & 1;
                    const fp = bitFootprints.get(globalBit);
                    return (
                      <td key={bitInByte} className="p-0.5">
                        <button
                          type="button"
                          onClick={() => toggleBit(byteIdx, bitInByte)}
                          title={`Byte ${byteIdx} Bit ${bitInByte} (global bit ${globalBit})${fp ? ` · ${fp.name}` : ""}`}
                          style={
                            fp
                              ? {
                                  borderColor: fp.color,
                                  backgroundColor: `${fp.color}${bitVal ? "33" : "14"}`,
                                }
                              : undefined
                          }
                          className={`relative flex h-8 w-full min-w-[28px] flex-col items-center justify-center rounded border text-[11px] font-bold transition-transform hover:scale-105 ${
                            fp
                              ? "text-[var(--t-text)]"
                              : bitVal
                                ? "border-[var(--t-accent)]/50 bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                                : "border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] text-[var(--t-text-faint)]"
                          }`}
                        >
                          <span>{bitVal}</span>
                          {fp?.isMsb && (
                            <span className="absolute right-0.5 top-0 text-[7px] font-bold opacity-80">
                              M
                            </span>
                          )}
                          {fp?.isLsb && (
                            <span className="absolute bottom-0 right-0.5 text-[7px] font-bold opacity-80">
                              L
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Signal Extractor or DBC Table */}
        <div className="space-y-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs lg:col-span-5">
          {dbcMessages.length > 0 && (
            <div className="space-y-1.5 border-b border-[var(--t-border-subtle)] pb-2.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold uppercase text-[var(--t-accent)]">
                  Loaded DBC ({dbcMessages.length} msgs)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDbcMessages([]);
                    setSelectedDbcId("");
                  }}
                  className="text-[var(--t-text-muted)] hover:text-red-500"
                >
                  Clear DBC
                </button>
              </div>
              <select
                value={selectedDbcId}
                onChange={(e) => {
                  setSelectedDbcId(e.target.value);
                  const m = dbcMessages.find((x) => x.id.toString() === e.target.value);
                  if (m) {
                    setCanId(`0x${m.id.toString(16).toUpperCase()}`);
                    setIsExtended(m.isExtended);
                  }
                }}
                className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px]"
              >
                <option value="">(Manual No-DBC Signal)</option>
                {dbcMessages.map((m) => (
                  <option key={m.id} value={m.id.toString()}>
                    0x{m.id.toString(16).toUpperCase()} · {m.name} ({m.signals.length} sigs)
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeDbcMsg ? (
            <div className="max-h-72 space-y-1.5 overflow-auto">
              {dbcDecoded.map(({ sig, extracted }) => (
                <div
                  key={sig.name}
                  className="flex items-center justify-between rounded border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-[var(--t-text)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: sig.color ?? "#38bdf8" }}
                      />
                      <span className="truncate">{sig.name}</span>
                    </div>
                    <div className="text-[10px] text-[var(--t-text-faint)]">
                      {sig.startBit}|{sig.length} · {sig.byteOrder}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[var(--t-accent)]">
                      {extracted.enumLabel ??
                        `${Number(extracted.physicalValue.toPrecision(6))} ${sig.unit ?? ""}`}
                    </div>
                    <div className="text-[10px] text-[var(--t-text-faint)]">
                      raw {extracted.rawUnsigned.toString(10)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="text-[10px] font-semibold uppercase text-[var(--t-text)]">
                Live Signal Extractor (No-DBC)
              </div>

              <div className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] p-2.5">
                <div className="text-[10px] text-[var(--t-text-muted)]">{signal.name}</div>
                <div className="text-2xl font-bold text-[var(--t-accent)]">
                  {Number(manualExtracted.physicalValue.toPrecision(7))}{" "}
                  <span className="text-xs font-normal text-[var(--t-text-muted)]">
                    {signal.unit}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--t-text-faint)]">
                  raw unsigned: {manualExtracted.rawUnsigned.toString(10)} · signed:{" "}
                  {manualExtracted.rawSigned.toString(10)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--t-text-muted)]">Start Bit</span>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, clippedBytes.length * 8 - 1)}
                    value={signal.startBit}
                    onChange={(e) =>
                      setSignal({ ...signal, startBit: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--t-text-muted)]">Bit Length</span>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={signal.length}
                    onChange={(e) =>
                      setSignal({
                        ...signal,
                        length: Math.max(1, Math.min(64, Number(e.target.value) || 1)),
                      })
                    }
                    className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--t-text-muted)]">Byte Order</span>
                  <select
                    value={signal.byteOrder}
                    onChange={(e) =>
                      setSignal({ ...signal, byteOrder: e.target.value as CanByteOrder })
                    }
                    className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1"
                  >
                    <option value="intel">Intel (LE)</option>
                    <option value="motorola">Motorola (BE)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--t-text-muted)]">Value Type</span>
                  <select
                    value={signal.valueType}
                    onChange={(e) =>
                      setSignal({ ...signal, valueType: e.target.value as CanValueType })
                    }
                    className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1"
                  >
                    <option value="uint">Unsigned</option>
                    <option value="int">Signed (2&apos;s comp)</option>
                    <option value="float32">Float32</option>
                    <option value="float64">Float64</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--t-text-muted)]">Factor</span>
                  <input
                    type="number"
                    step="any"
                    value={signal.factor}
                    onChange={(e) =>
                      setSignal({ ...signal, factor: Number(e.target.value) || 0 })
                    }
                    className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--t-text-muted)]">Offset</span>
                  <input
                    type="number"
                    step="any"
                    value={signal.offset}
                    onChange={(e) =>
                      setSignal({ ...signal, offset: Number(e.target.value) || 0 })
                    }
                    className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
