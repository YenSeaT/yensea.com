"use client";

import { useMemo, useState } from "react";
import {
  ARINC429_LABELS,
  ARINC429_PRESETS,
  SAMPLE_BATCH_WORDS,
  SSM_MEANINGS,
  decodeArinc429,
  decodeBnrSigned,
  encodeArinc429,
  encodeBnrData19,
  fixOddParity,
  formatHexWord,
  parseBatchWords,
  parseHexWord,
  type ArincDataFormat,
} from "@/lib/arinc429";
import { triggerDownload } from "@/lib/diffReport";

type ArincSubTab = "single" | "batch" | "labels";

export function Arinc429Studio({
  onSendToBitfields,
}: {
  onSendToBitfields?: (hex: string) => void;
}) {
  const [subTab, setSubTab] = useState<ArincSubTab>("single");
  const [hexInput, setHexInput] = useState(ARINC429_PRESETS[0].hex);
  const [dataFormat, setDataFormat] = useState<ArincDataFormat>("BNR");
  const [sigBits, setSigBits] = useState<number>(17);
  const [resolution, setResolution] = useState<string>("1");
  const [unit, setUnit] = useState<string>("ft");
  const [autoOddParity, setAutoOddParity] = useState<boolean>(true);
  const [engValueInput, setEngValueInput] = useState<string>("35000");
  const [copiedHex, setCopiedHex] = useState(false);

  // Batch decoder state
  const [batchText, setBatchText] = useState<string>(SAMPLE_BATCH_WORDS);
  const [copiedBatch, setCopiedBatch] = useState(false);

  // Label dictionary state
  const [labelQuery, setLabelQuery] = useState("");

  const parsedWord = useMemo(() => parseHexWord(hexInput), [hexInput]);
  const decoded = useMemo(
    () => (parsedWord !== null ? decodeArinc429(parsedWord) : null),
    [parsedWord]
  );

  const resNum = useMemo(() => {
    const n = Number(resolution);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }, [resolution]);

  const bnr = useMemo(() => {
    if (!decoded) return null;
    return decodeBnrSigned(decoded.data19, sigBits, resNum);
  }, [decoded, sigBits, resNum]);

  const batchRows = useMemo(() => parseBatchWords(batchText), [batchText]);

  const filteredLabels = useMemo(() => {
    const q = labelQuery.trim().toLowerCase();
    if (!q) return ARINC429_LABELS;
    return ARINC429_LABELS.filter(
      (l) =>
        l.octal.includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.system.toLowerCase().includes(q) ||
        l.format.toLowerCase().includes(q)
    );
  }, [labelQuery]);

  const applyWord = (w: number, syncFormat = false) => {
    const next = w >>> 0;
    setHexInput(formatHexWord(next));
    if (syncFormat) {
      const info = decodeArinc429(next).labelInfo;
      if (info) {
        setDataFormat(info.format);
        if (info.sigBits) setSigBits(info.sigBits);
        if (info.resolution !== undefined) setResolution(String(info.resolution));
        setUnit(info.unit ?? "");
      }
    }
  };

  const toggleBit = (bitPos32to1: number) => {
    if (!decoded) return;
    const mask = (1 << (bitPos32to1 - 1)) >>> 0;
    applyWord((decoded.word ^ mask) >>> 0);
  };

  const handleApplyLabelOctal = (octal: string) => {
    if (!decoded) return;
    const w = encodeArinc429({
      labelOctal: octal,
      sdi: decoded.sdi,
      ssm: decoded.ssm,
      data19: decoded.data19,
      autoOddParity,
      parityBit: decoded.parityBit,
    });
    if (w !== null) applyWord(w, true);
  };

  const handleApplySdi = (sdi: number) => {
    if (!decoded) return;
    const w = encodeArinc429({
      labelOctal: decoded.arincLabelOctal,
      sdi,
      ssm: decoded.ssm,
      data19: decoded.data19,
      autoOddParity,
      parityBit: decoded.parityBit,
    });
    if (w !== null) applyWord(w);
  };

  const handleApplySsm = (ssm: number) => {
    if (!decoded) return;
    const w = encodeArinc429({
      labelOctal: decoded.arincLabelOctal,
      sdi: decoded.sdi,
      ssm,
      data19: decoded.data19,
      autoOddParity,
      parityBit: decoded.parityBit,
    });
    if (w !== null) applyWord(w);
  };

  const handleEncodeEngValue = () => {
    if (!decoded) return;
    const val = Number(engValueInput);
    if (!Number.isFinite(val)) return;
    const data19 = encodeBnrData19(val, sigBits, resNum);
    const w = encodeArinc429({
      labelOctal: decoded.arincLabelOctal,
      sdi: decoded.sdi,
      ssm: decoded.ssm,
      data19,
      autoOddParity,
      parityBit: decoded.parityBit,
    });
    if (w !== null) applyWord(w);
  };

  const handleCopyHex = () => {
    if (!decoded || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(decoded.hex);
    setCopiedHex(true);
    setTimeout(() => setCopiedHex(false), 1200);
  };

  const formatBatchValue = (row: ReturnType<typeof decodeArinc429>) => {
    const info = row.labelInfo;
    if (info?.format === "BCD") {
      return `${row.bcd.sign === "-" ? "-" : ""}${row.bcd.digits}${info.unit ? ` ${info.unit}` : ""}`;
    }
    if (info?.format === "BNR" && info.sigBits && info.resolution) {
      const val = decodeBnrSigned(row.data19, info.sigBits, info.resolution).scaled;
      return `${Number(val.toPrecision(6))}${info.unit ? ` ${info.unit}` : ""}`;
    }
    return `0x${row.data19.toString(16).toUpperCase()}`;
  };

  const exportBatchCsv = () => {
    const header = "Index,Hex,Label_Octal,Name,SDI,SSM,Parity,Raw_Data_Hex,Decoded_Value";
    const lines = batchRows.map((r, i) => {
      const cols = [
        String(i + 1),
        r.hex,
        r.arincLabelOctal,
        r.labelInfo?.name ?? "Unknown",
        String(r.sdi),
        r.ssmShort,
        r.oddParityValid ? "Odd (OK)" : "Even (ERR)",
        `0x${r.data19.toString(16).toUpperCase()}`,
        formatBatchValue(r),
      ];
      return cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(",");
    });
    triggerDownload(
      new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8" }),
      "arinc429-decoded.csv"
    );
  };

  const copyBatchTsv = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    const header = "#\tHex\tLabel\tName\tSDI\tSSM\tParity\tDecoded";
    const lines = batchRows.map(
      (r, i) =>
        `${i + 1}\t${r.hex}\t${r.arincLabelOctal}\t${r.labelInfo?.name ?? "Unknown"}\t${r.sdi}\t${r.ssmShort}\t${r.oddParityValid ? "ODD OK" : "EVEN ERR"}\t${formatBatchValue(r)}`
    );
    void navigator.clipboard.writeText([header, ...lines].join("\n"));
    setCopiedBatch(true);
    setTimeout(() => setCopiedBatch(false), 1200);
  };

  const bitColorClass = (bitPos: number, val: string) => {
    const on = val === "1";
    if (bitPos === 32) {
      return on
        ? "border-purple-500 bg-purple-500/25 text-purple-600 dark:text-purple-300"
        : "border-purple-500/35 bg-purple-500/5 text-purple-600/60 dark:text-purple-300/60";
    }
    if (bitPos >= 30) {
      return on
        ? "border-amber-500 bg-amber-500/25 text-amber-700 dark:text-amber-300"
        : "border-amber-500/35 bg-amber-500/5 text-amber-700/60 dark:text-amber-300/60";
    }
    if (bitPos >= 11) {
      return on
        ? "border-sky-500 bg-sky-500/25 text-sky-700 dark:text-sky-300"
        : "border-sky-500/35 bg-sky-500/5 text-sky-700/60 dark:text-sky-300/60";
    }
    if (bitPos >= 9) {
      return on
        ? "border-emerald-500 bg-emerald-500/25 text-emerald-700 dark:text-emerald-300"
        : "border-emerald-500/35 bg-emerald-500/5 text-emerald-700/60 dark:text-emerald-300/60";
    }
    return on
      ? "border-rose-500 bg-rose-500/25 text-rose-700 dark:text-rose-300"
      : "border-rose-500/35 bg-rose-500/5 text-rose-700/60 dark:text-rose-300/60";
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--t-bg)]">
      {/* Sub-toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-xs">
        <div className="inline-flex rounded-md border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5 font-mono text-[11px]">
          {(
            [
              { id: "single", label: "Single Word & Encoder" },
              { id: "batch", label: `Batch Decoder (${batchRows.length})` },
              { id: "labels", label: `Label Dictionary (${ARINC429_LABELS.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded px-2.5 py-1 font-medium transition-colors ${
                subTab === t.id
                  ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <select
            aria-label="Load ARINC 429 preset"
            defaultValue=""
            onChange={(e) => {
              const p = ARINC429_PRESETS.find((x) => x.hex === e.target.value);
              if (p) {
                applyWord(parseHexWord(p.hex)!, true);
                setSubTab("single");
              }
              e.target.value = "";
            }}
            className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 text-[11px] text-[var(--t-text)]"
          >
            <option value="" disabled>
              Load Preset…
            </option>
            {ARINC429_PRESETS.map((p) => (
              <option key={p.label} value={p.hex}>
                {p.label}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--t-text-muted)]">
            <input
              type="checkbox"
              checked={autoOddParity}
              onChange={(e) => setAutoOddParity(e.target.checked)}
              className="accent-[var(--t-accent)]"
            />
            <span>Auto odd parity</span>
          </label>
        </div>
      </div>

      {/* SINGLE WORD & ENCODER */}
      {subTab === "single" && (
        <div className="min-h-0 flex-1 overflow-auto p-4 space-y-4">
          {/* Hex input bar */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[var(--t-text-muted)]">
              32-Bit Word
            </span>
            <input
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              placeholder="0x804A12C5"
              className="h-8 w-44 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 font-mono text-sm font-bold text-[var(--t-accent)] focus:border-[var(--t-accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopyHex}
              disabled={!decoded}
              className="h-8 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[11px] text-[var(--t-text)] hover:border-[var(--t-accent)] disabled:opacity-40"
            >
              {copiedHex ? "Copied ✓" : "Copy Hex"}
            </button>
            <button
              type="button"
              disabled={!decoded || decoded.oddParityValid}
              onClick={() => decoded && applyWord(fixOddParity(decoded.word))}
              className="h-8 rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2.5 font-mono text-[11px] font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white disabled:opacity-40"
            >
              Fix Odd Parity
            </button>
            {onSendToBitfields && decoded && (
              <button
                type="button"
                onClick={() => onSendToBitfields(decoded.hex.replace(/^0x/i, "").replace(/(.{2})(?=.)/g, "$1 "))}
                className="h-8 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[11px] text-[var(--t-text)] hover:border-[var(--t-accent)] hover:text-[var(--t-accent)]"
              >
                Send to Bitfields →
              </button>
            )}

            {decoded && (
              <div className="ml-auto flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span
                  className={`rounded px-2 py-0.5 font-semibold ${
                    decoded.oddParityValid
                      ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                      : "bg-[var(--diff-mod-bg)] text-[var(--diff-mod-text)]"
                  }`}
                >
                  {decoded.oddParityValid ? "✓ Odd Parity Valid" : "⚠ Even Parity"}
                </span>
                {decoded.labelInfo && (
                  <span className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text)]">
                    <strong className="text-[var(--t-accent)]">{decoded.arincLabelOctal}</strong> ·{" "}
                    {decoded.labelInfo.name}
                  </span>
                )}
              </div>
            )}
          </div>

          {!decoded ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 font-mono text-xs text-red-500">
              Enter 1 to 8 hexadecimal digits (0–9, A–F). Spaces and underscores are ignored.
            </div>
          ) : (
            <>
              {/* Interactive 32-bit toggle ruler */}
              <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[var(--t-text-muted)]">
                  <span className="font-semibold uppercase text-[var(--t-text)]">
                    Interactive 32-Bit Ruler (click any bit to toggle)
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-purple-600 dark:text-purple-300">■ P (32)</span>
                    <span className="text-amber-600 dark:text-amber-300">■ SSM (31–30)</span>
                    <span className="text-sky-600 dark:text-sky-300">■ DATA (29–11)</span>
                    <span className="text-emerald-600 dark:text-emerald-300">■ SDI (10–9)</span>
                    <span className="text-rose-600 dark:text-rose-300">■ LBL (8–1)</span>
                  </div>
                </div>

                <div className="overflow-x-auto pb-1">
                  <div className="inline-flex min-w-full gap-1">
                    {Array.from({ length: 32 }, (_, idx) => {
                      const bitPos = 32 - idx;
                      const bitChar = decoded.binary32[idx];
                      const groupGap =
                        bitPos === 31 || bitPos === 29 || bitPos === 10 || bitPos === 8;
                      return (
                        <button
                          key={bitPos}
                          type="button"
                          onClick={() => toggleBit(bitPos)}
                          title={`Toggle Bit ${bitPos} (currently ${bitChar})`}
                          className={`flex h-11 w-7 shrink-0 flex-col items-center justify-center rounded border font-mono transition-transform hover:-translate-y-0.5 ${
                            groupGap ? "ml-2" : ""
                          } ${bitColorClass(bitPos, bitChar)}`}
                        >
                          <span className="text-[8px] opacity-75">{bitPos}</span>
                          <span className="text-xs font-bold">{bitChar}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Decoded fields & Two-way Encoder */}
              <div className="grid gap-3 lg:grid-cols-12">
                {/* Left: Field Breakdown & Format Decoder */}
                <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                  <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs">
                    <div className="text-[10px] uppercase text-[var(--t-text-muted)]">
                      ARINC Label (Bits 1–8, Bit-Reversed)
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-xl font-bold text-[var(--t-accent)]">
                        {decoded.arincLabelOctal}
                      </span>
                      <span className="text-[10px] text-[var(--t-text-faint)]">
                        octal · raw {decoded.rawLabelOctal}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-[var(--t-text)]">
                      {decoded.labelInfo ? (
                        <>
                          {decoded.labelInfo.name}{" "}
                          <span className="text-[var(--t-text-faint)]">
                            ({decoded.labelInfo.system})
                          </span>
                        </>
                      ) : (
                        <span className="text-[var(--t-text-faint)]">
                          Custom / unlisted label
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs">
                    <div className="text-[10px] uppercase text-[var(--t-text-muted)]">
                      SDI (Bits 9–10) &amp; Parity (Bit 32)
                    </div>
                    <div className="mt-1 flex items-center gap-4">
                      <div>
                        <div className="text-xl font-bold text-[var(--t-text)]">
                          SDI {decoded.sdi}
                        </div>
                        <div className="text-[10px] text-[var(--t-text-faint)]">
                          bin {decoded.sdi.toString(2).padStart(2, "0")}
                        </div>
                      </div>
                      <div className="h-8 w-px bg-[var(--t-border)]" />
                      <div>
                        <div className="text-xl font-bold text-[var(--t-text)]">
                          P = {decoded.parityBit}
                        </div>
                        <div
                          className={`text-[10px] ${
                            decoded.oddParityValid
                              ? "text-[var(--diff-add-text)]"
                              : "text-[var(--diff-mod-text)]"
                          }`}
                        >
                          {decoded.oddParityValid ? "Odd (valid)" : "Even (warn)"}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs sm:col-span-2">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] uppercase text-[var(--t-text-muted)]">
                        19-Bit Data Field (Bits 11–29) · Raw {decoded.data19} (0x
                        {decoded.data19.toString(16).toUpperCase()})
                      </span>
                      <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 text-[10px]">
                        {(["BNR", "BCD", "DISC"] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setDataFormat(fmt)}
                            className={`rounded px-2 py-0.5 font-semibold ${
                              dataFormat === fmt
                                ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                                : "text-[var(--t-text-muted)]"
                            }`}
                          >
                            {fmt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {dataFormat === "BNR" && bnr && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] p-2.5">
                          <div>
                            <div className="text-[10px] text-[var(--t-text-muted)]">
                              Scaled Engineering Value
                            </div>
                            <div className="text-xl font-bold text-[var(--t-accent)]">
                              {Number(bnr.scaled.toPrecision(7))}{" "}
                              <span className="text-xs font-normal text-[var(--t-text-muted)]">
                                {unit}
                              </span>
                            </div>
                          </div>
                          <div className="ml-auto text-right text-[10px] text-[var(--t-text-muted)]">
                            <div>Signed int: {bnr.signedInt}</div>
                            <div>SSM: {decoded.ssmShort}</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          <label className="space-y-1">
                            <span className="block text-[10px] text-[var(--t-text-muted)]">
                              Sig Bits (1–19)
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={19}
                              value={sigBits}
                              onChange={(e) =>
                                setSigBits(Math.max(1, Math.min(19, Number(e.target.value) || 1)))
                              }
                              className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[var(--t-text)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="block text-[10px] text-[var(--t-text-muted)]">
                              Resolution (LSB)
                            </span>
                            <input
                              type="text"
                              value={resolution}
                              onChange={(e) => setResolution(e.target.value)}
                              className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[var(--t-text)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="block text-[10px] text-[var(--t-text-muted)]">
                              Unit
                            </span>
                            <input
                              type="text"
                              value={unit}
                              onChange={(e) => setUnit(e.target.value)}
                              className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[var(--t-text)]"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {dataFormat === "BCD" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] p-3">
                        <div>
                          <div className="text-[10px] text-[var(--t-text-muted)]">
                            5-Digit BCD Value
                          </div>
                          <div className="text-2xl font-bold text-[var(--t-accent)]">
                            {decoded.bcd.sign === "-" ? "-" : ""}
                            {decoded.bcd.digits}{" "}
                            <span className="text-xs font-normal text-[var(--t-text-muted)]">
                              {unit}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            decoded.bcd.valid
                              ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                              : "bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]"
                          }`}
                        >
                          {decoded.bcd.valid ? "Valid BCD nibbles" : "Invalid nibble (> 9)"}
                        </span>
                      </div>
                    )}

                    {dataFormat === "DISC" && (
                      <div className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] p-2.5">
                        <div className="mb-1.5 text-[10px] text-[var(--t-text-muted)]">
                          Active Discrete Bits (29 → 11)
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {Array.from({ length: 19 }, (_, idx) => {
                            const bitPos = 29 - idx;
                            const isOn = ((decoded.data19 >>> (18 - idx)) & 1) === 1;
                            return (
                              <button
                                key={bitPos}
                                type="button"
                                onClick={() => toggleBit(bitPos)}
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isOn
                                    ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                                    : "border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-faint)]"
                                }`}
                              >
                                b{bitPos}:{isOn ? "1" : "0"}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-xs sm:col-span-2">
                    <div className="text-[10px] uppercase text-[var(--t-text-muted)]">
                      SSM (Bits 30–31) · Raw IEEE-754 Float32
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--t-text)]">{decoded.ssmDesc}</span>
                      <span className="text-[11px] text-[var(--t-text-muted)]">
                        float32:{" "}
                        <strong className="text-[var(--t-text)]">
                          {Number.isFinite(decoded.floatVal)
                            ? decoded.floatVal.toPrecision(6)
                            : String(decoded.floatVal)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Quick Encoder */}
                <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3.5 font-mono text-xs lg:col-span-5 space-y-3">
                  <div className="border-b border-[var(--t-border-subtle)] pb-2 text-[11px] font-semibold uppercase text-[var(--t-text)]">
                    Quick Word Encoder
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-1">
                      <span className="block text-[10px] text-[var(--t-text-muted)]">
                        Label (Octal 000–377)
                      </span>
                      <input
                        type="text"
                        defaultValue={decoded.arincLabelOctal}
                        key={decoded.arincLabelOctal}
                        onBlur={(e) => handleApplyLabelOctal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleApplyLabelOctal(e.currentTarget.value);
                        }}
                        className="h-8 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-xs text-[var(--t-text)]"
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="block text-[10px] text-[var(--t-text-muted)]">SDI (0–3)</span>
                      <select
                        value={decoded.sdi}
                        onChange={(e) => handleApplySdi(Number(e.target.value))}
                        className="h-8 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-xs text-[var(--t-text)]"
                      >
                        {[0, 1, 2, 3].map((v) => (
                          <option key={v} value={v}>
                            {v} ({v.toString(2).padStart(2, "0")})
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="block text-[10px] text-[var(--t-text-muted)]">SSM (0–3)</span>
                    <select
                      value={decoded.ssm}
                      onChange={(e) => handleApplySsm(Number(e.target.value))}
                      className="h-8 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-xs text-[var(--t-text)]"
                    >
                      {[0, 1, 2, 3].map((v) => (
                        <option key={v} value={v}>
                          {SSM_MEANINGS[v].desc}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1">
                    <span className="block text-[10px] text-[var(--t-text-muted)]">
                      Encode BNR Engineering Value ({sigBits} bits @ {resolution} {unit || "unit"}
                      /LSB)
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        step="any"
                        value={engValueInput}
                        onChange={(e) => setEngValueInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleEncodeEngValue();
                        }}
                        className="h-8 flex-1 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-xs text-[var(--t-text)]"
                      />
                      <button
                        type="button"
                        onClick={handleEncodeEngValue}
                        className="h-8 rounded bg-[var(--t-accent)] px-3 text-[11px] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
                      >
                        Encode
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] p-2.5 text-[10px] text-[var(--t-text-muted)]">
                    Tip: Click any bit in the ruler above to inject single-bit faults and test
                    parity detection. Press <strong>Enter</strong> after typing an octal label.
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* BATCH DECODER */}
      {subTab === "batch" && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-[var(--t-text-muted)]">
              Paste hex words separated by newlines, spaces, or commas:
            </span>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => setBatchText(SAMPLE_BATCH_WORDS)}
                className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 text-[var(--t-text)] hover:border-[var(--t-accent)]"
              >
                Load Sample
              </button>
              <button
                type="button"
                disabled={batchRows.length === 0}
                onClick={copyBatchTsv}
                className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 text-[var(--t-text)] hover:border-[var(--t-accent)] disabled:opacity-40"
              >
                {copiedBatch ? "Copied ✓" : "Copy TSV"}
              </button>
              <button
                type="button"
                disabled={batchRows.length === 0}
                onClick={exportBatchCsv}
                className="h-7 rounded bg-[var(--t-accent)] px-2.5 font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-40"
              >
                Export CSV
              </button>
            </div>
          </div>

          <textarea
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
            rows={4}
            spellCheck={false}
            placeholder="0x804A12C5&#10;0x..."
            className="shrink-0 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] p-2.5 font-mono text-xs text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
          />

          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-10 border-b border-[var(--t-border)] px-2.5 py-2">#</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2">Hex Word</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2">Label</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2">Name</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2">SDI</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2">SSM</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2">Parity</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2">Decoded Value</th>
                  <th className="border-b border-[var(--t-border)] px-2.5 py-2 text-right">
                    Inspect
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {batchRows.map((row, idx) => (
                  <tr
                    key={`${row.hex}-${idx}`}
                    className="hover:bg-[var(--t-surface-2)]/70"
                  >
                    <td className="px-2.5 py-1.5 text-[var(--t-text-faint)]">{idx + 1}</td>
                    <td className="px-2.5 py-1.5 font-semibold text-[var(--t-accent)]">
                      {row.hex}
                    </td>
                    <td className="px-2.5 py-1.5 font-bold text-[var(--t-text)]">
                      {row.arincLabelOctal}
                    </td>
                    <td className="px-2.5 py-1.5 text-[var(--t-text)]">
                      {row.labelInfo?.name ?? "—"}
                    </td>
                    <td className="px-2.5 py-1.5 text-[var(--t-text-muted)]">{row.sdi}</td>
                    <td className="px-2.5 py-1.5 text-[var(--t-text-muted)]">{row.ssmShort}</td>
                    <td className="px-2.5 py-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          row.oddParityValid
                            ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                            : "bg-[var(--diff-mod-bg)] text-[var(--diff-mod-text)]"
                        }`}
                      >
                        {row.oddParityValid ? "ODD" : "EVEN"}
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 font-medium text-[var(--t-text)]">
                      {formatBatchValue(row)}
                    </td>
                    <td className="px-2.5 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          applyWord(row.word, true);
                          setSubTab("single");
                        }}
                        className="font-semibold text-[var(--t-accent)] hover:underline"
                      >
                        Open →
                      </button>
                    </td>
                  </tr>
                ))}
                {batchRows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-[var(--t-text-faint)]">
                      No valid 32-bit hex words found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LABEL DICTIONARY */}
      {subTab === "labels" && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <input
              type="text"
              value={labelQuery}
              onChange={(e) => setLabelQuery(e.target.value)}
              placeholder="Search octal (e.g. 203), name (Mach, Heading), or system (ADIRU)…"
              className="h-8 w-full max-w-md rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-3 font-mono text-xs text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
            />
            <span className="font-mono text-[11px] text-[var(--t-text-muted)]">
              {filteredLabels.length} / {ARINC429_LABELS.length} labels
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-20 border-b border-[var(--t-border)] px-3 py-2">Octal</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Parameter Name</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">System</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Format</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Unit / Range</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {filteredLabels.map((l) => (
                  <tr key={l.octal} className="hover:bg-[var(--t-surface-2)]/70">
                    <td className="px-3 py-1.5 font-bold text-[var(--t-accent)]">{l.octal}</td>
                    <td className="px-3 py-1.5 text-[var(--t-text)]">{l.name}</td>
                    <td className="px-3 py-1.5 text-[var(--t-text-muted)]">{l.system}</td>
                    <td className="px-3 py-1.5">
                      <span className="rounded bg-[var(--t-surface-3)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--t-text)]">
                        {l.format}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 text-[var(--t-text-muted)]">
                      {[l.unit, l.range].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          const baseWord = decoded?.word ?? 0;
                          const w = encodeArinc429({
                            labelOctal: l.octal,
                            sdi: (baseWord >>> 8) & 0x3,
                            ssm: (baseWord >>> 29) & 0x3,
                            data19: (baseWord >>> 10) & 0x7ffff,
                            autoOddParity,
                          });
                          if (w !== null) {
                            applyWord(w, true);
                            setSubTab("single");
                          }
                        }}
                        className="font-semibold text-[var(--t-accent)] hover:underline"
                      >
                        Use Label →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
