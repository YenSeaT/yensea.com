"use client";

import { useMemo, useRef, useState } from "react";
import {
  type DataFormat,
  SAMPLE_CSV,
  SAMPLE_JSON,
  SAMPLE_XML,
  detectDataFormat,
  jsonToXml,
  queryJsonPath,
  queryXmlXPath,
  serializeCsv,
  validateAndParseData,
} from "@/lib/data/formats";
import { escapeJsonString, unescapeJsonString } from "@/lib/data/encoders";

type OutputView = "code" | "tree" | "table";

function JsonTreeNode({ label, value, path }: { label: string; value: unknown; path: string }) {
  const [open, setOpen] = useState(path === "$" || path.split(".").length <= 2);
  const isObj = value !== null && typeof value === "object";

  if (!isObj) {
    const color =
      typeof value === "string"
        ? "text-emerald-600 dark:text-emerald-400"
        : typeof value === "number"
          ? "text-sky-600 dark:text-sky-400"
          : typeof value === "boolean"
            ? "text-purple-600 dark:text-purple-400"
            : "text-[var(--t-text-muted)]";
    return (
      <div className="flex items-baseline gap-1.5 py-0.5 pl-4 font-mono text-[11px]">
        <span className="text-[var(--t-text-muted)]">{label}:</span>
        <span className={`${color} break-all`}>
          {typeof value === "string" ? `"${value}"` : String(value)}
        </span>
      </div>
    );
  }

  const isArr = Array.isArray(value);
  const entries = isArr
    ? value.map((v, i) => [`[${i}]`, v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div className="pl-3 font-mono text-[11px]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 rounded px-1 py-0.5 text-left hover:bg-[var(--t-surface-2)]"
      >
        <span className="w-3 text-[var(--t-text-muted)]">{open ? "▾" : "▸"}</span>
        <span className="font-semibold text-[var(--t-text)]">{label}</span>
        <span className="text-[10px] text-[var(--t-text-muted)]">
          {isArr ? `[${entries.length}]` : `{${entries.length}}`}
        </span>
      </button>
      {open && (
        <div className="ml-2 border-l border-[var(--t-border-subtle)] pl-1">
          {entries.map(([k, v]) => (
            <JsonTreeNode key={k} label={k} value={v} path={`${path}.${k}`} />
          ))}
        </div>
      )}
    </div>
  );
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function StructuredDataView({
  onSendToPipeline,
  incoming,
}: {
  onSendToPipeline?: (text: string) => void;
  incoming?: { rev: number; text: string } | null;
}) {
  const [input, setInput] = useState(SAMPLE_JSON);
  const [lastRev, setLastRev] = useState(0);
  const [format, setFormat] = useState<DataFormat>("json");
  const [indent, setIndent] = useState<"2" | "4" | "tab">("2");
  const [sortKeys, setSortKeys] = useState(false);
  const [view, setView] = useState<OutputView>("code");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (incoming && incoming.rev !== lastRev) {
    setLastRev(incoming.rev);
    setInput(incoming.text);
    setFormat(detectDataFormat(incoming.text));
  }

  const indentVal = indent === "tab" ? "\t" : Number(indent);

  const parsed = useMemo(
    () => validateAndParseData(input, format, indentVal, sortKeys),
    [input, format, indentVal, sortKeys],
  );

  const queryResult = useMemo(() => {
    if (!query.trim()) return null;
    if (format === "json" && parsed.valid) {
      return { kind: "json" as const, ...queryJsonPath(parsed.jsonValue, query) };
    }
    if (format === "xml" && parsed.valid) {
      return { kind: "xml" as const, ...queryXmlXPath(input, query) };
    }
    if (format === "csv" && parsed.table) {
      const needle = query.trim().toLowerCase();
      const rows = parsed.table.rows.filter((r) => r.some((c) => c.toLowerCase().includes(needle)));
      return { kind: "csv" as const, rows, error: null };
    }
    return null;
  }, [query, format, parsed, input]);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 1800);
  };

  const copyText = (text: string, label = "copied") => {
    void navigator.clipboard?.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1400);
  };

  const handleLoadSample = (nextFmt: DataFormat) => {
    setFormat(nextFmt);
    setQuery("");
    if (nextFmt === "json") setInput(SAMPLE_JSON);
    else if (nextFmt === "xml") setInput(SAMPLE_XML);
    else setInput(SAMPLE_CSV);
  };

  const handleFormatInPlace = () => {
    if (!parsed.valid) return;
    setInput(parsed.formatted);
    showToast("Formatted");
  };

  const handleMinify = () => {
    if (!parsed.valid) return;
    if (format === "json") {
      setInput(JSON.stringify(parsed.jsonValue));
      showToast("Minified JSON");
    } else if (format === "xml") {
      setInput(input.replace(/>\s+</g, "><").trim());
      showToast("Minified XML");
    }
  };

  const handleConvert = (target: "csv" | "xml" | "json") => {
    try {
      if (target === "csv" && parsed.table) {
        const csv = serializeCsv(parsed.table.headers, parsed.table.rows);
        setInput(csv);
        setFormat("csv");
        setView("table");
        showToast("Converted to CSV");
      } else if (target === "json" && format === "csv" && parsed.jsonValue) {
        setInput(JSON.stringify(parsed.jsonValue, null, indentVal));
        setFormat("json");
        showToast("Converted CSV → JSON");
      } else if (target === "xml" && format === "json" && parsed.valid) {
        setInput(jsonToXml(parsed.jsonValue, "root", indent === "tab" ? "\t" : " ".repeat(Number(indent))));
        setFormat("xml");
        showToast("Converted JSON → XML");
      } else {
        showToast("Conversion not applicable for current data shape");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Conversion failed");
    }
  };

  const handleExportXlsx = async () => {
    if (!parsed.table) return;
    const XLSX = await import("xlsx");
    const aoa = [parsed.table.headers, ...parsed.table.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data");
    XLSX.writeFile(wb, "yensea-data-export.xlsx");
    showToast("Exported .xlsx locally");
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setInput(text);
      const detected = file.name.endsWith(".xml")
        ? "xml"
        : file.name.endsWith(".csv") || file.name.endsWith(".tsv")
          ? "csv"
          : detectDataFormat(text);
      setFormat(detected);
      showToast(`Loaded ${file.name} locally`);
    };
    reader.readAsText(file);
  };

  const displayTable =
    queryResult?.kind === "csv" && parsed.table
      ? { headers: parsed.table.headers, rows: queryResult.rows }
      : parsed.table;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* SUB-TOOLBAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Data format"
            value={format}
            onChange={(e) => setFormat(e.target.value as DataFormat)}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--t-text)]"
          >
            <option value="json">JSON</option>
            <option value="xml">XML</option>
            <option value="csv">CSV / TSV</option>
          </select>

          <button
            type="button"
            onClick={() => {
              const det = detectDataFormat(input);
              setFormat(det);
              showToast(`Detected ${det.toUpperCase()}`);
            }}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
          >
            Auto-Detect
          </button>

          <select
            aria-label="Indent size"
            value={indent}
            onChange={(e) => setIndent(e.target.value as "2" | "4" | "tab")}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 font-mono text-[11px] text-[var(--t-text)]"
          >
            <option value="2">2 Spaces</option>
            <option value="4">4 Spaces</option>
            <option value="tab">Tabs</option>
          </select>

          {format === "json" && (
            <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)]">
              <input
                type="checkbox"
                checked={sortKeys}
                onChange={(e) => setSortKeys(e.target.checked)}
              />
              Sort Keys
            </label>
          )}

          <button
            type="button"
            onClick={handleFormatInPlace}
            disabled={!parsed.valid}
            className="rounded bg-[var(--t-accent)] px-2.5 py-0.5 font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-40"
          >
            Format
          </button>

          {format !== "csv" && (
            <button
              type="button"
              onClick={handleMinify}
              disabled={!parsed.valid}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text)] hover:border-[var(--t-accent)] disabled:opacity-40"
            >
              Minify
            </button>
          )}

          {format === "json" && (
            <>
              <button
                type="button"
                onClick={() => handleConvert("xml")}
                disabled={!parsed.valid}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)] disabled:opacity-40"
              >
                → XML
              </button>
              {parsed.table && (
                <button
                  type="button"
                  onClick={() => handleConvert("csv")}
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
                >
                  → CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  try {
                    setInput(escapeJsonString(input));
                    showToast("Escaped string");
                  } catch {
                    showToast("Escape failed");
                  }
                }}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              >
                Escape
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    setInput(unescapeJsonString(input));
                    showToast("Unescaped string");
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Unescape failed");
                  }
                }}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              >
                Unescape
              </button>
            </>
          )}

          {format === "csv" && (
            <button
              type="button"
              onClick={() => handleConvert("json")}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
            >
              → JSON
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <input
            ref={fileRef}
            type="file"
            accept=".json,.xml,.csv,.tsv,.txt,.log"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text)] hover:border-[var(--t-accent)]"
          >
            Open File
          </button>
          <select
            aria-label="Load sample"
            value=""
            onChange={(e) => {
              if (e.target.value) handleLoadSample(e.target.value as DataFormat);
            }}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)]"
          >
            <option value="">Samples…</option>
            <option value="json">JSON Telemetry</option>
            <option value="xml">XML Config</option>
            <option value="csv">CSV Channels</option>
          </select>
          {onSendToPipeline && (
            <button
              type="button"
              onClick={() => onSendToPipeline(input)}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
            >
              → Pipeline
            </button>
          )}
        </div>
      </div>

      {/* STATUS / QUERY BAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 py-1 text-[11px]">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
              parsed.valid
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
            }`}
          >
            {parsed.valid ? `Valid ${format.toUpperCase()}` : "Syntax Error"}
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              format === "json"
                ? "Query path (e.g. $.channels[*].id)"
                : format === "xml"
                  ? "XPath query (e.g. //channel/@id)"
                  : "Filter CSV rows…"
            }
            className="min-w-[180px] flex-1 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--t-text)] outline-none focus:border-[var(--t-accent)]"
          />
          {statusMsg && (
            <span className="shrink-0 font-mono text-[10px] text-[var(--t-accent)]">{statusMsg}</span>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] text-[var(--t-text-muted)]">
          <span>
            {parsed.stats.lines} lines · {parsed.stats.bytes} B
            {parsed.stats.items !== undefined ? ` · ${parsed.stats.items} items` : ""}
          </span>
          <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5">
            {(["code", "tree", "table"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`rounded px-2 py-0.5 capitalize ${
                  view === v
                    ? "bg-[var(--t-accent)] font-semibold text-white"
                    : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MAIN SPLIT */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-0 overflow-hidden lg:grid-cols-2">
        {/* LEFT: INPUT */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="flex min-h-0 flex-col border-b border-[var(--t-border)] lg:border-r lg:border-b-0"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
            <span>INPUT (paste or drop file — stays in RAM)</span>
            <button
              type="button"
              onClick={() => setInput("")}
              className="hover:text-[var(--t-text)]"
            >
              Clear
            </button>
          </div>
          <textarea
            aria-label="Structured data input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            className="min-h-0 flex-1 resize-none bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)] outline-none"
          />
          {!parsed.valid && parsed.error && (
            <div className="shrink-0 border-t border-rose-500/30 bg-rose-500/10 px-3 py-2 font-mono text-[11px] text-rose-700 dark:text-rose-300">
              {parsed.error.line ? `Line ${parsed.error.line}, Col ${parsed.error.column ?? 1}: ` : ""}
              {parsed.error.message}
            </div>
          )}
        </div>

        {/* RIGHT: OUTPUT / TREE / TABLE */}
        <div className="flex min-h-0 flex-col overflow-hidden">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
            <span>
              {queryResult
                ? `QUERY RESULT (${format.toUpperCase()})`
                : `OUTPUT · ${view.toUpperCase()}`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => copyText(parsed.formatted, "out")}
                className="rounded border border-[var(--t-border)] px-1.5 py-0.5 hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
              >
                {copied === "out" ? "Copied ✓" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    parsed.formatted,
                    `yensea-data.${format}`,
                    format === "json" ? "application/json" : format === "xml" ? "application/xml" : "text/csv",
                  )
                }
                className="rounded border border-[var(--t-border)] px-1.5 py-0.5 hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
              >
                Download .{format}
              </button>
              {parsed.table && (
                <button
                  type="button"
                  onClick={() => void handleExportXlsx()}
                  className="rounded border border-[var(--t-border)] px-1.5 py-0.5 hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
                >
                  .xlsx
                </button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto bg-[var(--t-bg)] p-3">
            {queryResult?.kind === "json" && (
              queryResult.error ? (
                <div className="font-mono text-xs text-rose-500">{queryResult.error}</div>
              ) : (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[var(--t-text)]">
                  {JSON.stringify(queryResult.result, null, indentVal) ?? "undefined"}
                </pre>
              )
            )}

            {queryResult?.kind === "xml" && (
              queryResult.error ? (
                <div className="font-mono text-xs text-rose-500">{queryResult.error}</div>
              ) : (
                <ul className="space-y-1 font-mono text-xs text-[var(--t-text)]">
                  {queryResult.results.length === 0 ? (
                    <li className="text-[var(--t-text-muted)]">No matching nodes.</li>
                  ) : (
                    queryResult.results.map((r, i) => (
                      <li key={i} className="rounded border border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-2 py-1">
                        {r}
                      </li>
                    ))
                  )}
                </ul>
              )
            )}

            {(!queryResult || queryResult.kind === "csv") && view === "code" && (
              <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[var(--t-text)]">
                {parsed.formatted || "Paste JSON, XML, or CSV on the left to inspect."}
              </pre>
            )}

            {!queryResult && view === "tree" && (
              parsed.jsonValue !== undefined && parsed.valid ? (
                <JsonTreeNode label="root" value={parsed.jsonValue} path="$" />
              ) : (
                <div className="font-mono text-xs text-[var(--t-text-muted)]">
                  Tree view is available for valid JSON or CSV data.
                </div>
              )
            )}

            {(!queryResult || queryResult.kind === "csv") && view === "table" && (() => {
              // CSV (including filtered rows) uses a single table.
              if (format === "csv") {
                if (!displayTable || displayTable.headers.length === 0) {
                  return (
                    <div className="font-mono text-xs text-[var(--t-text-muted)]">
                      No CSV rows to display.
                    </div>
                  );
                }
                return (
                  <div className="overflow-auto rounded-lg border border-[var(--t-border)]">
                    <table className="w-full border-collapse text-left font-mono text-[11px]">
                      <thead className="sticky top-0 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                        <tr>
                          <th className="border-b border-[var(--t-border)] px-2 py-1.5">#</th>
                          {displayTable.headers.map((h) => (
                            <th key={h} className="border-b border-[var(--t-border)] px-2.5 py-1.5 whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--t-border-subtle)]">
                        {displayTable.rows.slice(0, 500).map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[var(--t-surface)]">
                            <td className="px-2 py-1 text-[var(--t-text-muted)]">{rIdx + 1}</td>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-2.5 py-1 text-[var(--t-text)] whitespace-nowrap">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }

              // JSON & XML render ALL sections: scalar Properties/Attributes AND every array/repeated tag grid.
              const sections = parsed.tableSections ?? [];
              if (sections.length === 0) {
                return (
                  <div className="font-mono text-xs text-[var(--t-text-muted)]">
                    Table view works for valid JSON, XML, or CSV data.
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  {sections.map((section, sIdx) => (
                    <section key={`${section.title}-${sIdx}`} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="font-bold uppercase tracking-wider text-[var(--t-accent)]">
                          {section.title}
                        </span>
                        <span className="rounded bg-[var(--t-surface-2)] px-1.5 py-0.5 text-[var(--t-text-muted)]">
                          {section.kind === "kv" ? "elements" : "array grid"}
                        </span>
                      </div>
                      <div className="overflow-auto rounded-lg border border-[var(--t-border)]">
                        <table className="w-full border-collapse text-left font-mono text-[11px]">
                          <thead className="sticky top-0 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                            <tr>
                              {section.kind === "grid" && (
                                <th className="w-8 border-b border-[var(--t-border)] px-2 py-1.5">#</th>
                              )}
                              {section.headers.map((h) => (
                                <th key={h} className="border-b border-[var(--t-border)] px-2.5 py-1.5 whitespace-nowrap">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--t-border-subtle)]">
                            {section.rows.slice(0, 500).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-[var(--t-surface)]">
                                {section.kind === "grid" && (
                                  <td className="px-2 py-1 text-[var(--t-text-muted)]">{rIdx + 1}</td>
                                )}
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`px-2.5 py-1 ${
                                      section.kind === "kv" && cIdx === 0
                                        ? "w-44 bg-[var(--t-surface)] font-semibold text-[var(--t-text-muted)] whitespace-nowrap"
                                        : "text-[var(--t-text)] whitespace-nowrap"
                                    }`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
