"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TOOLS_CATALOG } from "@/data/toolsCatalog";
import { KeepAwakeToggle } from "@/components/KeepAwakeToggle";
import { ThemeToggle } from "@/components/ThemeToggle";

export function ToolsShellHeader() {
  const pathname = usePathname() || "/tools";
  const normalizedPath = pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
  const activeTool = TOOLS_CATALOG.find((t) => normalizedPath === t.href);

  return (
    <header className="sticky top-0 z-40 flex h-11 shrink-0 items-center justify-between border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 text-xs sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/tools"
          className="flex shrink-0 items-center gap-2 font-mono font-bold tracking-tight text-[var(--t-text)] hover:text-[var(--t-accent)]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded bg-[var(--t-accent)] text-[10px] font-extrabold text-white">
            Y
          </span>
          <span className="hidden sm:inline">TOOLS</span>
        </Link>

        {activeTool ? (
          <>
            <span className="text-[var(--t-text-faint)]">/</span>
            <span className="truncate font-medium text-[var(--t-text)]">
              {activeTool.shortName}
            </span>
          </>
        ) : (
          <span className="hidden font-mono text-[10px] text-[var(--t-text-faint)] sm:inline">
            LOCAL WORKBENCH
          </span>
        )}

        {/* Quick tool switchers on larger screens */}
        <nav className="ml-4 hidden items-center gap-1 border-l border-[var(--t-border-subtle)] pl-3 lg:flex">
          <Link
            href="/tools"
            className={`rounded px-2 py-1 font-medium transition-colors ${
              normalizedPath === "/tools"
                ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                : "text-[var(--t-text-muted)] hover:bg-[var(--t-surface-2)] hover:text-[var(--t-text)]"
            }`}
          >
            All
          </Link>
          {TOOLS_CATALOG.map((tool) => {
            const isActive = normalizedPath === tool.href;
            return (
              <Link
                key={tool.id}
                href={tool.href}
                className={`rounded px-2 py-1 font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                    : "text-[var(--t-text-muted)] hover:bg-[var(--t-surface-2)] hover:text-[var(--t-text)]"
                }`}
              >
                {tool.shortName}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          title="All processing runs 100% locally in your browser. Zero uploads, zero telemetry."
          className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 sm:inline-flex dark:text-emerald-400"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          LOCAL
        </span>

        <Link
          href="/"
          title="Back to yensea.com portfolio"
          className="hidden rounded border border-[var(--t-border)] px-2 py-1 font-mono text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)] md:inline-flex"
        >
          yensea.com
        </Link>

        <KeepAwakeToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}
