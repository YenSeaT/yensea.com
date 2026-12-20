"use client";

import { useMemo, useState } from "react";
import { parseHexBytes } from "@/lib/bitscope/bytes";
import {
  DEFAULT_BITFIELD_SCHEMA,
  computeCrc16CcittFalse,
  computeCrc32,
  computeCrc8,
  computeSum8,
  computeXor8,
  validateAndDecodeBitfields,
  type BitfieldSchema,
} from "@/lib/bitscope/customBitfield";
import { triggerDownload } from "@/lib/diffReport";

const SCHEMA_STORAGE_KEY = "yensea.bitscope.schema.v1";

export function CustomBitfieldView() {
  const [hexInput, setHexInput] = useState("12 34 80 0A");
  const [endian, setEndian] = useState<"big" | "little">("big");
  const [schemaText, setSchemaText] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(SCHEMA_STORAGE_KEY);
      if (saved) return saved;
    }
    return JSON.stringify(DEFAULT_BITFIELD_SCHEMA, null, 2);
  });
  const [savedToast, setSavedToast] = useState(false);

  const parsedBytes = useMemo(() => parseHexBytes(hexInput), [hexInput]);
  const schemaParse = useMemo<{ schema: BitfieldSchema | null; error: string | null }>(() => {
    try {
      const obj = JSON.parse(schemaText) as BitfieldSchema;
      if (!obj || typeof obj.totalBits !== "number" || !Array.isArray(obj.fields)) {
        return { schema: null, error: "Schema must include totalBits (number) and fields (array)." };
      }
      return { schema: obj, error: null };
    } catch (err) {
      return { schema: null, error: err instanceof Error ? err.message : "Invalid JSON schema." };
    }
  }, [schemaText]);

  const decodedResult = useMemo(() => {
    if (!schemaParse.schema) return null;
    return validateAndDecodeBitfields(parsedBytes.bytes, schemaParse.schema, endian);
  }, [parsedBytes.bytes, schemaParse.schema, endian]);

  const crcStats = useMemo(() => {
    const b = parsedBytes.bytes;
    return {
      xor8: `0x${computeXor8(b).toString(16).toUpperCase().padStart(2, "0")}`,
      sum8: `0x${computeSum8(b).toString(16).toUpperCase().padStart(2, "0")}`,
      crc8: `0x${computeCrc8(b).toString(16).toUpperCase().padStart(2, "0")}`,
      crc16: `0x${computeCrc16CcittFalse(b).toString(16).toUpperCase().padStart(4, "0")}`,
      crc32: `0x${computeCrc32(b).toString(16).toUpperCase().padStart(8, "0")}`,
    };
  }, [parsedBytes.bytes]);

  const saveSchemaLocal = () => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(SCHEMA_STORAGE_KEY, schemaText);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1200);
  };

  const handleImportSchema = async (file: File | undefined) => {
    if (!file) return;
    setSchemaText(await file.text());
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4 font-mono text-xs">
      {/* Top Input + Endian + Checksums */}
      <div className="grid gap-3 lg:grid-cols-12">
        <div className="space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
              Register / Packet Hex
            </span>
            <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 text-[10px]">
              {(["big", "little"] as const).map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEndian(e)}
                  className={`rounded px-2 py-0.5 font-semibold capitalize ${
                    endian === e
                      ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                      : "text-[var(--t-text-muted)]"
                  }`}
                >
                  {e} Endian
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            placeholder="12 34 80 0A"
            className="h-9 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 text-sm font-semibold tracking-wider text-[var(--t-accent)] focus:border-[var(--t-accent)] focus:outline-none"
          />
          {parsedBytes.error && <div className="text-[11px] text-red-500">{parsedBytes.error}</div>}
        </div>

        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 lg:col-span-6">
          <div className="mb-2 text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
            Live Checksums &amp; CRCs ({parsedBytes.bytes.length} bytes)
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                ["XOR8", crcStats.xor8],
                ["Sum8", crcStats.sum8],
                ["CRC-8", crcStats.crc8],
                ["CRC-16", crcStats.crc16],
                ["CRC-32", crcStats.crc32],
              ] as const
            ).map(([label, val]) => (
              <div
                key={label}
                className="rounded border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2 py-1.5"
              >
                <div className="text-[9px] text-[var(--t-text-faint)]">{label}</div>
                <div className="text-[11px] font-bold text-[var(--t-text)]">{val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Schema Editor + Decoded Table */}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-12">
        <div className="flex flex-col space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
              JSON Bitfield Schema
            </span>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 hover:border-[var(--t-accent)]">
                Import
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => void handleImportSchema(e.target.files?.[0])}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    new Blob([schemaText], { type: "application/json;charset=utf-8" }),
                    "bitfield-schema.json"
                  )
                }
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 hover:border-[var(--t-accent)]"
              >
                Export
              </button>
              <button
                type="button"
                onClick={saveSchemaLocal}
                className="rounded bg-[var(--t-accent)] px-2 py-0.5 font-semibold text-white hover:bg-[var(--t-accent-hover)]"
              >
                {savedToast ? "Saved ✓" : "Save Local"}
              </button>
            </div>
          </div>

          <textarea
            value={schemaText}
            onChange={(e) => setSchemaText(e.target.value)}
            rows={14}
            spellCheck={false}
            className="min-h-[240px] flex-1 resize-none rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-2.5 text-[11px] text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
          />
          {schemaParse.error && (
            <div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-red-500">
              {schemaParse.error}
            </div>
          )}
        </div>

        <div className="flex flex-col space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 lg:col-span-7">
          <div className="text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
            Decoded Fields ({schemaParse.schema?.name ?? "—"})
          </div>

          {decodedResult && decodedResult.warnings.length > 0 && (
            <div className="rounded border border-amber-500/40 bg-[var(--diff-mod-bg)] p-2 text-[11px] text-[var(--diff-mod-text)]">
              {decodedResult.warnings.join(" · ")}
            </div>
          )}

          <div className="overflow-auto rounded border border-[var(--t-border-subtle)]">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Field</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Bits</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Type</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Raw</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {decodedResult?.decoded.map((item) => (
                  <tr key={item.def.name} className="hover:bg-[var(--t-surface-2)]/60">
                    <td className="px-3 py-2 font-semibold text-[var(--t-text)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.def.color ?? "#38bdf8" }}
                        />
                        {item.def.name}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[var(--t-text-muted)]">
                      {item.def.startBit} ({item.def.length}b)
                    </td>
                    <td className="px-3 py-2 text-[var(--t-text-muted)]">{item.def.type}</td>
                    <td className="px-3 py-2 text-[var(--t-text-muted)]">
                      {item.rawUnsigned.toString(10)}
                    </td>
                    <td className="px-3 py-2 font-bold text-[var(--t-accent)]">
                      {item.displayValue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
