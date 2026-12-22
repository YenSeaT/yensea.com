"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  REGEX_PRESETS,
  type RegexRunResult,
  buildRegexSnippet,
  executeRegexSync,
  explainRegexPattern,
} from "@/lib/data/regexEngine";

const FLAG_OPTIONS = [
  { flag: "g", label: "g", title: "Global (find all matches)" },
  { flag: "i", label: "i", title: "Case-insensitive" },
  { flag: "m", label: "m", title: "Multiline (^ and $ match line boundaries)" },
  { flag: "s", label: "s", title: "DotAll (. matches newlines)" },
  { flag: "u", label: "u", title: "Unicode mode" },
  { flag: "d", label: "d", title: "Match indices for capture groups" },
] as const;

const WORKER_SCRIPT = `
self.onmessage = function(e) {
  var id = e.data.id;
  var pattern = e.data.pattern;
  var flags = e.data.flags;
  var text = e.data.text;
  var replacement = e.data.replacement;
  var maxStored = 500;
  var t0 = performance.now();
  if (!pattern) {
    self.postMessage({ id: id, valid: true, matches: [], totalMatches: 0, truncated: false, extracted: [], replaced: text, elapsedMs: 0 });
    return;
  }
  var rx;
  try { rx = new RegExp(pattern, flags); }
  catch (err) {
    self.postMessage({ id: id, valid: false, error: err && err.message ? err.message : String(err), matches: [], totalMatches: 0, truncated: false, extracted: [], elapsedMs: 0 });
    return;
  }
  var isGlobal = flags.indexOf("g") !== -1;
  var matches = [];
  var extracted = [];
  var total = 0;
  function pushMatch(m, idx) {
    var groups = [];
    var indices = m.indices;
    for (var i = 1; i < m.length; i++) {
      var sp = indices && indices[i];
      groups.push({ key: "$" + i, value: m[i], start: sp ? sp[0] : undefined, end: sp ? sp[1] : undefined });
    }
    if (m.groups) {
      var keys = Object.keys(m.groups);
      for (var k = 0; k < keys.length; k++) {
        var name = keys[k];
        var gsp = indices && indices.groups && indices.groups[name];
        groups.push({ key: name, value: m.groups[name], start: gsp ? gsp[0] : undefined, end: gsp ? gsp[1] : undefined });
      }
    }
    matches.push({ index: idx, start: m.index, end: m.index + m[0].length, match: m[0], groups: groups });
    extracted.push(m[0]);
  }
  if (!isGlobal) {
    var single = rx.exec(text);
    if (single) { total = 1; pushMatch(single, 0); }
  } else {
    rx.lastIndex = 0;
    var m, safety = 0;
    while ((m = rx.exec(text)) !== null) {
      total++;
      if (matches.length < maxStored) pushMatch(m, total - 1);
      if (m[0].length === 0) rx.lastIndex++;
      safety++;
      if (safety > 250000) break;
    }
  }
  var replaced;
  try { replaced = text.replace(new RegExp(pattern, flags), replacement); } catch (_) {}
  var elapsed = Math.round((performance.now() - t0) * 100) / 100;
  self.postMessage({ id: id, valid: true, matches: matches, totalMatches: total, truncated: total > maxStored, replaced: replaced, extracted: extracted, elapsedMs: elapsed });
};
`;

type RightTab = "matches" | "replace" | "extract" | "explain" | "code";

