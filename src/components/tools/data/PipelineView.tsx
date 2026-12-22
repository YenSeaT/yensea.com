"use client";

import { useMemo, useState } from "react";
import { PIPELINE_OPS, type PipelineOpId, runPipeline } from "@/lib/data/encoders";

export function PipelineView({
  onSendToData,
  incoming,
}: {
  onSendToData?: (text: string) => void;
  incoming?: { rev: number; text: string } | null;
}) {
  const [input, setInput] = useState("eyJiIjogMSwgImEiOiAyfQ%3D%3D");
  const [lastRev, setLastRev] = useState(0);
  const [ops, setOps] = useState<PipelineOpId[]>(["trim", "url_decode", "b64_decode", "json_pretty"]);
  const [addOp, setAddOp] = useState<PipelineOpId>("trim");
  const [copied, setCopied] = useState(false);

  if (incoming && incoming.rev !== lastRev) {
    setLastRev(incoming.rev);
    setInput(incoming.text);
  }

  const result = useMemo(() => runPipeline(input, ops), [input, ops]);

  const moveStep = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= ops.length) return;
    setOps((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-3">
      {/* LEFT: INPUT */}
      <div className="flex min-h-0 flex-col border-b border-[var(--t-border)] lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
          <span>RAW INPUT</span>
          <button type="button" onClick={() => setInput("")} className="hover:text-[var(--t-text)]">
            Clear
          </button>
        </div>
        <textarea
          aria-label="Pipeline raw input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
          className="min-h-0 flex-1 resize-none bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)] outline-none"
        />
      </div>

      {/* CENTER: STEPS */}
      <div className="flex min-h-0 flex-col border-b border-[var(--t-border)] bg-[var(--t-surface)] lg:border-r lg:border-b-0">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--t-border-subtle)] px-3 py-1.5">
          <select
            aria-label="Add pipeline transform"
            value={addOp}
            onChange={(e) => setAddOp(e.target.value as PipelineOpId)}
            className="min-w-0 flex-1 rounded border border-[var(--t-border)] bg-[var(--t-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--t-text)]"
          >
            {PIPELINE_OPS.map((op) => (
              <option key={op.id} value={op.id}>
                [{op.group}] {op.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOps((prev) => [...prev, addOp])}
            className="rounded bg-[var(--t-accent)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white hover:bg-[var(--t-accent-hover)]"
          >
            + Add
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-auto p-3">
          {result.steps.length === 0 ? (
            <p className="font-mono text-xs text-[var(--t-text-muted)]">
              Add transforms above to build a local processing chain.
            </p>
          ) : (
            result.steps.map((step, idx) => (
              <div
                key={`${step.op}-${idx}`}
                className={`rounded-lg border p-2.5 font-mono text-[11px] ${
                  step.error
                    ? "border-rose-500/40 bg-rose-500/10"
                    : "border-[var(--t-border-subtle)] bg-[var(--t-bg)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--t-text)]">
                    {idx + 1}. {step.label}
                  </span>
                  <div className="flex items-center gap-1 text-[10px]">
                    <button
                      type="button"
                      onClick={() => moveStep(idx, -1)}
                      disabled={idx === 0}
                      className="rounded border border-[var(--t-border)] px-1 disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(idx, 1)}
                      disabled={idx === ops.length - 1}
                      className="rounded border border-[var(--t-border)] px-1 disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => setOps((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded border border-[var(--t-border)] px-1 text-rose-500 hover:border-rose-500"
                    >
                      ×
                    </button>
                  </div>
                </div>
                {step.error ? (
                  <div className="mt-1 text-[10px] text-rose-600 dark:text-rose-300">
                    {step.error}
                  </div>
                ) : (
                  <div className="mt-1 truncate text-[10px] text-[var(--t-text-muted)]">
                    {step.output.slice(0, 120) || "(empty)"}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* RIGHT: FINAL OUTPUT */}
      <div className="flex min-h-0 flex-col">
        <div className="flex items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface)] px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
          <span>FINAL OUTPUT</span>
          <div className="flex gap-1.5">
            {onSendToData && (
              <button
                type="button"
                onClick={() => onSendToData(result.finalOutput)}
                className="rounded border border-[var(--t-border)] px-1.5 py-0.5 hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
              >
                → Structured Data
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(result.finalOutput);
                setCopied(true);
                setTimeout(() => setCopied(false), 1300);
              }}
              className="rounded border border-[var(--t-border)] px-1.5 py-0.5 hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
            >
              {copied ? "Copied ✓" : "Copy"}
            </button>
          </div>
        </div>
        <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words bg-[var(--t-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)]">
          {result.finalOutput}
        </pre>
      </div>
    </div>
  );
}
