"use client";

import { useMemo, useState } from "react";
import {
  formatAsciiPreview,
  formatHexBytes,
  parseHexBytes,
  toMarkdownTable,
} from "@/lib/bitscope/bytes";
import { UDS_PRESETS, decodeUdsFrame } from "@/lib/bitscope/uds";
import { CrcStrip } from "@/components/tools/bitscope/CrcStrip";

export function UdsDecoderView({
  onSendToBitfields,
}: {
  onSendToBitfields?: (hex: string) => void;
}) {
  const [input, setInput] = useState(UDS_PRESETS[0].hex);
  const [selectedPreset, setSelectedPreset] = useState(UDS_PRESETS[0].hex);
  const [stripIsoTp, setStripIsoTp] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const parsed = useMemo(() => parseHexBytes(input), [input]);
  const decoded = useMemo(
    () => decodeUdsFrame(parsed.bytes, stripIsoTp),
    [parsed.bytes, stripIsoTp]
  );

  const copy = (key: string, text: string) => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1200);
  };

  const mdReport = useMemo(() => {
    const rows: string[][] = [
      ["Classification", decoded.frameType.toUpperCase()],
      ["Service", decoded.serviceName],
      [
        "SID",
        decoded.sid !== null ? `0x${decoded.sid.toString(16).toUpperCase().padStart(2, "0")}` : "—",
      ],
    ];
    if (decoded.subFunction !== null) {
      rows.push([
        "Sub-Function",
        `0x${decoded.subFunction.toString(16).toUpperCase().padStart(2, "0")}${decoded.suppressPositiveResponse ? " (SPR 0x80)" : ""}`,
      ]);
    }
    if (decoded.did !== null) {
      rows.push([
        "DID",
        `0x${decoded.did.toString(16).toUpperCase().padStart(4, "0")}${decoded.didName ? ` (${decoded.didName})` : ""}`,
      ]);
    }
    if (decoded.nrc !== null) {
      rows.push([
        "NRC",
        `0x${decoded.nrc.toString(16).toUpperCase().padStart(2, "0")} — ${decoded.nrcDesc ?? ""}`,
      ]);
    }
    return toMarkdownTable(["Field", "Value"], rows);
  }, [decoded]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4 font-mono text-xs">
      {/* Input Bar */}
      <div className="space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
            UDS (ISO 14229) Hex Payload
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--t-text-muted)]">
              <input
                type="checkbox"
                checked={stripIsoTp}
                onChange={(e) => setStripIsoTp(e.target.checked)}
                className="accent-[var(--t-accent)]"
              />
              <span>Strip ISO-TP SF prefix</span>
            </label>
            <select
              aria-label="Load UDS preset"
              value={selectedPreset}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedPreset(e.target.value);
                  setInput(e.target.value);
                }
              }}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px]"
            >
              <option value="" disabled>
                Load Preset…
              </option>
              {UDS_PRESETS.map((p) => (
                <option key={p.label} value={p.hex}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => copy("md", mdReport)}
              className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[10px] hover:border-[var(--t-accent)]"
            >
              {copied === "md" ? "Copied ✓" : "Copy Markdown"}
            </button>
            {onSendToBitfields && decoded.bytes.length > 0 && (
              <button
                type="button"
                onClick={() => onSendToBitfields(formatHexBytes(decoded.payloadBytes.length > 0 ? decoded.payloadBytes : decoded.bytes))}
                className="h-7 rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2 text-[10px] font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white"
              >
                Send to Bitfields →
              </button>
            )}
          </div>
        </div>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="22 F1 90 or 7F 22 31"
          className="h-9 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 text-sm font-semibold tracking-wider text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
        />
        {parsed.error && <div className="text-[11px] text-red-500">{parsed.error}</div>}
      </div>

      <CrcStrip bytes={decoded.bytes} label="Frame CRC" />

      {/* Classification Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
          <div className="text-[10px] uppercase text-[var(--t-text-muted)]">Classification</div>
          <div className="mt-1 flex items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 text-xs font-bold uppercase ${
                decoded.frameType === "positive"
                  ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                  : decoded.frameType === "negative"
                    ? "bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]"
                    : decoded.frameType === "request"
                      ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                      : "bg-[var(--t-surface-3)] text-[var(--t-text-muted)]"
              }`}
            >
              {decoded.frameType}
            </span>
            {decoded.isoTpStripped && (
              <span className="text-[10px] text-[var(--t-text-faint)]">ISO-TP stripped</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 sm:col-span-2">
          <div className="text-[10px] uppercase text-[var(--t-text-muted)]">Service (SID)</div>
          <div className="mt-1 text-base font-bold text-[var(--t-text)]">
            {decoded.sid !== null
              ? `0x${decoded.sid.toString(16).toUpperCase().padStart(2, "0")}`
              : "—"}{" "}
            <span className="text-[var(--t-accent)]">{decoded.serviceName}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
          <div className="text-[10px] uppercase text-[var(--t-text-muted)]">
            {decoded.frameType === "negative" ? "NRC" : decoded.did !== null ? "DID" : "Sub-Function"}
          </div>
          <div className="mt-1 text-sm font-bold text-[var(--t-text)]">
            {decoded.nrc !== null
              ? `0x${decoded.nrc.toString(16).toUpperCase().padStart(2, "0")}`
              : decoded.did !== null
                ? `0x${decoded.did.toString(16).toUpperCase().padStart(4, "0")}`
                : decoded.subFunction !== null
                  ? `0x${decoded.subFunction.toString(16).toUpperCase().padStart(2, "0")}${decoded.suppressPositiveResponse ? " (SPR)" : ""}`
                  : "—"}
          </div>
          {(decoded.nrcDesc || decoded.didName) && (
            <div className="mt-0.5 text-[10px] text-[var(--t-text-muted)]">
              {decoded.nrcDesc ?? decoded.didName}
            </div>
          )}
        </div>
      </div>

      {/* Payload & ASCII Preview */}
      {decoded.payloadBytes.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
            <div className="mb-1 text-[10px] uppercase text-[var(--t-text-muted)]">
              Data Payload ({decoded.payloadBytes.length} bytes)
            </div>
            <div className="break-all rounded bg-[var(--t-surface-2)] p-2 text-xs text-[var(--t-text)]">
              {formatHexBytes(decoded.payloadBytes)}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
            <div className="mb-1 text-[10px] uppercase text-[var(--t-text-muted)]">
              ASCII / UTF-8 Preview
            </div>
            <div className="break-all rounded bg-[var(--t-surface-2)] p-2 text-xs font-bold tracking-widest text-[var(--t-accent)]">
              {formatAsciiPreview(decoded.payloadBytes)}
            </div>
          </div>
        </div>
      )}

      {/* Decoded DTCs */}
      {decoded.dtcs.length > 0 && (
        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
          <div className="mb-2 text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
            Decoded DTCs ({decoded.dtcs.length})
          </div>
          <div className="space-y-1.5">
            {decoded.dtcs.map((d, i) => (
              <div
                key={`${d.code}-${i}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 py-2"
              >
                <div>
                  <span className="text-sm font-bold text-[var(--diff-del-text)]">{d.code}</span>
                  <span className="ml-2 text-[10px] text-[var(--t-text-faint)]">
                    raw {d.rawHex} · status 0x{d.statusByte.toString(16).toUpperCase().padStart(2, "0")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {d.flags.map((f) => (
                    <span
                      key={f}
                      className="rounded bg-[var(--diff-mod-bg)] px-1.5 py-0.5 text-[10px] text-[var(--diff-mod-text)]"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