export function RegexLabView() {
  const defaultPreset = REGEX_PRESETS[0];
  const [pattern, setPattern] = useState(defaultPreset.pattern);
  const [flags, setFlags] = useState(defaultPreset.flags);
  const [text, setText] = useState(defaultPreset.sample);
  const [replacement, setReplacement] = useState(defaultPreset.replacement);
  const [presetId, setPresetId] = useState(defaultPreset.id);
  const [rightTab, setRightTab] = useState<RightTab>("matches");
  const [activeMatchIdx, setActiveMatchIdx] = useState<number | null>(null);
  const [snippetLang, setSnippetLang] = useState<"js" | "python" | "powershell" | "ripgrep">("js");
  const [copied, setCopied] = useState(false);

  const [result, setResult] = useState<RegexRunResult>(() =>
    executeRegexSync(defaultPreset.pattern, defaultPreset.flags, defaultPreset.sample, defaultPreset.replacement),
  );
  const [timedOut, setTimedOut] = useState(false);
  const reqIdRef = useRef(0);
  const workerRef = useRef<Worker | null>(null);

  // Timeout-guarded Blob Web Worker (1.5s ReDoS protection, zero external requests).
  useEffect(() => {
    if (typeof Worker === "undefined" || typeof Blob === "undefined") return;
    const reqId = ++reqIdRef.current;
    const timer = setTimeout(() => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      const blob = new Blob([WORKER_SCRIPT], { type: "text/javascript" });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      workerRef.current = worker;

      const killTimer = setTimeout(() => {
        if (reqId === reqIdRef.current) {
          worker.terminate();
          workerRef.current = null;
          URL.revokeObjectURL(url);
          setTimedOut(true);
        }
      }, 1500);

      worker.onmessage = (e: MessageEvent<RegexRunResult & { id: number }>) => {
        clearTimeout(killTimer);
        URL.revokeObjectURL(url);
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
        if (e.data.id === reqIdRef.current) {
          setTimedOut(false);
          setResult(e.data);
        }
      };

      worker.onerror = () => {
        clearTimeout(killTimer);
        URL.revokeObjectURL(url);
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
        if (reqId === reqIdRef.current) {
          setTimedOut(false);
          setResult(executeRegexSync(pattern, flags, text, replacement));
        }
      };

      worker.postMessage({ id: reqId, pattern, flags, text, replacement });
    }, 60);

    return () => {
      clearTimeout(timer);
    };
  }, [pattern, flags, text, replacement]);

  const explanation = useMemo(() => explainRegexPattern(pattern), [pattern]);
  const snippet = useMemo(
    () => buildRegexSnippet(snippetLang, pattern, flags),
    [snippetLang, pattern, flags],
  );

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, "") : prev + f));
  };

  const applyPreset = (id: string) => {
    setPresetId(id);
    const p = REGEX_PRESETS.find((item) => item.id === id);
    if (!p) return;
    setPattern(p.pattern);
    setFlags(p.flags);
    setText(p.sample);
    setReplacement(p.replacement);
    setActiveMatchIdx(null);
  };

  const highlightedNodes = useMemo(() => {
    if (!result.valid || result.matches.length === 0) return null;
    const parts: React.ReactNode[] = [];
    let cursor = 0;
    const capped = result.matches.slice(0, 300);
    for (const m of capped) {
      if (m.start < cursor) continue;
      if (m.start > cursor) {
        parts.push(<span key={`t-${cursor}`}>{text.slice(cursor, m.start)}</span>);
      }
      const isSelected = activeMatchIdx === m.index;
      parts.push(
        <mark
          key={`m-${m.index}`}
          onClick={() => setActiveMatchIdx(m.index)}
          className={`cursor-pointer rounded-xs px-0.5 ${
            isSelected
              ? "bg-amber-400/70 text-black"
              : m.index % 2 === 0
                ? "bg-sky-500/25 text-[var(--t-text)] ring-1 ring-sky-500/40"
                : "bg-emerald-500/25 text-[var(--t-text)] ring-1 ring-emerald-500/40"
          }`}
        >
          {text.slice(m.start, m.end) || "∅"}
        </mark>,
      );
      cursor = m.end;
    }
    if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>);
    return parts;
  }, [result, text, activeMatchIdx]);

  const copyText = (val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* PATTERN BAR */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-2 text-xs">
        <div className="flex min-w-[240px] flex-1 items-center rounded-md border border-[var(--t-border)] bg-[var(--t-bg)] px-2 font-mono focus-within:border-[var(--t-accent)]">
          <span className="select-none text-[var(--t-text-muted)]">/</span>
          <input
            aria-label="Regular expression pattern"
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            spellCheck={false}
            placeholder="Enter regex pattern…"
            className="w-full bg-transparent px-1 py-1 text-xs text-[var(--t-text)] outline-none"
          />
          <span className="select-none text-[var(--t-text-muted)]">/{flags}</span>
        </div>

        <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 font-mono text-[11px]">
          {FLAG_OPTIONS.map((opt) => (
            <button
              key={opt.flag}
              type="button"
              title={opt.title}
              onClick={() => toggleFlag(opt.flag)}
              className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                flags.includes(opt.flag)
                  ? "bg-[var(--t-accent)] text-white"
                  : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Regex preset"
          value={presetId}
          onChange={(e) => applyPreset(e.target.value)}
          className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text)]"
        >
          {REGEX_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>

        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
            timedOut || !result.valid
              ? "bg-rose-500/15 text-rose-700 dark:text-rose-400"
              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          {timedOut
            ? "Timeout (ReDoS guard)"
            : !result.valid
              ? "Invalid Pattern"
              : `${result.totalMatches} match${result.totalMatches === 1 ? "" : "es"} · ${result.elapsedMs}ms`}
        </span>
      </div>

      {(!result.valid || timedOut) && (
        <div className="shrink-0 border-b border-rose-500/30 bg-rose-500/10 px-3 py-1.5 font-mono text-[11px] text-rose-700 dark:text-rose-300">
          {timedOut
            ? "Execution stopped after 1.5s inside the local Web Worker to protect against catastrophic backtracking."
            : result.error}
        </div>
      )}

      {/* MAIN SPLIT */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-2">
        {/* LEFT: TEST STRING + LIVE HIGHLIGHTS */}
        <div className="flex min-h-0 flex-col border-b border-[var(--t-border)] lg:border-r lg:border-b-0">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
            <span>TEST TEXT (edit below)</span>
            <button type="button" onClick={() => setText("")} className="hover:text-[var(--t-text)]">
              Clear
            </button>
          </div>
          <textarea
            aria-label="Regex test text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className="h-44 shrink-0 resize-none border-b border-[var(--t-border)] bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)] outline-none"
          />

          <div className="flex shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
            <span>
              LIVE HIGHLIGHTS{result.truncated ? " (showing first 300 spans)" : ""}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)]">
            {highlightedNodes ?? text}
          </div>
        </div>

        {/* RIGHT: INSPECTOR TABS */}
        <div className="flex min-h-0 flex-col overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 text-[11px]">
            <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 font-mono text-[10px]">
              {(
                [
                  { id: "matches", label: `Matches (${result.totalMatches})` },
                  { id: "replace", label: "Replace" },
                  { id: "extract", label: "Extract" },
                  { id: "explain", label: "Explain" },
                  { id: "code", label: "Code" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`rounded px-2 py-0.5 ${
                    rightTab === t.id
                      ? "bg-[var(--t-accent)] font-semibold text-white"
                      : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto bg-[var(--t-bg)] p-3 text-xs">
            {rightTab === "matches" && (
              <div className="space-y-2">
                {result.matches.length === 0 ? (
                  <p className="font-mono text-[var(--t-text-muted)]">No matches found.</p>
                ) : (
                  result.matches.map((m) => (
                    <div
                      key={m.index}
                      onClick={() => setActiveMatchIdx(m.index)}
                      className={`cursor-pointer rounded-lg border p-2 font-mono text-[11px] transition-colors ${
                        activeMatchIdx === m.index
                          ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)]"
                          : "border-[var(--t-border-subtle)] bg-[var(--t-surface)] hover:border-[var(--t-border)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--t-accent)]">Match #{m.index + 1}</span>
                        <span className="text-[10px] text-[var(--t-text-muted)]">
                          [{m.start}..{m.end}]
                        </span>
                      </div>
                      <div className="mt-1 break-all text-[var(--t-text)]">{m.match || "∅"}</div>
                      {m.groups.length > 0 && (
                        <div className="mt-1.5 space-y-0.5 border-t border-[var(--t-border-subtle)] pt-1.5 text-[10px]">
                          {m.groups.map((g, gi) => (
                            <div key={`${g.key}-${gi}`} className="flex gap-2">
                              <span className="shrink-0 font-semibold text-[var(--t-text-muted)]">
                                {g.key}:
                              </span>
                              <span className="break-all text-[var(--t-text)]">
                                {g.value === undefined ? "undefined" : g.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {rightTab === "replace" && (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[var(--t-text-muted)]">
                    Replacement template (supports $1, $&lt;name&gt;, $&amp;)
                  </label>
                  <input
                    type="text"
                    value={replacement}
                    onChange={(e) => setReplacement(e.target.value)}
                    spellCheck={false}
                    className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--t-text)] outline-none focus:border-[var(--t-accent)]"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[var(--t-text-muted)]">Preview</span>
                  <button
                    type="button"
                    onClick={() => copyText(result.replaced ?? "")}
                    className="rounded border border-[var(--t-border)] px-2 py-0.5 font-mono text-[10px] hover:border-[var(--t-accent)]"
                  >
                    {copied ? "Copied ✓" : "Copy Output"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface)] p-3 font-mono text-xs text-[var(--t-text)]">
                  {result.replaced ?? ""}
                </pre>
              </div>
            )}

            {rightTab === "extract" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px] text-[var(--t-text-muted)]">
                  <span>{result.extracted.length} extracted items</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => copyText(result.extracted.join("\n"))}
                      className="rounded border border-[var(--t-border)] px-2 py-0.5 hover:border-[var(--t-accent)]"
                    >
                      {copied ? "Copied ✓" : "Copy All"}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(Array.from(new Set(result.extracted)).join("\n"))}
                      className="rounded border border-[var(--t-border)] px-2 py-0.5 hover:border-[var(--t-accent)]"
                    >
                      Copy Unique
                    </button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface)] p-3 font-mono text-xs text-[var(--t-text)]">
                  {result.extracted.join("\n") || "No matches extracted."}
                </pre>
              </div>
            )}

            {rightTab === "explain" && (
              <div className="overflow-auto rounded-lg border border-[var(--t-border-subtle)]">
                <table className="w-full border-collapse text-left font-mono text-[11px]">
                  <thead className="bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                    <tr>
                      <th className="border-b border-[var(--t-border)] px-3 py-1.5">Token</th>
                      <th className="border-b border-[var(--t-border)] px-3 py-1.5">Meaning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--t-border-subtle)]">
                    {explanation.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-1.5 font-bold text-[var(--t-accent)] whitespace-nowrap">
                          {item.token}
                        </td>
                        <td className="px-3 py-1.5 text-[var(--t-text)]">{item.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {rightTab === "code" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <select
                    aria-label="Snippet language"
                    value={snippetLang}
                    onChange={(e) => setSnippetLang(e.target.value as typeof snippetLang)}
                    className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 font-mono text-[11px] text-[var(--t-text)]"
                  >
                    <option value="js">JavaScript / TypeScript</option>
                    <option value="python">Python (re)</option>
                    <option value="powershell">PowerShell</option>
                    <option value="ripgrep">ripgrep (rg)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => copyText(snippet)}
                    className="rounded border border-[var(--t-border)] px-2 py-0.5 font-mono text-[10px] hover:border-[var(--t-accent)]"
                  >
                    {copied ? "Copied ✓" : "Copy Snippet"}
                  </button>
                </div>
                <pre className="overflow-auto rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface)] p-3 font-mono text-xs text-[var(--t-text)]">
                  {snippet}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
