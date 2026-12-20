"use client";

import { useMemo, useState } from "react";
import {
  ARINC429_LABELS,
  ARINC429_PRESETS,
  ARINC_ICD_AI_PROMPT,
  SAMPLE_BATCH_WORDS,
  SSM_MEANINGS,
  decodeArinc429,
  decodeArincMixedFields,
  decodeBnrSigned,
  encodeArinc429,
  encodeBnrData19,
  exportArincIcdCsv,
  fixOddParity,
  formatDiscBitsInput,
  formatHexWord,
  parseArincIcdCsv,
  parseBatchWords,
  parseDiscBitsInput,
  parseHexWord,
  type ArincDataFormat,
  type ArincLabelInfo,
  type ArincPackedField,
} from "@/lib/arinc429";
import { ArincFieldBuilder } from "@/components/tools/ArincFieldBuilder";
import { triggerDownload } from "@/lib/diffReport";

type ArincSubTab = "single" | "batch" | "labels";
const CUSTOM_ICD_STORAGE_KEY = "yensea.bitscope.arinc429.icd.v1";

export function Arinc429Studio({
  onSendToBitfields,
}: {
  onSendToBitfields?: (hex: string) => void;
}) {
  const [subTab, setSubTab] = useState<ArincSubTab>("single");
  const [hexInput, setHexInput] = useState(ARINC429_PRESETS[0].hex);
  const [selectedPreset, setSelectedPreset] = useState(ARINC429_PRESETS[0].hex);
  const [dataFormat, setDataFormat] = useState<ArincDataFormat>("BNR");
  const [sigBits, setSigBits] = useState<number>(17);
  const [bnrMsb, setBnrMsb] = useState<number>(29);
  const [resolution, setResolution] = useState<string>("1");
  const [bnrOffset, setBnrOffset] = useState<string>("0");
  const [unit, setUnit] = useState<string>("ft");
  const [autoOddParity, setAutoOddParity] = useState<boolean>(true);
  const [engValueInput, setEngValueInput] = useState<string>("35000");
  const [copiedHex, setCopiedHex] = useState(false);

  // Batch decoder state
  const [batchText, setBatchText] = useState<string>(SAMPLE_BATCH_WORDS);
  const [copiedBatch, setCopiedBatch] = useState(false);

  // Label dictionary & custom ICD state
  const [labelQuery, setLabelQuery] = useState("");
  const [customLabels, setCustomLabels] = useState<ArincLabelInfo[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(CUSTOM_ICD_STORAGE_KEY);
        if (raw) return JSON.parse(raw) as ArincLabelInfo[];
      } catch {
        // ignore bad localStorage
      }
    }
    return [];
  });
  const [icdToast, setIcdToast] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [draftOctal, setDraftOctal] = useState("272");
  const [draftName, setDraftName] = useState("");
  const [draftSystem, setDraftSystem] = useState("Custom");
  const [draftFormat, setDraftFormat] = useState<ArincDataFormat>("BNR");
  const [draftSigBits, setDraftSigBits] = useState("15");
  const [draftStartBit, setDraftStartBit] = useState("29");
  const [draftRes, setDraftRes] = useState("0.01");
  const [draftOffset, setDraftOffset] = useState("0");
  const [draftUnit, setDraftUnit] = useState("");
  const [draftDiscBits, setDraftDiscBits] = useState("");
  const [draftFields, setDraftFields] = useState<ArincPackedField[]>([]);
  const [draftSdiMap, setDraftSdiMap] = useState<Record<string, string> | undefined>(undefined);
  const [draftSsmMap, setDraftSsmMap] = useState<Record<string, string> | undefined>(undefined);

  const flashIcd = (msg: string) => {
    setIcdToast(msg);
    setTimeout(() => setIcdToast((cur) => (cur === msg ? null : cur)), 1800);
  };

  const saveCustomLabels = (next: ArincLabelInfo[]) => {
    setCustomLabels(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(CUSTOM_ICD_STORAGE_KEY, JSON.stringify(next));
    }
  };

  const customLabelMap = useMemo(() => {
    const map = new Map<string, ArincLabelInfo>();
    for (const l of customLabels) map.set(l.octal.padStart(3, "0"), { ...l, isCustom: true });
    return map;
  }, [customLabels]);

  const mergedLabels = useMemo(() => {
    const map = new Map<string, ArincLabelInfo>();
    for (const l of ARINC429_LABELS) map.set(l.octal, l);
    for (const l of customLabels) map.set(l.octal.padStart(3, "0"), { ...l, isCustom: true });
    return Array.from(map.values()).sort((a, b) => a.octal.localeCompare(b.octal));
  }, [customLabels]);

  const parsedWord = useMemo(() => parseHexWord(hexInput), [hexInput]);
  const decoded = useMemo(() => {
    if (parsedWord === null) return null;
    const base = decodeArinc429(parsedWord);
    const overridden = customLabelMap.get(base.arincLabelOctal);
    return overridden ? { ...base, labelInfo: overridden } : base;
  }, [parsedWord, customLabelMap]);

  const resNum = useMemo(() => {
    const n = Number(resolution);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }, [resolution]);

  const bnr = useMemo(() => {
    if (!decoded) return null;
    const off = Number(bnrOffset);
    return decodeBnrSigned(
      decoded.data19,
      sigBits,
      resNum,
      bnrMsb,
      Number.isFinite(off) ? off : 0
    );
  }, [decoded, sigBits, resNum, bnrMsb, bnrOffset]);

  const batchRows = useMemo(
    () =>
      parseBatchWords(batchText).map((r) => {
        const overridden = customLabelMap.get(r.arincLabelOctal);
        return overridden ? { ...r, labelInfo: overridden } : r;
      }),
    [batchText, customLabelMap]
  );

  const filteredLabels = useMemo(() => {
    const q = labelQuery.trim().toLowerCase();
    if (!q) return mergedLabels;
    return mergedLabels.filter(
      (l) =>
        l.octal.includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.system.toLowerCase().includes(q) ||
        l.format.toLowerCase().includes(q)
    );
  }, [labelQuery, mergedLabels]);

  const handleImportIcd = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      let imported: ArincLabelInfo[] = [];
      if (file.name.toLowerCase().endsWith(".csv")) {
        imported = parseArincIcdCsv(text);
      } else {
        const parsed = JSON.parse(text) as ArincLabelInfo[];
        if (!Array.isArray(parsed)) throw new Error("JSON must be an array of label definitions.");
        imported = parsed
          .filter((l) => l && typeof l.octal === "string" && /^[0-7]{1,3}$/.test(l.octal.trim()))
          .map((l) => ({ ...l, octal: l.octal.trim().padStart(3, "0"), isCustom: true }));
      }
      if (imported.length === 0) {
        flashIcd("No valid labels found");
        return;
      }
      const nextMap = new Map<string, ArincLabelInfo>();
      for (const l of customLabels) nextMap.set(l.octal.padStart(3, "0"), l);
      for (const l of imported) nextMap.set(l.octal, l);
      saveCustomLabels(Array.from(nextMap.values()));
      flashIcd(`Imported ${imported.length} label(s)`);
    } catch {
      flashIcd("Invalid ICD file");
    }
  };

  const handleSaveDraftLabel = () => {
    const oct = draftOctal.trim().padStart(3, "0");
    if (!/^[0-7]{3}$/.test(oct)) {
      flashIcd("Octal must be 000–377");
      return;
    }
    const entry: ArincLabelInfo = {
      octal: oct,
      name: draftName.trim() || `Label ${oct}`,
      system: draftSystem.trim() || "Custom",
      format: draftFormat,
      startBit:
        draftFormat === "BNR" || draftFormat === "BCD"
          ? Math.max(11, Math.min(29, Number(draftStartBit) || 29))
          : undefined,
      sigBits:
        draftFormat === "BNR" || draftFormat === "BCD"
          ? Math.max(1, Math.min(19, Number(draftSigBits) || 15))
          : undefined,
      resolution: draftFormat === "BNR" ? Number(draftRes) || 1 : undefined,
      offset: draftFormat === "BNR" ? Number(draftOffset) || 0 : undefined,
      unit: draftUnit.trim() || undefined,
      discBits: draftFormat === "DISC" ? parseDiscBitsInput(draftDiscBits) : undefined,
      fields: draftFormat === "MIXED" ? draftFields : undefined,
      sdiMap: draftSdiMap,
      ssmMap: draftSsmMap,
      isCustom: true,
    };
    const next = [...customLabels.filter((l) => l.octal.padStart(3, "0") !== oct), entry];
    saveCustomLabels(next);
    setShowAddForm(false);
    flashIcd(`Saved label ${oct}`);
  };

  const applyWord = (w: number, syncFormat = false) => {
    const next = w >>> 0;
    setHexInput(formatHexWord(next));
    if (syncFormat) {
      const info = decodeArinc429(next).labelInfo;
      if (info) {
        setDataFormat(info.format);
        setBnrMsb(info.startBit ?? 29);
        if (info.sigBits) setSigBits(info.sigBits);
        if (info.resolution !== undefined) setResolution(String(info.resolution));
        setBnrOffset(String(info.offset ?? 0));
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
    if (info?.format === "MIXED" && info.fields?.length) {
      return decodeArincMixedFields(row.word, info.fields, true)
        .map((m) => `${m.field.name}=${m.value}`)
        .join(" · ");
    }
    if (info?.format === "BCD") {
      return `${row.bcd.sign === "-" ? "-" : ""}${row.bcd.digits}${info.unit ? ` ${info.unit}` : ""}`;
    }
    if (info?.format === "BNR" && info.sigBits && info.resolution) {
      const val = decodeBnrSigned(row.data19, info.sigBits, info.resolution).scaled;
      return `${Number(val.toPrecision(6))}${info.unit ? ` ${info.unit}` : ""}`;
    }
    return `0x${row.data19.toString(16).toUpperCase()}`;
  };

  const openDefineLabel = (octal: string) => {
    setDraftOctal(octal);
    setDraftName("");
    setDraftSystem("Custom");
    setDraftFormat("BNR");
    setDraftDiscBits("");
    setShowAddForm(true);
    setLabelQuery("");
    setSubTab("labels");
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
              { id: "labels", label: `Label Dictionary (${mergedLabels.length})` },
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
            value={selectedPreset}
            onChange={(e) => {
              const p = ARINC429_PRESETS.find((x) => x.hex === e.target.value);
              if (p) {
                setSelectedPreset(p.hex);
                applyWord(parseHexWord(p.hex)!, true);
                setSubTab("single");
              }
            }}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1 text-[11px] text-[var(--t-text)]"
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
                {decoded.labelInfo ? (
                  <span className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text)]">
                    <strong className="text-[var(--t-accent)]">{decoded.arincLabelOctal}</strong> ·{" "}
                    {decoded.labelInfo.name}{" "}
                    <span className="ml-1 rounded bg-[var(--t-surface-3)] px-1 text-[9px] text-[var(--t-text-muted)]">
                      {decoded.labelInfo.isCustom ? "Custom ICD" : "Built-in ICD"}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded bg-[var(--diff-mod-bg)] px-2 py-0.5 text-[var(--diff-mod-text)]">
                    <span>⚠ Unknown label {decoded.arincLabelOctal}</span>
                    <button
                      type="button"
                      onClick={() => openDefineLabel(decoded.arincLabelOctal)}
                      className="rounded bg-[var(--t-accent)] px-1.5 py-0.5 text-[9px] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
                    >
                      + Define in ICD
                    </button>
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
                          {decoded.labelInfo?.sdiMap?.[String(decoded.sdi)]
                            ? `${decoded.labelInfo.sdiMap[String(decoded.sdi)]} · bin ${decoded.sdi.toString(2).padStart(2, "0")}`
                            : `bin ${decoded.sdi.toString(2).padStart(2, "0")}`}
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
                        {(["BNR", "BCD", "DISC", "MIXED"] as const).map((fmt) => (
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

                        <div className="grid grid-cols-5 gap-2 text-[11px]">
                          <label className="space-y-1">
                            <span className="block text-[10px] text-[var(--t-text-muted)]">
                              MSB (11–29)
                            </span>
                            <input
                              type="number"
                              min={11}
                              max={29}
                              value={bnrMsb}
                              onChange={(e) =>
                                setBnrMsb(Math.max(11, Math.min(29, Number(e.target.value) || 29)))
                              }
                              className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[var(--t-text)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="block text-[10px] text-[var(--t-text-muted)]">
                              Length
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
                              Resolution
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
                              Offset
                            </span>
                            <input
                              type="text"
                              value={bnrOffset}
                              onChange={(e) => setBnrOffset(e.target.value)}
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

                    {dataFormat === "MIXED" && (
                      <div className="overflow-auto rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)]">
                        {decoded.labelInfo?.fields?.length ? (
                          <table className="w-full border-collapse text-left text-[11px]">
                            <thead className="bg-[var(--t-surface)] text-[10px] uppercase text-[var(--t-text-muted)]">
                              <tr>
                                <th className="border-b border-[var(--t-border-subtle)] px-2.5 py-1.5">Field</th>
                                <th className="border-b border-[var(--t-border-subtle)] px-2.5 py-1.5">Bits</th>
                                <th className="border-b border-[var(--t-border-subtle)] px-2.5 py-1.5">Type</th>
                                <th className="border-b border-[var(--t-border-subtle)] px-2.5 py-1.5">Raw</th>
                                <th className="border-b border-[var(--t-border-subtle)] px-2.5 py-1.5">Value</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--t-border-subtle)]">
                              {decodeArincMixedFields(decoded.word, decoded.labelInfo.fields, true).map((m) => (
                                <tr key={m.field.name}>
                                  <td className="px-2.5 py-1.5 font-semibold text-[var(--t-text)]">
                                    <span className="inline-flex items-center gap-1.5">
                                      {m.field.color && (
                                        <span
                                          className="h-2 w-2 rounded-full"
                                          style={{ backgroundColor: m.field.color }}
                                        />
                                      )}
                                      {m.field.name}
                                      {m.field.group && (
                                        <span className="rounded bg-[var(--t-surface-3)] px-1 text-[8px] font-normal text-[var(--t-text-muted)]">
                                          {m.field.group}
                                        </span>
                                      )}
                                    </span>
                                  </td>
                                  <td className="px-2.5 py-1.5 text-[var(--t-text-muted)]">
                                    b{m.field.startBit}..{m.field.startBit - m.field.length + 1} ({m.field.length}b)
                                  </td>
                                  <td className="px-2.5 py-1.5 text-[var(--t-text-muted)]">{m.field.type}</td>
                                  <td className="px-2.5 py-1.5 text-[var(--t-text-muted)]">{m.raw}</td>
                                  <td className="px-2.5 py-1.5 font-bold text-[var(--t-accent)]">{m.value}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <div className="p-3 text-[11px] text-[var(--t-text-muted)]">
                            No packed field definitions on label {decoded.arincLabelOctal}. Try preset{" "}
                            <strong>274 · Packed Status (Mixed Fields)</strong> or import a custom ICD.
                          </div>
                        )}
                      </div>
                    )}

                    {dataFormat === "DISC" && (
                      <div className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] p-2.5">
                        <div className="mb-1.5 text-[10px] text-[var(--t-text-muted)]">
                          Active Discrete Bits (29 → 11)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from({ length: 19 }, (_, idx) => {
                            const bitPos = 29 - idx;
                            const isOn = ((decoded.data19 >>> (18 - idx)) & 1) === 1;
                            const bitName = decoded.labelInfo?.discBits?.[String(bitPos)];
                            return (
                              <button
                                key={bitPos}
                                type="button"
                                onClick={() => toggleBit(bitPos)}
                                title={bitName ? `Bit ${bitPos}: ${bitName}` : `Toggle Bit ${bitPos}`}
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                  isOn
                                    ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                                    : "border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-faint)]"
                                }`}
                              >
                                b{bitPos}:{isOn ? "1" : "0"}
                                {bitName ? ` · ${bitName}` : ""}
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
                        className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1.5 text-xs text-[var(--t-text)]"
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
                      className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1.5 text-xs text-[var(--t-text)]"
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
                      {row.labelInfo ? (
                        <>
                          {row.labelInfo.name}
                          {row.labelInfo.isCustom && (
                            <span className="ml-1.5 rounded bg-[var(--t-accent-soft)] px-1 text-[8px] font-semibold text-[var(--t-accent)]">
                              ICD
                            </span>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openDefineLabel(row.arincLabelOctal)}
                          className="rounded bg-[var(--diff-mod-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--diff-mod-text)] hover:underline"
                        >
                          ⚠ Unknown — Define →
                        </button>
                      )}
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

      {/* LABEL DICTIONARY & CUSTOM ICD */}
      {subTab === "labels" && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <input
              type="text"
              value={labelQuery}
              onChange={(e) => setLabelQuery(e.target.value)}
              placeholder="Search octal (e.g. 203), name (Mach, Heading), or system (ADIRU)…"
              className="h-8 w-full max-w-sm rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-3 text-xs text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {icdToast && (
                <span className="rounded bg-[var(--diff-add-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--diff-add-text)]">
                  {icdToast}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="h-7 rounded bg-[var(--t-accent)] px-2.5 text-[10px] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
              >
                {showAddForm ? "Close Form" : "+ Add Label"}
              </button>
              <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1 text-[10px] hover:border-[var(--t-accent)]">
                Import ICD (.json/.csv)
                <input
                  type="file"
                  accept=".json,.csv"
                  className="hidden"
                  onChange={(e) => void handleImportIcd(e.target.files?.[0])}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    new Blob([JSON.stringify(mergedLabels, null, 2)], {
                      type: "application/json;charset=utf-8",
                    }),
                    "arinc429-icd.json"
                  )
                }
                className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 text-[10px] hover:border-[var(--t-accent)]"
              >
                Export .json
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    new Blob([exportArincIcdCsv(mergedLabels)], {
                      type: "text/csv;charset=utf-8",
                    }),
                    "arinc429-icd.csv"
                  )
                }
                className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 text-[10px] hover:border-[var(--t-accent)]"
              >
                Export .csv
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    void navigator.clipboard.writeText(ARINC_ICD_AI_PROMPT);
                    flashIcd("Copied AI prompt");
                  }
                }}
                className="h-7 rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2 text-[10px] font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white"
              >
                Copy AI Prompt
              </button>
              {customLabels.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    saveCustomLabels([]);
                    flashIcd("Cleared custom ICD");
                  }}
                  className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 text-[10px] text-[var(--t-text-muted)] hover:border-red-500 hover:text-red-500"
                >
                  Reset ({customLabels.length})
                </button>
              )}
            </div>
          </div>

          {showAddForm && (
            <div className="grid shrink-0 gap-2 rounded-xl border border-[var(--t-accent)]/40 bg-[var(--t-surface)] p-3 font-mono text-[11px] sm:grid-cols-6">
              <label className="space-y-1">
                <span className="text-[10px] text-[var(--t-text-muted)]">Octal (000–377)</span>
                <input
                  type="text"
                  value={draftOctal}
                  onChange={(e) => setDraftOctal(e.target.value)}
                  className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[10px] text-[var(--t-text-muted)]">Parameter Name</span>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Custom Altitude"
                  className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[var(--t-text-muted)]">System</span>
                <input
                  type="text"
                  value={draftSystem}
                  onChange={(e) => setDraftSystem(e.target.value)}
                  className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[var(--t-text-muted)]">Format</span>
                <select
                  value={draftFormat}
                  onChange={(e) => setDraftFormat(e.target.value as ArincDataFormat)}
                  className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px]"
                >
                  <option value="BNR">BNR</option>
                  <option value="BCD">BCD</option>
                  <option value="DISC">DISC</option>
                  <option value="MIXED">MIXED (Bitfields)</option>
                </select>
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleSaveDraftLabel}
                  className="h-7 w-full rounded bg-[var(--t-accent)] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
                >
                  Save Label
                </button>
              </div>
              {(draftFormat === "BNR" || draftFormat === "BCD") && (
                <>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[var(--t-text-muted)]">
                      MSB / Start Bit (11–29)
                    </span>
                    <input
                      type="number"
                      min={11}
                      max={29}
                      value={draftStartBit}
                      onChange={(e) => setDraftStartBit(e.target.value)}
                      className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[var(--t-text-muted)]">
                      Length (Bits 1–19)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={19}
                      value={draftSigBits}
                      onChange={(e) => setDraftSigBits(e.target.value)}
                      className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                    />
                  </label>
                  {draftFormat === "BNR" && (
                    <>
                      <label className="space-y-1">
                        <span className="text-[10px] text-[var(--t-text-muted)]">
                          Resolution (LSB)
                        </span>
                        <input
                          type="text"
                          value={draftRes}
                          onChange={(e) => setDraftRes(e.target.value)}
                          className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[10px] text-[var(--t-text-muted)]">Offset</span>
                        <input
                          type="text"
                          value={draftOffset}
                          onChange={(e) => setDraftOffset(e.target.value)}
                          className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                        />
                      </label>
                    </>
                  )}
                  <label className="space-y-1">
                    <span className="text-[10px] text-[var(--t-text-muted)]">Unit</span>
                    <input
                      type="text"
                      value={draftUnit}
                      onChange={(e) => setDraftUnit(e.target.value)}
                      placeholder="deg"
                      className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                    />
                  </label>
                </>
              )}
              {draftFormat === "MIXED" && (
                <ArincFieldBuilder
                  fields={draftFields}
                  onChange={setDraftFields}
                  sdiMap={draftSdiMap}
                  onSdiMapChange={setDraftSdiMap}
                  ssmMap={draftSsmMap}
                  onSsmMapChange={setDraftSsmMap}
                />
              )}
              {draftFormat === "DISC" && (
                <label className="space-y-1 sm:col-span-6">
                  <span className="text-[10px] text-[var(--t-text-muted)]">
                    Named Discrete Bits (comma-separated, e.g. 11:WOW_ON_GND, 12:GEAR_DOWN)
                  </span>
                  <input
                    type="text"
                    value={draftDiscBits}
                    onChange={(e) => setDraftDiscBits(e.target.value)}
                    placeholder="11:WOW_ON_GND, 12:GEAR_DOWN, 13:ENG_FIRE"
                    className="h-7 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2"
                  />
                </label>
              )}
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-20 border-b border-[var(--t-border)] px-3 py-2">Octal</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Parameter Name</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">System</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Format</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Unit / Range / Bits</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {filteredLabels.map((l) => (
                  <tr key={l.octal} className="hover:bg-[var(--t-surface-2)]/70">
                    <td className="px-3 py-1.5 font-bold text-[var(--t-accent)]">
                      {l.octal}
                      {l.isCustom && (
                        <span className="ml-1.5 rounded bg-[var(--t-accent-soft)] px-1 text-[8px] font-semibold text-[var(--t-accent)]">
                          ICD
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-[var(--t-text)]">{l.name}</td>
                    <td className="px-3 py-1.5 text-[var(--t-text-muted)]">{l.system}</td>
                    <td className="px-3 py-1.5">
                      <span className="rounded bg-[var(--t-surface-3)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--t-text)]">
                        {l.format}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 text-[var(--t-text-muted)]">
                      {l.discBits
                        ? `${Object.keys(l.discBits).length} named bits`
                        : [l.unit, l.range].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftOctal(l.octal);
                          setDraftName(l.name);
                          setDraftSystem(l.system);
                          setDraftFormat(l.format);
                          setDraftStartBit(String(l.startBit ?? 29));
                          setDraftSigBits(String(l.sigBits ?? 15));
                          setDraftRes(String(l.resolution ?? 1));
                          setDraftOffset(String(l.offset ?? 0));
                          setDraftUnit(l.unit ?? "");
                          setDraftDiscBits(formatDiscBitsInput(l.discBits));
                          setDraftFields(l.fields ? [...l.fields] : []);
                          setDraftSdiMap(l.sdiMap ? { ...l.sdiMap } : undefined);
                          setDraftSsmMap(l.ssmMap ? { ...l.ssmMap } : undefined);
                          setShowAddForm(true);
                        }}
                        className="text-[10px] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
                      >
                        Edit
                      </button>
                      {l.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            saveCustomLabels(
                              customLabels.filter((x) => x.octal.padStart(3, "0") !== l.octal)
                            )
                          }
                          className="text-[10px] text-[var(--t-text-faint)] hover:text-red-500"
                        >
                          Del
                        </button>
                      )}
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
                        Use →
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
