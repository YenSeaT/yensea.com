"use client";

import { useEffect, useMemo, useState } from "react";
import { parseHexBytes } from "@/lib/bitscope/bytes";
import {
  BITFIELD_PRESETS,
  DEFAULT_BITFIELD_SCHEMA,
  validateAndDecodeBitfields,
  type BitfieldDef,
  type BitfieldOrder,
  type BitfieldSchema,
  type BitfieldType,
} from "@/lib/bitscope/customBitfield";
import { CrcStrip } from "@/components/tools/bitscope/CrcStrip";
import { triggerDownload } from "@/lib/diffReport";

const LIBRARY_STORAGE_KEY = "yensea.bitscope.library.v1";
const FIELD_COLORS = ["#38bdf8", "#4ade80", "#f87171", "#f59e0b", "#a855f7", "#22d3ee", "#fb923c", "#84cc16"];

const AI_CONVERSION_PROMPT = `Convert the following ICD / register table into a valid BitScope JSON Schema (compatible with yensea.com/tools/bitscope/).

Rules:
- Output ONLY valid JSON matching this structure:
  {
    "name": "Short Descriptive Name",
    "totalBits": 32,
    "bitOrder": "msb0",
    "fields": [
      {
        "name": "FieldName",
        "startBit": 0,
        "length": 4,
        "type": "uint | int | bool | enum | hex | float32",
        "scale": 1,
        "offset": 0,
        "unit": "",
        "enumMap": { "0": "INIT", "1": "RUN" },
        "color": "#38bdf8"
      }
    ]
  }
- Supported field types: "uint", "int" (two's complement), "bool" (1-bit), "enum" (requires enumMap with string keys), "hex", "float32" (requires length 32).
- "bitOrder": use "msb0" when bit 0 is the most-significant bit (big-endian register spec), or "lsb0" when bit 0 is the least-significant bit (e.g. ARINC 429 / C bitfields).
- Ensure no overlapping bit ranges and every field stays inside [0, totalBits - 1].
- Use distinct hex colors from: #38bdf8, #4ade80, #f87171, #f59e0b, #a855f7, #22d3ee, #fb923c, #84cc16.

Here is my ICD / register specification:
<<< PASTE YOUR ICD TABLE OR TEXT HERE >>>`;

const MARKDOWN_SCHEMA_DOC = `# BitScope Common JSON Bitfield Schema

The BitScope JSON schema is **protocol-agnostic** and works for any binary register or packet:
ARINC 429 (32-bit), CAN / CAN FD (up to 64 bytes), UDS payloads, SPI/I2C/UART frames, or custom ICD words.

| Key | Type | Required | Description |
| --- | --- | --- | --- |
| \`name\` | string | Yes | Display name for this register or packet |
| \`totalBits\` | number | Yes | Total width in bits (8, 16, 32, 64, or any N×8) |
| \`bitOrder\` | \`"msb0" \| "lsb0"\` | Yes | \`msb0\` = bit 0 is MSB; \`lsb0\` = bit 0 is LSB |
| \`fields\` | array | Yes | List of field definitions |
| \`fields[].name\` | string | Yes | Signal/field name |
| \`fields[].startBit\` | number | Yes | Starting bit index in the chosen \`bitOrder\` |
| \`fields[].length\` | number | Yes | Bit length (1–64; 32 for \`float32\`) |
| \`fields[].type\` | string | Yes | \`uint\`, \`int\`, \`bool\`, \`enum\`, \`hex\`, or \`float32\` |
| \`fields[].scale\` | number | No | Multiplier (default \`1\`) |
| \`fields[].offset\` | number | No | Added after scale (default \`0\`) |
| \`fields[].unit\` | string | No | Engineering unit string (e.g. \`°C\`, \`ft\`, \`rpm\`) |
| \`fields[].enumMap\` | object | No | String key-value map for \`enum\` fields |
| \`fields[].color\` | string | No | CSS hex color for the bit-ruler and table dot |
`;

