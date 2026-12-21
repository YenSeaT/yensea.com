"use client";

import { useEffect, useId } from "react";

export interface ToolGuideOverviewRow {
  label: string;
  description: string;
  detail?: string;
}

export interface ToolGuideShortcut {
  keys: string;
  action: string;
}

export interface ToolGuideComparisonTable {
  heading: string;
  description?: string;
  columns: string[];
  rows: string[][];
}

export interface ToolGuideModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  overviewHeading?: string;
  overviewColumns?: [string, string, string?];
  overviewRows: ToolGuideOverviewRow[];
  comparisonTable?: ToolGuideComparisonTable;
  howToSteps: string[];
  shortcuts?: ToolGuideShortcut[];
  limitations: string[];
  tip?: string;
}

export function ToolGuideModal({
  open,
  onClose,
  title,
  subtitle,
  overviewHeading = "Features & Modes",
  overviewColumns = ["Feature", "What it does", "Notes"],
  overviewRows,
  comparisonTable,
  howToSteps,
  shortcuts,
  limitations,
  tip,
}: ToolGuideModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const hasDetailCol = overviewRows.some((r) => Boolean(r.detail));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[88vh] w-full flex-col overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] shadow-2xl ${
          comparisonTable ? "max-w-4xl" : "max-w-3xl"
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--t-border-subtle)] px-5 py-3.5">
          <div>
            <h2 id={titleId} className="text-sm font-bold text-[var(--t-text)]">
              {title}
            </h2>
            <p className="mt-0.5 text-[11px] text-[var(--t-text-muted)]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="rounded border border-[var(--t-border)] px-2 py-0.5 font-mono text-xs text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* Overview Table */}
          <section className="space-y-1.5">
            <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--t-text-muted)]">
              {overviewHeading}
            </h3>
            <div className="overflow-auto rounded-lg border border-[var(--t-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[var(--t-surface-2)] font-mono text-[10px] uppercase text-[var(--t-text-muted)]">
                  <tr>
                    <th className="border-b border-[var(--t-border)] px-3 py-2">
                      {overviewColumns[0]}
                    </th>
                    <th className="border-b border-[var(--t-border)] px-3 py-2">
                      {overviewColumns[1]}
                    </th>
                    {hasDetailCol && (
                      <th className="border-b border-[var(--t-border)] px-3 py-2">
                        {overviewColumns[2] ?? "Notes"}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--t-border-subtle)]">
                  {overviewRows.map((row) => (
                    <tr key={row.label}>
                      <td className="whitespace-nowrap px-3 py-2 font-mono font-bold text-[var(--t-accent)]">
                        {row.label}
                      </td>
                      <td className="px-3 py-2 text-[var(--t-text)]">{row.description}</td>
                      {hasDetailCol && (
                        <td className="px-3 py-2 text-[var(--t-text-muted)]">
                          {row.detail ?? "—"}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Optional Feature Correlation / Comparison Table */}
          {comparisonTable && (
            <section className="space-y-1.5">
              <div>
                <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--t-text-muted)]">
                  {comparisonTable.heading}
                </h3>
                {comparisonTable.description && (
                  <p className="mt-0.5 text-[11px] text-[var(--t-text-muted)]">
                    {comparisonTable.description}
                  </p>
                )}
              </div>
              <div className="overflow-auto rounded-lg border border-[var(--t-border-subtle)]">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="bg-[var(--t-surface-2)] font-mono text-[10px] uppercase text-[var(--t-text-muted)]">
                    <tr>
                      {comparisonTable.columns.map((col) => (
                        <th
                          key={col}
                          className="border-b border-[var(--t-border)] px-2.5 py-2 whitespace-nowrap"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--t-border-subtle)]">
                    {comparisonTable.rows.map((cells, rIdx) => (
                      <tr key={rIdx}>
                        {cells.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-2.5 py-1.5 align-top ${
                              cIdx === 0
                                ? "font-mono font-semibold text-[var(--t-text)] whitespace-nowrap"
                                : "text-[var(--t-text-muted)]"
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
          )}

          {/* How To Use */}
          <section className="space-y-1.5">
            <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--t-text-muted)]">
              How to Use
            </h3>
            <ol className="list-decimal space-y-1 pl-5 leading-relaxed text-[var(--t-text)]">
              {howToSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>

          {/* Keyboard Shortcuts */}
          {shortcuts && shortcuts.length > 0 && (
            <section className="space-y-1.5">
              <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--t-text-muted)]">
                Keyboard Shortcuts
              </h3>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {shortcuts.map((s) => (
                  <div
                    key={s.keys}
                    className="flex items-center justify-between gap-2 rounded-md border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="text-[var(--t-text-muted)]">{s.action}</span>
                    <kbd className="shrink-0 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--t-text)]">
                      {s.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Limitations */}
          <section className="space-y-1.5">
            <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Limitations &amp; Privacy Boundaries
            </h3>
            <ul className="list-disc space-y-1 rounded-lg border border-amber-500/25 bg-amber-500/5 py-2.5 pr-3 pl-7 leading-relaxed text-[var(--t-text-muted)]">
              {limitations.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>

          {tip && (
            <div className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 py-2 font-mono text-[11px] text-[var(--t-text-muted)]">
              <strong className="text-[var(--t-text)]">Tip:</strong> {tip}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-5 py-2.5 font-mono text-[10px] text-[var(--t-text-muted)]">
          <span>100% local in browser RAM · Zero uploads</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[var(--t-accent)] px-3 py-1 font-semibold text-white hover:bg-[var(--t-accent-hover)]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
