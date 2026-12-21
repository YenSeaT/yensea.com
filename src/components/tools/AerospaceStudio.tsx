import Link from "next/link";

export function AerospaceStudio() {
  return (
    <main className="flex min-h-[calc(100vh-44px)] items-center justify-center bg-[var(--t-bg)] p-6">
      <div className="w-full max-w-2xl space-y-5 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 sm:p-8 shadow-xs">
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--t-accent)]">
            Tools Split Into Dedicated Workbenches
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--t-text)]">
            Aerospace &amp; Architecture Studio Has Moved
          </h1>
          <p className="text-xs leading-relaxed text-[var(--t-text-muted)]">
            For faster, cleaner, single-purpose workflows, the protocol decoder and diagramming
            studio now live at their own dedicated routes — 100% offline with zero uploads.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/tools/bitscope/"
            className="group rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-2)] p-4 transition-colors hover:border-[var(--t-accent)]"
          >
            <div className="font-mono text-xs font-bold text-[var(--t-accent)] group-hover:underline">
              BitScope →
            </div>
            <div className="mt-1 text-xs font-semibold text-[var(--t-text)]">
              Protocol &amp; Bitfield Decoder
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--t-text-muted)]">
              ARINC 429 (32-bit ruler, ICD import/export, MIXED fields), CAN / CAN FD (+ .dbc), UDS
              (ISO 14229), Custom Bitfields &amp; CRC-8/16/32.
            </p>
          </Link>

          <Link
            href="/tools/mermaid/"
            className="group rounded-xl border border-[var(--t-border)] bg-[var(--t-surface-2)] p-4 transition-colors hover:border-[var(--t-accent)]"
          >
            <div className="font-mono text-xs font-bold text-[var(--t-accent)] group-hover:underline">
              Mermaid Studio →
            </div>
            <div className="mt-1 text-xs font-semibold text-[var(--t-text)]">
              Architecture Diagram Workbench
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--t-text-muted)]">
              Avionics &amp; software templates, live Light/Dark theme sync, zoom, fullscreen
              preview, SVG copy, and 1×/2×/4× PNG export.
            </p>
          </Link>
        </div>

        <div className="border-t border-[var(--t-border-subtle)] pt-3">
          <Link
            href="/tools/"
            className="font-mono text-[11px] text-[var(--t-text-muted)] hover:text-[var(--t-accent)]"
          >
            ← Back to All Tools
          </Link>
        </div>
      </div>
    </main>
  );
}
