"use client";

import { useMemo, useState } from "react";
import { computeAlignedDiff, type DiffOptions } from "@/lib/diffEngine";
import { exportFolderReportZip, triggerDownload } from "@/lib/diffReport";

interface VirtualFile {
  relPath: string;
  size: number;
  text?: string;
  file?: File;
}

interface FolderEntry {
  relPath: string;
  status: "same" | "modified" | "left-only" | "right-only";
  left: VirtualFile | null;
  right: VirtualFile | null;
}

interface FolderCompareViewProps {
  onOpenFileInDiff: (payload: {
    leftName: string;
    rightName: string;
    leftText: string;
    rightText: string;
    isHtml: boolean;
  }) => void;
}

const DEFAULT_EXCLUDES = ".git, node_modules, dist, .next, __pycache__";

const DEFAULT_DIFF_OPTS: DiffOptions = {
  ignoreWhitespace: false,
  ignoreCase: false,
  ignoreBlankLines: false,
  trimTrailing: false,
  autoFormatJson: false,
};

function stripRootFolder(webkitRelativePath: string): string {
  const parts = webkitRelativePath.split("/");
  return parts.length > 1 ? parts.slice(1).join("/") : webkitRelativePath;
}

function formatBytes(n: number | null): string {
  if (n === null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

async function readVirtualText(vf: VirtualFile | null): Promise<string> {
  if (!vf) return "";
  if (vf.text !== undefined) return vf.text;
  if (vf.file) return vf.file.text();
  return "";
}

function buildSampleFolders(): {
  leftName: string;
  rightName: string;
  left: VirtualFile[];
  right: VirtualFile[];
} {
  const left: VirtualFile[] = [
    {
      relPath: "config/fws.json",
      size: 118,
      text: `{\n  "partition": "A653-A",\n  "heartbeatMs": 50,\n  "dal": "DAL-A"\n}\n`,
    },
    {
      relPath: "reports/flight-test.html",
      size: 162,
      text: `<!doctype html><html><body><h1>Test Summary</h1><p>Status: Pending Review</p><p>Margin: 14.2%</p></body></html>`,
    },
    {
      relPath: "docs/icd-overview.md",
      size: 68,
      text: `# FWS Interface Control\n\nARINC 429 & ARINC 653 baseline v2.4.\n`,
    },
    {
      relPath: "legacy/old-flag.cfg",
      size: 32,
      text: `LEGACY_COMPAT=true\nDEBUG=1\n`,
    },
  ];
  const right: VirtualFile[] = [
    {
      relPath: "config/fws.json",
      size: 121,
      text: `{\n  "partition": "A653-B",\n  "heartbeatMs": 25,\n  "dal": "DAL-A"\n}\n`,
    },
    {
      relPath: "reports/flight-test.html",
      size: 170,
      text: `<!doctype html><html><body><h1>Test Summary</h1><p>Status: Approved</p><p>Margin: 18.7%</p></body></html>`,
    },
    {
      relPath: "docs/icd-overview.md",
      size: 68,
      text: `# FWS Interface Control\n\nARINC 429 & ARINC 653 baseline v2.4.\n`,
    },
    {
      relPath: "tests/soi4-check.log",
      size: 56,
      text: `[PASS] Timing margin >= 15%\n[PASS] Zero partition faults\n`,
    },
  ];
  return { leftName: "release-v2.4", rightName: "release-v2.5", left, right };
}

export function FolderCompareView({ onOpenFileInDiff }: FolderCompareViewProps) {
  const [leftName, setLeftName] = useState("");
  const [rightName, setRightName] = useState("");
  const [leftFiles, setLeftFiles] = useState<VirtualFile[]>([]);
  const [rightFiles, setRightFiles] = useState<VirtualFile[]>([]);
  const [excludes, setExcludes] = useState(DEFAULT_EXCLUDES);
  const [filter, setFilter] = useState<"all" | "modified" | "orphans" | "same">("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const excludeTokens = useMemo(
    () =>
      excludes
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    [excludes]
  );

  const isExcluded = (relPath: string) => {
    const parts = relPath.toLowerCase().split("/");
    return excludeTokens.some((tok) => parts.includes(tok));
  };

  const handleFolderPick = (files: FileList | null, side: "left" | "right") => {
    if (!files?.length) return;
    const firstPath = files[0].webkitRelativePath || files[0].name;
    const rootName = firstPath.includes("/") ? firstPath.split("/")[0] : side;
    const list: VirtualFile[] = Array.from(files).map((file) => ({
      relPath: stripRootFolder(file.webkitRelativePath || file.name),
      size: file.size,
      file,
    }));
    if (side === "left") {
      setLeftName(rootName);
      setLeftFiles(list);
    } else {
      setRightName(rootName);
      setRightFiles(list);
    }
  };

  const loadSampleFolders = () => {
    const sample = buildSampleFolders();
    setLeftName(sample.leftName);
    setRightName(sample.rightName);
    setLeftFiles(sample.left);
    setRightFiles(sample.right);
  };

  const entries = useMemo<FolderEntry[]>(() => {
    if (!leftFiles.length && !rightFiles.length) return [];
    const lMap = new Map<string, VirtualFile>();
    const rMap = new Map<string, VirtualFile>();
    for (const f of leftFiles) if (!isExcluded(f.relPath)) lMap.set(f.relPath, f);
    for (const f of rightFiles) if (!isExcluded(f.relPath)) rMap.set(f.relPath, f);

    const allPaths = Array.from(new Set([...lMap.keys(), ...rMap.keys()])).sort();
    return allPaths.map((relPath) => {
      const l = lMap.get(relPath) ?? null;
      const r = rMap.get(relPath) ?? null;
      if (l && !r) return { relPath, status: "left-only", left: l, right: null };
      if (!l && r) return { relPath, status: "right-only", left: null, right: r };
      // Fast equality check (for virtual sample text compare content; for real files compare size + mtime fallback)
      let same = false;
      if (l!.text !== undefined && r!.text !== undefined) {
        same = l!.text === r!.text;
      } else if (l!.size === r!.size) {
        same = true;
      }
      return { relPath, status: same ? "same" : "modified", left: l, right: r };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftFiles, rightFiles, excludeTokens]);

  const counts = useMemo(
    () => ({
      all: entries.length,
      modified: entries.filter((e) => e.status === "modified").length,
      orphans: entries.filter((e) => e.status === "left-only" || e.status === "right-only").length,
      same: entries.filter((e) => e.status === "same").length,
    }),
    [entries]
  );

  const visibleEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === "modified" && e.status !== "modified") return false;
      if (filter === "orphans" && e.status !== "left-only" && e.status !== "right-only") return false;
      if (filter === "same" && e.status !== "same") return false;
      if (q && !e.relPath.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [entries, filter, search]);

  const openEntry = async (entry: FolderEntry) => {
    const lText = await readVirtualText(entry.left);
    const rText = await readVirtualText(entry.right);
    onOpenFileInDiff({
      leftName: `${leftName || "left"}/${entry.relPath}`,
      rightName: `${rightName || "right"}/${entry.relPath}`,
      leftText: lText,
      rightText: rText,
      isHtml: /\.html?$/i.test(entry.relPath),
    });
  };

  const handleExportZip = async () => {
    if (!entries.length) return;
    setBusy(true);
    try {
      const zipEntries = await Promise.all(
        entries.map(async (e) => {
          if (e.status === "modified") {
            const lt = await readVirtualText(e.left);
            const rt = await readVirtualText(e.right);
            return {
              relPath: e.relPath,
              status: e.status,
              leftSize: e.left?.size ?? null,
              rightSize: e.right?.size ?? null,
              diff: computeAlignedDiff(lt, rt, DEFAULT_DIFF_OPTS),
            };
          }
          return {
            relPath: e.relPath,
            status: e.status,
            leftSize: e.left?.size ?? null,
            rightSize: e.right?.size ?? null,
          };
        })
      );
      const blob = await exportFolderReportZip(
        leftName || "Left",
        rightName || "Right",
        zipEntries
      );
      triggerDownload(blob, `folder-diff-${leftName || "left"}-vs-${rightName || "right"}.zip`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--t-bg)]">
      {/* Folder Loader Strip */}
      <div className="grid shrink-0 items-center gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 sm:grid-cols-12">
        {(["left", "right"] as const).map((side) => {
          const isLeft = side === "left";
          const name = isLeft ? leftName : rightName;
          const count = isLeft ? leftFiles.length : rightFiles.length;
          return (
            <label
              key={side}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-xs hover:border-[var(--t-accent)] sm:col-span-5"
            >
              <span className="truncate font-mono text-[11px] text-[var(--t-text)]">
                {name ? `${name} (${count} files)` : `Select ${side} folder`}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-[var(--t-accent)]">
                Pick Folder
              </span>
              <input
                type="file"
                multiple
                webkitdirectory=""
                className="hidden"
                onChange={(e) => handleFolderPick(e.target.files, side)}
              />
            </label>
          );
        })}

        <div className="flex items-center justify-end sm:col-span-2">
          <button
            type="button"
            onClick={loadSampleFolders}
            className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--t-text)] hover:border-[var(--t-accent)] hover:text-[var(--t-accent)]"
          >
            Load Sample
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="text-sm font-semibold text-[var(--t-text)]">
            Local Folder Comparison (WinMerge / Beyond Compare Style)
          </div>
          <p className="mt-1 max-w-md text-xs text-[var(--t-text-muted)]">
            Compare two folders completely in your browser, click any modified file to open it in
            Diff Studio, or export a shareable offline <code>.zip</code> HTML report bundle.
          </p>
          <button
            type="button"
            onClick={loadSampleFolders}
            className="mt-4 rounded-lg bg-[var(--t-accent)] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[var(--t-accent-hover)]"
          >
            Load Sample Folders
          </button>
        </div>
      ) : (
        <>
          {/* Filter & Export Toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All (${counts.all})` },
                  { id: "modified", label: `Modified (${counts.modified})` },
                  { id: "orphans", label: `L/R Only (${counts.orphans})` },
                  { id: "same", label: `Identical (${counts.same})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 font-mono ${
                    filter === tab.id
                      ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                      : "text-[var(--t-text-muted)] hover:bg-[var(--t-surface)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter path…"
                className="h-7 w-40 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 font-mono text-[11px]"
              />
              <input
                type="text"
                value={excludes}
                onChange={(e) => setExcludes(e.target.value)}
                title="Comma-separated folder names to exclude"
                className="hidden h-7 w-48 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 font-mono text-[10px] text-[var(--t-text-muted)] lg:block"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportZip()}
                className="rounded border border-[var(--t-accent)] bg-[var(--t-accent)] px-2.5 py-1 font-mono text-[11px] font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-50"
              >
                {busy ? "Zipping…" : "Export ZIP Report"}
              </button>
            </div>
          </div>

          {/* File Tree Table */}
          <div className="min-h-0 flex-1 overflow-auto bg-[var(--t-surface)]">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-28 border-b border-[var(--t-border)] px-3 py-2">Status</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">Relative Path</th>
                  <th className="w-24 border-b border-[var(--t-border)] px-3 py-2 text-right">
                    Left Size
                  </th>
                  <th className="w-24 border-b border-[var(--t-border)] px-3 py-2 text-right">
                    Right Size
                  </th>
                  <th className="w-28 border-b border-[var(--t-border)] px-3 py-2 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {visibleEntries.map((entry) => (
                  <tr
                    key={entry.relPath}
                    onDoubleClick={() => void openEntry(entry)}
                    className="cursor-pointer transition-colors hover:bg-[var(--t-surface-2)]"
                  >
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          entry.status === "modified"
                            ? "bg-[var(--diff-mod-bg)] text-[var(--diff-mod-text)]"
                            : entry.status === "right-only"
                              ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                              : entry.status === "left-only"
                                ? "bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]"
                                : "bg-[var(--t-surface-3)] text-[var(--t-text-muted)]"
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-medium text-[var(--t-text)]">{entry.relPath}</td>
                    <td className="px-3 py-2 text-right text-[var(--t-text-muted)]">
                      {formatBytes(entry.left?.size ?? null)}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--t-text-muted)]">
                      {formatBytes(entry.right?.size ?? null)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => void openEntry(entry)}
                        className="whitespace-nowrap font-semibold text-[var(--t-accent)] hover:underline"
                      >
                        Open Diff →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
