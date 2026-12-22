"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  TOOLS_CATALOG,
  TOOL_CATEGORIES,
  type ToolCatalogItem,
  type ToolCategory,
} from "@/data/toolsCatalog";

type ViewMode = "grid" | "list" | "details";
type FilterTab = "All" | "Pinned" | ToolCategory;

const FAV_STORAGE_KEY = "yensea-tools-favorites";
const VIEW_STORAGE_KEY = "yensea-tools-view";

function ToolIcon({ icon, color }: { icon: ToolCatalogItem["icon"]; color: string }) {
  const style = { backgroundColor: `${color}18`, color };
  if (icon === "diff") {
    return (
      <span
        style={style}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="8" height="16" rx="1.5" />
          <rect x="13" y="4" width="8" height="16" rx="1.5" />
          <path d="M5.5 9h3M5.5 13h3M15.5 9h3M15.5 13h3M15.5 16h2" />
        </svg>
      </span>
    );
  }
  if (icon === "pdf") {
    return (
      <span
        style={style}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <path d="M9 15h6M9 11h2" />
        </svg>
      </span>
    );
  }
  if (icon === "bitscope") {
    return (
      <span
        style={style}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3" />
          <path d="M9.5 12h1.5l1-2 1.5 4 1-2h1" />
        </svg>
      </span>
    );
  }
  if (icon === "data") {
    return (
      <span
        style={style}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 4H6a2 2 0 0 0-2 2v3a2 2 0 0 1-2 2 2 2 0 0 1 2 2v3a2 2 0 0 0 2 2h2" />
          <path d="M16 4h2a2 2 0 0 1 2 2v3a2 2 0 0 0 2 2 2 2 0 0 0-2 2v3a2 2 0 0 1-2 2h-2" />
          <circle cx="12" cy="12" r="1.5" />
        </svg>
      </span>
    );
  }
  return (
    <span
      style={style}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="6" height="5" rx="1" />
        <rect x="15" y="4" width="6" height="5" rx="1" />
        <rect x="9" y="15" width="6" height="5" rx="1" />
        <path d="M6 9v3h12V9M12 12v3" />
      </svg>
    </span>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

const DEFAULT_FAVORITES = TOOLS_CATALOG.filter((t) => t.defaultPinned).map((t) => t.id);

function loadInitialFavorites(): string[] {
  if (typeof window === "undefined") {
    return DEFAULT_FAVORITES;
  }
  try {
    const raw = window.localStorage.getItem(FAV_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === "string");
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FAVORITES;
}

function loadInitialView(): ViewMode {
  if (typeof window === "undefined") return "grid";
  try {
    const raw = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (raw === "grid" || raw === "list" || raw === "details") return raw;
  } catch {
    // ignore storage errors
  }
  return "grid";
}

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function ToolsLauncher() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FilterTab>("All");
  const isClient = useIsClient();
  const [favorites, setFavorites] = useState<string[]>(() => loadInitialFavorites());
  const [view, setView] = useState<ViewMode>(() => loadInitialView());
  const hydrated = isClient;
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === searchRef.current) {
        setQuery("");
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const changeView = (next: ViewMode) => {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = TOOLS_CATALOG.filter((tool) => {
      if (category === "Pinned" && !favorites.includes(tool.id)) return false;
      if (category !== "All" && category !== "Pinned" && tool.category !== category) return false;
      if (!q) return true;
      const haystack = [
        tool.name,
        tool.shortName,
        tool.summary,
        tool.description,
        tool.category,
        tool.replaces,
        tool.engine,
        ...tool.tags,
      ]
        .join(" ")
        .toLowerCase();
      return q.split(/\s+/).every((token) => haystack.includes(token));
    });

    // Always float favorites first inside the current view
    return [...list].sort((a, b) => {
      const af = favorites.includes(a.id) ? 0 : 1;
      const bf = favorites.includes(b.id) ? 0 : 1;
      return af - bf;
    });
  }, [query, category, favorites]);

  const pinnedCount = favorites.length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Compact Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--t-text)] sm:text-3xl">
            Engineering Workbench
          </h1>
          <p className="mt-1 text-sm text-[var(--t-text-muted)]">
            Native, zero-upload utilities built for confidential enterprise work. No popups, no
            cloud processing.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--t-text-faint)]">
          <span>{TOOLS_CATALOG.length} tools</span>
          <span>·</span>
          <span>{hydrated ? pinnedCount : 0} pinned</span>
          <span>·</span>
          <a href="#about" className="text-[var(--t-accent)] hover:underline">
            About &amp; QR
          </a>
        </div>
      </div>

      {/* Command Search + Controls Toolbar */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Snappy Search Input */}
          <div className="relative min-w-[220px] flex-1">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--t-text-faint)]"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools, formats (xlsx, html, pdf, arinc)…"
              className="h-9 w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] pl-9 pr-16 text-sm text-[var(--t-text)] placeholder:text-[var(--t-text-faint)] focus:border-[var(--t-accent)] focus:bg-[var(--t-surface)] focus:outline-none"
            />
            <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="rounded px-1.5 py-0.5 font-mono text-[10px] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-3)]"
                >
                  Clear
                </button>
              ) : (
                <kbd className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--t-text-faint)]">
                  Ctrl K
                </kbd>
              )}
            </div>
          </div>

          {/* View Mode Switcher: Grid | List | Details */}
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5"
          >
            {(
              [
                { id: "grid", label: "Grid" },
                { id: "list", label: "List" },
                { id: "details", label: "Details" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => changeView(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  view === opt.id
                    ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                    : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--t-border-subtle)] pt-2.5">
          {(["All", "Pinned", ...TOOL_CATEGORIES.slice(1)] as FilterTab[]).map((tab) => {
            const active = category === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setCategory(tab)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                    : "text-[var(--t-text-muted)] hover:bg-[var(--t-surface-2)] hover:text-[var(--t-text)]"
                }`}
              >
                {tab === "Pinned" && (
                  <span className="text-amber-500">
                    <StarIcon filled={active} />
                  </span>
                )}
                <span>{tab}</span>
                {tab === "Pinned" && hydrated && (
                  <span className="font-mono text-[10px] opacity-75">({pinnedCount})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filteredTools.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--t-text)]">No matching tools found.</p>
          <p className="mt-1 text-xs text-[var(--t-text-muted)]">
            Try clearing your search or switching back to &ldquo;All&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
            className="mt-4 rounded-lg border border-[var(--t-border)] px-3 py-1.5 text-xs font-medium hover:border-[var(--t-accent)]"
          >
            Reset filters
          </button>
        </div>
      ) : view === "grid" ? (
        /* GRID VIEW */
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => {
            const isFav = favorites.includes(tool.id);
            return (
              <div
                key={tool.id}
                className="group relative flex flex-col justify-between rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 transition-all hover:border-[var(--t-accent)] hover:shadow-sm"
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <ToolIcon icon={tool.icon} color={tool.accentColor} />
                    <button
                      type="button"
                      onClick={() => toggleFavorite(tool.id)}
                      aria-label={isFav ? `Unpin ${tool.name}` : `Pin ${tool.name}`}
                      title={isFav ? "Remove from favourites" : "Add to favourites"}
                      className={`rounded-md p-1.5 transition-colors ${
                        isFav
                          ? "text-amber-500 hover:bg-amber-500/10"
                          : "text-[var(--t-text-faint)] hover:bg-[var(--t-surface-2)] hover:text-[var(--t-text)]"
                      }`}
                    >
                      <StarIcon filled={isFav} />
                    </button>
                  </div>

                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--t-text-faint)]">
                      {tool.category}
                    </span>
                    {tool.status === "Flagship" && (
                      <span className="rounded bg-[var(--t-accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--t-accent)]">
                        Flagship
                      </span>
                    )}
                  </div>

                  <Link
                    href={tool.href}
                    className="block text-base font-semibold text-[var(--t-text)] group-hover:text-[var(--t-accent)]"
                  >
                    {tool.name}
                  </Link>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--t-text-muted)]">
                    {tool.summary}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--t-border-subtle)] pt-3 text-[11px]">
                  <span
                    title={`vs. ${tool.replaces}`}
                    className="min-w-0 truncate font-mono text-[var(--t-text-faint)]"
                  >
                    vs. {tool.replaces}
                  </span>
                  <Link
                    href={tool.href}
                    className="shrink-0 font-mono font-semibold text-[var(--t-accent)] hover:underline"
                  >
                    Open →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : view === "list" ? (
        /* LIST VIEW */
        <div className="divide-y divide-[var(--t-border-subtle)] overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
          {filteredTools.map((tool) => {
            const isFav = favorites.includes(tool.id);
            return (
              <div
                key={tool.id}
                className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-[var(--t-surface-2)]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(tool.id)}
                    aria-label={isFav ? `Unpin ${tool.name}` : `Pin ${tool.name}`}
                    className={`shrink-0 rounded p-1 ${
                      isFav
                        ? "text-amber-500"
                        : "text-[var(--t-text-faint)] hover:text-[var(--t-text)]"
                    }`}
                  >
                    <StarIcon filled={isFav} />
                  </button>
                  <ToolIcon icon={tool.icon} color={tool.accentColor} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={tool.href}
                        className="truncate text-sm font-semibold text-[var(--t-text)] hover:text-[var(--t-accent)]"
                      >
                        {tool.name}
                      </Link>
                      <span className="hidden rounded border border-[var(--t-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--t-text-faint)] sm:inline">
                        {tool.category}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[var(--t-text-muted)]">{tool.summary}</p>
                  </div>
                </div>
                <Link
                  href={tool.href}
                  className="shrink-0 rounded-md border border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--t-text)] hover:border-[var(--t-accent)] hover:text-[var(--t-accent)]"
                >
                  Launch →
                </Link>
              </div>
            );
          })}
        </div>
      ) : (
        /* DETAILS TABLE VIEW */
        <div className="overflow-x-auto rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--t-border)] bg-[var(--t-surface-2)] font-mono text-[10px] uppercase tracking-wider text-[var(--t-text-faint)]">
                <th className="w-10 px-3 py-2.5">Pin</th>
                <th className="px-3 py-2.5">Tool</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Replaces</th>
                <th className="px-3 py-2.5">Engine</th>
                <th className="px-3 py-2.5">Privacy</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--t-border-subtle)]">
              {filteredTools.map((tool) => {
                const isFav = favorites.includes(tool.id);
                return (
                  <tr
                    key={tool.id}
                    className="transition-colors hover:bg-[var(--t-surface-2)]"
                  >
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(tool.id)}
                        aria-label={isFav ? `Unpin ${tool.name}` : `Pin ${tool.name}`}
                        className={
                          isFav
                            ? "text-amber-500"
                            : "text-[var(--t-text-faint)] hover:text-[var(--t-text)]"
                        }
                      >
                        <StarIcon filled={isFav} />
                      </button>
                    </td>
                    <td className="px-3 py-3 font-medium text-[var(--t-text)]">
                      <Link href={tool.href} className="hover:text-[var(--t-accent)]">
                        {tool.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3 font-mono text-[var(--t-text-muted)]">
                      {tool.category}
                    </td>
                    <td className="px-3 py-3 text-[var(--t-text-muted)]">{tool.replaces}</td>
                    <td className="px-3 py-3 font-mono text-[11px] text-[var(--t-text-muted)]">
                      {tool.engine}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        {tool.privacy}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link
                        href={tool.href}
                        className="font-mono font-semibold text-[var(--t-accent)] hover:underline"
                      >
                        Open →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quiet About & Support Panel (Zero Popups) */}
      <section
        id="about"
        className="mt-12 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 sm:p-6"
      >
        <div className="grid items-center gap-6 md:grid-cols-12">
          <div className="md:col-span-9">
            <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--t-accent)]">
              About &amp; Zero-Data Guarantee
            </div>
            <h2 className="text-base font-semibold text-[var(--t-text)]">
              Built for Confidential Engineering Workflows
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--t-text-muted)]">
              Every tool runs completely inside your browser&apos;s local memory. No files leave your
              laptop, no analytics track your inputs, and no popups interrupt your work.
            </p>
          </div>
          <div className="flex items-center gap-3 md:col-span-3 md:justify-end">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-[var(--t-border)] bg-white p-1.5 text-slate-900">
              <svg viewBox="0 0 100 100" className="h-full w-full" aria-label="Support QR slot">
                <rect x="6" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                <rect x="14" y="14" width="10" height="10" fill="currentColor" />
                <rect x="68" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                <rect x="76" y="14" width="10" height="10" fill="currentColor" />
                <rect x="6" y="68" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                <rect x="14" y="76" width="10" height="10" fill="currentColor" />
                <rect x="42" y="14" width="10" height="10" fill="currentColor" />
                <rect x="42" y="42" width="16" height="16" fill="currentColor" />
                <rect x="70" y="70" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="6" />
                <rect x="44" y="76" width="10" height="14" fill="currentColor" />
              </svg>
            </div>
            <div className="text-[11px] leading-snug text-[var(--t-text-muted)]">
              <div className="font-semibold text-[var(--t-text)]">100% Free &amp; Offline</div>
              <div>Zero uploads · No ads</div>
              <div className="font-mono text-[10px] text-[var(--t-accent)]">Local browser RAM</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