function formatEnumInput(enumMap?: Record<string, string>): string {
  if (!enumMap) return "";
  return Object.entries(enumMap)
    .map(([k, v]) => `${k}:${v}`)
    .join(", ");
}

function parseEnumInput(raw: string): Record<string, string> | undefined {
  const map: Record<string, string> = {};
  for (const part of raw.split(",")) {
    const idx = part.indexOf(":");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k && v) map[k] = v;
  }
  return Object.keys(map).length > 0 ? map : undefined;
}

export interface BitfieldHandoff {
  rev: number;
  hex: string;
  endian?: "big" | "little";
  totalBits?: number;
}

export function CustomBitfieldView({ handoff }: { handoff?: BitfieldHandoff | null }) {
  const [hexInput, setHexInput] = useState(BITFIELD_PRESETS[0].hex);
  const [selectedPreset, setSelectedPreset] = useState(BITFIELD_PRESETS[0].id);
  const [endian, setEndian] = useState<"big" | "little">(BITFIELD_PRESETS[0].endian);
  const [streamMode, setStreamMode] = useState<"single" | "stream">("stream");
  const [editorMode, setEditorMode] = useState<"visual" | "json" | "docs">("visual");
  const [schemaText, setSchemaText] = useState<string>(() =>
    JSON.stringify(DEFAULT_BITFIELD_SCHEMA, null, 2)
  );
  const [library, setLibrary] = useState<Record<string, string>>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
        if (raw) return JSON.parse(raw) as Record<string, string>;
      } catch {
        // ignore bad localStorage
      }
    }
    return {};
  });
  const [toast, setToast] = useState<string | null>(null);
  const [selectedFieldName, setSelectedFieldName] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 1500);
  };

  useEffect(() => {
    if (!handoff?.hex) return;
    queueMicrotask(() => {
      setHexInput(handoff.hex);
      if (handoff.endian) setEndian(handoff.endian);
      flash("Loaded bytes from previous tab");
    });
  }, [handoff]);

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

  const schema = schemaParse.schema;

  const decodedResult = useMemo(() => {
    if (!schema) return null;
    return validateAndDecodeBitfields(parsedBytes.bytes, schema, endian);
  }, [parsedBytes.bytes, schema, endian]);

  const streamFrames = useMemo(() => {
    if (!schema) return [];
    const frameBytes = Math.max(1, Math.ceil(schema.totalBits / 8));
    const out: { index: number; slice: number[]; decoded: ReturnType<typeof validateAndDecodeBitfields> }[] = [];
    for (let offset = 0, idx = 1; offset + frameBytes <= parsedBytes.bytes.length; offset += frameBytes, idx++) {
      const slice = parsedBytes.bytes.slice(offset, offset + frameBytes);
      out.push({
        index: idx,
        slice,
        decoded: validateAndDecodeBitfields(slice, schema, endian),
      });
    }
    return out;
  }, [parsedBytes.bytes, schema, endian]);

  const commitSchema = (next: BitfieldSchema) => {
    setSchemaText(JSON.stringify(next, null, 2));
  };

  const updateField = (idx: number, patch: Partial<BitfieldDef>) => {
    if (!schema) return;
    const nextFields = schema.fields.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    commitSchema({ ...schema, fields: nextFields });
  };

  const addField = () => {
    if (!schema) return;
    const nextStart = schema.fields.reduce(
      (max, f) => Math.max(max, f.startBit + f.length),
      0
    );
    const startBit = Math.min(nextStart, Math.max(0, schema.totalBits - 1));
    const color = FIELD_COLORS[schema.fields.length % FIELD_COLORS.length];
    commitSchema({
      ...schema,
      fields: [
        ...schema.fields,
        {
          name: `Field_${schema.fields.length + 1}`,
          startBit,
          length: Math.max(1, Math.min(4, schema.totalBits - startBit)),
          type: "uint",
          color,
        },
      ],
    });
  };

  const removeField = (idx: number) => {
    if (!schema) return;
    commitSchema({ ...schema, fields: schema.fields.filter((_, i) => i !== idx) });
  };

  const saveToLibrary = () => {
    if (!schema) return;
    const key = schema.name.trim() || "Untitled ICD";
    const next = { ...library, [key]: schemaText };
    setLibrary(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(next));
    }
    flash(`Saved "${key}"`);
  };

  const copyText = (text: string, msg: string) => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(text);
    flash(msg);
  };

  const handleImportSchema = async (file: File | undefined) => {
    if (!file) return;
    setSchemaText(await file.text());
    flash(`Imported ${file.name}`);
  };

  const libraryKeys = Object.keys(library);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4 font-mono text-xs">
      {/* Top Bar: Hex + Endian + ICD Library */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
            Hex
          </span>
          <input
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            placeholder="12 34 80 0A"
            className="h-8 w-56 max-w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 text-sm font-semibold tracking-wider text-[var(--t-accent)] focus:border-[var(--t-accent)] focus:outline-none"
          />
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
          {parsedBytes.error && <span className="text-[11px] text-red-500">{parsedBytes.error}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span className="rounded bg-[var(--diff-add-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--diff-add-text)]">
              {toast}
            </span>
          )}
          <select
            aria-label="Load Bitfield Preset"
            value={selectedPreset}
            onChange={(e) => {
              const p = BITFIELD_PRESETS.find((x) => x.id === e.target.value);
              if (p) {
                setSelectedPreset(p.id);
                setHexInput(p.hex);
                setEndian(p.endian);
                setSchemaText(JSON.stringify(p.schema, null, 2));
                flash(`Loaded ${p.schema.name}`);
              }
            }}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] text-[var(--t-text)]"
          >
            <option value="" disabled>
              Examples…
            </option>
            {BITFIELD_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setStreamMode("single")}
              className={`rounded px-2 py-0.5 font-semibold ${
                streamMode === "single"
                  ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "text-[var(--t-text-muted)]"
              }`}
            >
              Single
            </button>
            <button
              type="button"
              onClick={() => setStreamMode("stream")}
              className={`rounded px-2 py-0.5 font-semibold ${
                streamMode === "stream"
                  ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "text-[var(--t-text-muted)]"
              }`}
            >
              Stream ({streamFrames.length})
            </button>
          </div>
          <select
            aria-label="Load saved ICD schema"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value;
              if (val === "__default__") {
                setSchemaText(JSON.stringify(DEFAULT_BITFIELD_SCHEMA, null, 2));
              } else if (library[val]) {
                setSchemaText(library[val]);
              }
              e.target.value = "";
            }}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] text-[var(--t-text)]"
          >
            <option value="" disabled>
              ICD Library ({libraryKeys.length})…
            </option>
            <option value="__default__">Default: Status Register</option>
            {libraryKeys.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={saveToLibrary}
            disabled={!schema}
            className="h-7 rounded bg-[var(--t-accent)] px-2.5 text-[10px] font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-40"
          >
            Save to Library
          </button>
        </div>
      </div>

      {/* Shared Compact CRC Strip */}
      <CrcStrip bytes={parsedBytes.bytes} />

      {/* Repeating Stream Table (when multiple frames are pasted) */}
      {streamMode === "stream" && schema && streamFrames.length > 0 && (
        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
          <div className="mb-2 flex items-center justify-between text-[10px] text-[var(--t-text-muted)]">
            <span className="font-semibold uppercase text-[var(--t-text)]">
              Repeating Byte Stream ({streamFrames.length} × {Math.ceil(schema.totalBits / 8)}B frames decoded)
            </span>
            <span>
              Total: {parsedBytes.bytes.length} B
            </span>
          </div>
          <div className="overflow-auto rounded border border-[var(--t-border-subtle)]">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead className="bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-12 border-b border-[var(--t-border)] px-2 py-1.5">#</th>
                  <th className="border-b border-[var(--t-border)] px-2 py-1.5">Frame Hex</th>
                  {schema.fields.map((f) => (
                    <th key={f.name} className="border-b border-[var(--t-border)] px-2 py-1.5">
                      {f.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {streamFrames.map((fr) => (
                  <tr key={fr.index} className="hover:bg-[var(--t-surface-2)]/50">
                    <td className="px-2 py-1.5 font-semibold text-[var(--t-text-faint)]">
                      #{fr.index}
                    </td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-[10px] text-[var(--t-text-muted)]">
                      {fr.slice.map((b) => b.toString(16).toUpperCase().padStart(2, "0")).join(" ")}
                    </td>
                    {fr.decoded.decoded.map((item) => (
                      <td
                        key={item.def.name}
                        className="whitespace-nowrap px-2 py-1.5 font-semibold text-[var(--t-accent)]"
                      >
                        {item.displayValue}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Interactive Color-Coded Bit-Ruler */}
      {schema && decodedResult && (
        <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--t-text-muted)]">
            <span className="font-semibold uppercase text-[var(--t-text)]">
              Bit-Ruler ({schema.totalBits} bits · {schema.bitOrder.toUpperCase()})
            </span>
            <div className="flex flex-wrap gap-2">
              {decodedResult.decoded.map((item) => (
                <button
                  key={item.def.name}
                  type="button"
                  onClick={() => setSelectedFieldName(item.def.name)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[var(--t-surface-2)]"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.def.color ?? "#38bdf8" }}
                  />
                  <span className="text-[var(--t-text)]">{item.def.name}</span>
                  <span className="font-semibold text-[var(--t-accent)]">{item.displayValue}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="flex gap-0.5">
              {Array.from({ length: Math.min(schema.totalBits, 64) }, (_, idx) => {
                const ownerColor = decodedResult.bitOwner[idx];
                const labelBit =
                  schema.bitOrder === "msb0" ? idx : schema.totalBits - 1 - idx;
                return (
                  <div
                    key={idx}
                    style={
                      ownerColor
                        ? {
                            borderColor: ownerColor,
                            backgroundColor: `${ownerColor}2b`,
                          }
                        : undefined
                    }
                    className={`flex h-7 w-6 shrink-0 items-center justify-center rounded-sm border text-[9px] font-semibold ${
                      idx > 0 && idx % 8 === 0 ? "ml-1.5" : ""
                    } ${
                      ownerColor
                        ? "text-[var(--t-text)]"
                        : "border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] text-[var(--t-text-faint)]"
                    }`}
                    title={`Bit ${labelBit}`}
                  >
                    {labelBit}
                  </div>
                );
              })}
            </div>
          </div>
          {decodedResult.warnings.length > 0 && (
            <div className="mt-2 rounded border border-amber-500/40 bg-[var(--diff-mod-bg)] px-2.5 py-1.5 text-[11px] text-[var(--diff-mod-text)]">
              {decodedResult.warnings.join(" · ")}
            </div>
          )}
        </div>
      )}

      {/* Editor Mode Bar: Visual | JSON | Docs & AI Prompt */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5">
          <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5 text-[10px]">
            {(
              [
                { id: "visual", label: "Visual Editor" },
                { id: "json", label: "JSON Schema" },
                { id: "docs", label: "Docs & AI Prompt" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setEditorMode(m.id)}
                className={`rounded px-2.5 py-1 font-semibold ${
                  editorMode === m.id
                    ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                    : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            {editorMode === "visual" && schema && (
              <button
                type="button"
                onClick={addField}
                className="rounded bg-[var(--t-accent)] px-2.5 py-1 font-semibold text-white hover:bg-[var(--t-accent-hover)]"
              >
                + Add Field
              </button>
            )}
            <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1 hover:border-[var(--t-accent)]">
              Import .json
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
                  `${(schema?.name ?? "bitfield-schema").toLowerCase().replace(/[^a-z0-9_-]+/g, "-")}.json`
                )
              }
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1 hover:border-[var(--t-accent)]"
            >
              Export .json
            </button>
          </div>
        </div>

        {/* VISUAL EDITOR */}
        {editorMode === "visual" && schema && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--t-border-subtle)] px-3 py-2 text-[11px]">
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] text-[var(--t-text-muted)]">Name</span>
                <input
                  type="text"
                  value={schema.name}
                  onChange={(e) => commitSchema({ ...schema, name: e.target.value })}
                  className="h-7 w-44 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[var(--t-text)]"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] text-[var(--t-text-muted)]">Bits</span>
                  <select
                    value={schema.totalBits}
                    onChange={(e) => commitSchema({ ...schema, totalBits: Number(e.target.value) })}
                    className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[var(--t-text)]"
                  >
                  {[8, 16, 32, 64].map((w) => (
                    <option key={w} value={w}>
                      {w}-bit
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] text-[var(--t-text-muted)]">Bit Order</span>
                <select
                  value={schema.bitOrder}
                  onChange={(e) =>
                    commitSchema({ ...schema, bitOrder: e.target.value as BitfieldOrder })
                  }
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[var(--t-text)]"
                >
                  <option value="msb0">MSB0 (bit 0 = MSB)</option>
                  <option value="lsb0">LSB0 (bit 0 = LSB)</option>
                </select>
              </label>
            </div>

            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead className="sticky top-0 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                  <tr>
                    <th className="w-9 border-b border-[var(--t-border)] px-2 py-2" />
                    <th className="border-b border-[var(--t-border)] px-2 py-2">Field Name</th>
                    <th className="w-16 border-b border-[var(--t-border)] px-2 py-2">Start</th>
                    <th className="w-16 border-b border-[var(--t-border)] px-2 py-2">Len</th>
                    <th className="w-24 border-b border-[var(--t-border)] px-2 py-2">Type</th>
                    <th className="w-16 border-b border-[var(--t-border)] px-2 py-2">Scale</th>
                    <th className="w-16 border-b border-[var(--t-border)] px-2 py-2">Offset</th>
                    <th className="w-16 border-b border-[var(--t-border)] px-2 py-2">Unit</th>
                    <th className="border-b border-[var(--t-border)] px-2 py-2">Enum (0:OFF, 1:ON)</th>
                    <th className="border-b border-[var(--t-border)] px-2 py-2">Decoded</th>
                    <th className="w-10 border-b border-[var(--t-border)] px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--t-border-subtle)]">
                  {schema.fields.map((f, idx) => {
                    const dec = decodedResult?.decoded[idx];
                    const hasWarn = dec?.overlap || dec?.outOfBounds;
                    return (
                      <tr
                        key={idx}
                        className={`${
                          hasWarn
                            ? "bg-[var(--diff-mod-bg)]/50"
                            : selectedFieldName === f.name
                              ? "bg-[var(--t-accent-soft)]/50"
                              : "hover:bg-[var(--t-surface-2)]/40"
                        }`}
                      >
                        <td className="px-2 py-1.5">
                          <input
                            type="color"
                            aria-label={`${f.name} color`}
                            value={f.color ?? "#38bdf8"}
                            onChange={(e) => updateField(idx, { color: e.target.value })}
                            className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            value={f.name}
                            onChange={(e) => updateField(idx, { name: e.target.value })}
                            className="h-6 w-28 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            value={f.startBit}
                            onChange={(e) =>
                              updateField(idx, { startBit: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="h-6 w-12 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            min={1}
                            max={64}
                            value={f.length}
                            onChange={(e) =>
                              updateField(idx, { length: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="h-6 w-12 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <select
                            value={f.type}
                            onChange={(e) =>
                              updateField(idx, { type: e.target.value as BitfieldType })
                            }
                            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5 py-0.5 text-[11px]"
                          >
                            {(["uint", "int", "bool", "enum", "hex", "float32"] as const).map(
                              (t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="any"
                            value={f.scale ?? ""}
                            placeholder="1"
                            onChange={(e) =>
                              updateField(idx, {
                                scale: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="h-6 w-14 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="any"
                            value={f.offset ?? ""}
                            placeholder="0"
                            onChange={(e) =>
                              updateField(idx, {
                                offset: e.target.value === "" ? undefined : Number(e.target.value),
                              })
                            }
                            className="h-6 w-14 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            value={f.unit ?? ""}
                            placeholder="°C"
                            onChange={(e) =>
                              updateField(idx, { unit: e.target.value || undefined })
                            }
                            className="h-6 w-12 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="text"
                            defaultValue={formatEnumInput(f.enumMap)}
                            placeholder="0:INIT, 1:RUN"
                            onBlur={(e) =>
                              updateField(idx, { enumMap: parseEnumInput(e.target.value) })
                            }
                            className="h-6 w-32 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5"
                          />
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 font-bold text-[var(--t-accent)]">
                          {dec?.displayValue ?? "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => removeField(idx)}
                            title="Delete field"
                            className="rounded px-1.5 py-0.5 text-[var(--t-text-faint)] hover:bg-red-500/15 hover:text-red-500"
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* JSON EDITOR */}
        {editorMode === "json" && (
          <div className="flex flex-1 flex-col p-3 space-y-2">
            <textarea
              value={schemaText}
              onChange={(e) => setSchemaText(e.target.value)}
              rows={16}
              spellCheck={false}
              className="min-h-[260px] flex-1 resize-none rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-3 text-[11px] text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
            />
            {schemaParse.error && (
              <div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-red-500">
                {schemaParse.error}
              </div>
            )}
          </div>
        )}

        {/* DOCS & AI PROMPT */}
        {editorMode === "docs" && (
          <div className="grid flex-1 gap-4 overflow-auto p-4 lg:grid-cols-2">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase text-[var(--t-text)]">
                  Common JSON Schema Reference
                </h3>
                <button
                  type="button"
                  onClick={() => copyText(MARKDOWN_SCHEMA_DOC, "Copied Markdown spec")}
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1 text-[10px] hover:border-[var(--t-accent)]"
                >
                  Copy Spec (.md)
                </button>
              </div>
              <p className="font-sans text-xs text-[var(--t-text-muted)]">
                This JSON schema is <strong>protocol-agnostic</strong> — use it for{" "}
                <strong className="text-[var(--t-text)]">ARINC 429</strong>,{" "}
                <strong className="text-[var(--t-text)]">CAN / CAN FD</strong>,{" "}
                <strong className="text-[var(--t-text)]">UDS payloads</strong>, SPI/UART frames, or
                any proprietary avionics ICD word.
              </p>
              <pre className="overflow-auto rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] p-3 text-[10px] leading-relaxed text-[var(--t-text)]">
                {MARKDOWN_SCHEMA_DOC}
              </pre>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase text-[var(--t-text)]">
                  AI ICD Conversion Prompt
                </h3>
                <button
                  type="button"
                  onClick={() => copyText(AI_CONVERSION_PROMPT, "Copied AI prompt")}
                  className="rounded bg-[var(--t-accent)] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
                >
                  Copy Prompt
                </button>
              </div>
              <p className="font-sans text-xs text-[var(--t-text-muted)]">
                Paste this prompt into any approved AI assistant along with your ICD/register table
                to generate a ready-to-import BitScope <code>.json</code> schema.
              </p>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] p-3 text-[10px] leading-relaxed text-[var(--t-text)]">
                {AI_CONVERSION_PROMPT}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
