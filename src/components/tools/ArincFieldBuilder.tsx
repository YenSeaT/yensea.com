"use client";

import { useMemo, useState } from "react";
import type { ArincPackedField } from "@/lib/arinc429";

const FIELD_COLORS = [
  "#38bdf8",
  "#4ade80",
  "#f87171",
  "#f59e0b",
  "#a855f7",
  "#22d3ee",
  "#fb923c",
  "#84cc16",
];

function formatEnumMap(map?: Record<string, string>): string {
  if (!map) return "";
  return Object.entries(map)
    .map(([k, v]) => `${k}:${v}`)
    .join(", ");
}

function parseEnumMap(raw: string): Record<string, string> | undefined {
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

interface ArincFieldBuilderProps {
  fields: ArincPackedField[];
  onChange: (next: ArincPackedField[]) => void;
  sdiMap?: Record<string, string>;
  onSdiMapChange: (next: Record<string, string> | undefined) => void;
  ssmMap?: Record<string, string>;
  onSsmMapChange: (next: Record<string, string> | undefined) => void;
}

export function ArincFieldBuilder({
  fields,
  onChange,
  sdiMap,
  onSdiMapChange,
  ssmMap,
  onSsmMapChange,
}: ArincFieldBuilderProps) {
  const [viewMode, setViewMode] = useState<"visual" | "json">("visual");
  const [activeGroup, setActiveGroup] = useState<string>("All");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [jsonDraft, setJsonDraft] = useState<string>("");

  const groups = useMemo(() => {
    const set = new Set<string>();
    for (const f of fields) {
      if (f.group?.trim()) set.add(f.group.trim());
    }
    return ["All", ...Array.from(set)];
  }, [fields]);

  const ownerMap = useMemo(() => {
    const map = new Map<number, { color: string; name: string; overlap: boolean }>();
    for (const f of fields) {
      const color = f.color ?? "#38bdf8";
      for (let i = 0; i < f.length; i++) {
        const bit = f.startBit - i;
        if (bit < 1 || bit > 32) continue;
        const existing = map.get(bit);
        if (existing) {
          map.set(bit, { color: "#ef4444", name: `${existing.name} & ${f.name}`, overlap: true });
        } else {
          map.set(bit, { color, name: f.name, overlap: false });
        }
      }
    }
    return map;
  }, [fields]);

  const visibleIndices = useMemo(() => {
    return fields
      .map((f, idx) => ({ f, idx }))
      .filter(({ f }) => activeGroup === "All" || (f.group?.trim() || "") === activeGroup);
  }, [fields, activeGroup]);

  const addField = () => {
    const lowestUsed = fields.reduce(
      (min, f) => Math.min(min, f.startBit - f.length + 1),
      30
    );
    const nextStart = Math.max(1, lowestUsed - 1);
    const color = FIELD_COLORS[fields.length % FIELD_COLORS.length];
    onChange([
      ...fields,
      {
        name: `Field_${fields.length + 1}`,
        startBit: nextStart,
        length: Math.min(2, nextStart),
        type: "uint",
        color,
        group: activeGroup !== "All" ? activeGroup : "Custom",
      },
    ]);
  };

  const updateField = (idx: number, patch: Partial<ArincPackedField>) => {
    onChange(fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const removeField = (idx: number) => {
    onChange(fields.filter((_, i) => i !== idx));
  };

  const openJsonView = () => {
    setJsonDraft(JSON.stringify({ fields, sdiMap, ssmMap }, null, 2));
    setJsonError(null);
    setViewMode("json");
  };

  const applyJsonDraft = (raw: string) => {
    setJsonDraft(raw);
    try {
      const parsed = JSON.parse(raw) as {
        fields?: ArincPackedField[];
        sdiMap?: Record<string, string>;
        ssmMap?: Record<string, string>;
      };
      if (Array.isArray(parsed.fields)) {
        onChange(parsed.fields);
        if (parsed.sdiMap !== undefined) onSdiMapChange(parsed.sdiMap);
        if (parsed.ssmMap !== undefined) onSsmMapChange(parsed.ssmMap);
        setJsonError(null);
      } else {
        setJsonError('JSON must contain a "fields" array.');
      }
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : "Invalid JSON.");
    }
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)]/60 p-3 sm:col-span-6">
      {/* Header & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase text-[var(--t-text)]">
            A429 Bitfield Builder (Full 32→1: Data · SDI · SSM)
          </span>
          <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setViewMode("visual")}
              className={`rounded px-2 py-0.5 font-semibold ${
                viewMode === "visual"
                  ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "text-[var(--t-text-muted)]"
              }`}
            >
              Visual
            </button>
            <button
              type="button"
              onClick={openJsonView}
              className={`rounded px-2 py-0.5 font-semibold ${
                viewMode === "json"
                  ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "text-[var(--t-text-muted)]"
              }`}
            >
              JSON
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          {viewMode === "visual" && (
            <button
              type="button"
              onClick={addField}
              className="rounded bg-[var(--t-accent)] px-2 py-0.5 font-semibold text-white hover:bg-[var(--t-accent-hover)]"
            >
              + Add Sub-Field
            </button>
          )}
        </div>
      </div>

      {/* 32→1 Interactive Color Ruler */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-0.5">
          {Array.from({ length: 32 }, (_, idx) => {
            const bit = 32 - idx;
            const owner = ownerMap.get(bit);
            const zone =
              bit === 32
                ? "P"
                : bit >= 30
                  ? "SSM"
                  : bit >= 11
                    ? "DATA"
                    : bit >= 9
                      ? "SDI"
                      : "LBL";
            const gap = bit === 31 || bit === 29 || bit === 10 || bit === 8;
            return (
              <div
                key={bit}
                title={`Bit ${bit} (${zone})${owner ? ` — ${owner.name}${owner.overlap ? " [OVERLAP!]" : ""}` : ""}`}
                style={
                  owner
                    ? {
                        borderColor: owner.color,
                        backgroundColor: `${owner.color}33`,
                      }
                    : undefined
                }
                className={`flex h-7 w-6 shrink-0 flex-col items-center justify-center rounded-sm border text-[8px] font-semibold ${
                  gap ? "ml-1.5" : ""
                } ${
                  owner
                    ? "text-[var(--t-text)]"
                    : "border-[var(--t-border-subtle)] bg-[var(--t-surface)] text-[var(--t-text-faint)]"
                }`}
              >
                <span>{bit}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Optional Group Filter Pills */}
      {viewMode === "visual" && groups.length > 2 && (
        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          <span className="text-[var(--t-text-faint)]">Group:</span>
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setActiveGroup(g)}
              className={`rounded-full border px-2 py-0.5 ${
                activeGroup === g
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] font-semibold text-[var(--t-accent)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-muted)]"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      {viewMode === "visual" ? (
        <>
          <div className="overflow-auto rounded border border-[var(--t-border)] bg-[var(--t-surface)]">
            <table className="w-full border-collapse text-left text-[10px]">
              <thead className="bg-[var(--t-surface-2)] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-7 px-1.5 py-1.5" />
                  <th className="px-1.5 py-1.5">Group</th>
                  <th className="px-1.5 py-1.5">Name</th>
                  <th className="w-12 px-1.5 py-1.5">MSB</th>
                  <th className="w-12 px-1.5 py-1.5">Len</th>
                  <th className="w-20 px-1.5 py-1.5">Type</th>
                  <th className="w-14 px-1.5 py-1.5">Scale</th>
                  <th className="w-14 px-1.5 py-1.5">Unit</th>
                  <th className="px-1.5 py-1.5">Enum / Meaning (0:OFF, 1:ON)</th>
                  <th className="w-8 px-1.5 py-1.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {visibleIndices.map(({ f, idx }) => (
                  <tr key={idx}>
                    <td className="px-1.5 py-1">
                      <input
                        type="color"
                        value={f.color ?? "#38bdf8"}
                        onChange={(e) => updateField(idx, { color: e.target.value })}
                        className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        type="text"
                        value={f.group ?? ""}
                        placeholder="Status"
                        onChange={(e) =>
                          updateField(idx, { group: e.target.value || undefined })
                        }
                        className="h-6 w-20 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        type="text"
                        value={f.name}
                        onChange={(e) => updateField(idx, { name: e.target.value })}
                        className="h-6 w-24 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={f.startBit}
                        onChange={(e) =>
                          updateField(idx, {
                            startBit: Math.max(1, Math.min(32, Number(e.target.value) || 1)),
                          })
                        }
                        className="h-6 w-12 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={f.length}
                        onChange={(e) =>
                          updateField(idx, {
                            length: Math.max(1, Math.min(32, Number(e.target.value) || 1)),
                          })
                        }
                        className="h-6 w-12 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                      />
                    </td>
                    <td className="px-1.5 py-1">
                      <select
                        value={f.type}
                        onChange={(e) =>
                          updateField(idx, {
                            type: e.target.value as ArincPackedField["type"],
                          })
                        }
                        className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5 py-0.5 text-[10px]"
                      >
                        <option value="uint">uint</option>
                        <option value="int">int</option>
                        <option value="bool">bool</option>
                        <option value="enum">enum</option>
                        <option value="hex">hex</option>
                      </select>
                    </td>
                    <td className="px-1.5 py-1">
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
                        className="h-6 w-12 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                      />
                    </td>
                    <td className="px-1.5 py-1">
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
                    <td className="px-1.5 py-1">
                      <input
                        type="text"
                        defaultValue={formatEnumMap(f.enumMap)}
                        placeholder="0:INIT, 1:NORM"
                        onBlur={(e) =>
                          updateField(idx, { enumMap: parseEnumMap(e.target.value) })
                        }
                        className="h-6 w-32 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1"
                      />
                    </td>
                    <td className="px-1.5 py-1 text-right">
                      <button
                        type="button"
                        onClick={() => removeField(idx)}
                        className="rounded px-1 text-[var(--t-text-faint)] hover:bg-red-500/15 hover:text-red-500"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Optional Custom SDI & SSM Meanings */}
          <div className="grid gap-2 sm:grid-cols-2 text-[10px]">
            <label className="space-y-1">
              <span className="text-[var(--t-text-muted)]">
                Custom SDI Meanings (bits 10–9, e.g. 0:All, 1:PRIM-1, 2:PRIM-2)
              </span>
              <input
                type="text"
                defaultValue={formatEnumMap(sdiMap)}
                placeholder="0:All, 1:ADIRU-1, 2:ADIRU-2"
                onBlur={(e) => onSdiMapChange(parseEnumMap(e.target.value))}
                className="h-6 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--t-text-muted)]">
                Custom SSM Meanings (bits 31–30, e.g. 0:FW, 1:NCD, 2:FT, 3:NO)
              </span>
              <input
                type="text"
                defaultValue={formatEnumMap(ssmMap)}
                placeholder="0:FW, 1:NCD, 2:FT, 3:NO"
                onBlur={(e) => onSsmMapChange(parseEnumMap(e.target.value))}
                className="h-6 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2"
              />
            </label>
          </div>
        </>
      ) : (
        <div className="space-y-1.5">
          <textarea
            value={jsonDraft}
            onChange={(e) => applyJsonDraft(e.target.value)}
            rows={10}
            spellCheck={false}
            className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-2 font-mono text-[11px] text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
          />
          {jsonError && <div className="text-[10px] text-red-500">{jsonError}</div>}
        </div>
      )}
    </div>
  );
}
