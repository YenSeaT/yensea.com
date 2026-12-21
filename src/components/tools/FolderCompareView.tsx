"use client";

import { useEffect, useMemo, useState } from "react";
import JSZip from "jszip";
import { computeAlignedDiff, type DiffOptions } from "@/lib/diffEngine";
import { exportFolderReportZip, triggerDownload } from "@/lib/diffReport";

interface VirtualFile {
  relPath: string;
  size: number;
  text?: string;
  bytes?: Uint8Array;
  file?: File;
}

interface FolderEntry {
  relPath: string;
  status: "same" | "modified" | "left-only" | "right-only";
  left: VirtualFile | null;
  right: VirtualFile | null;
  hashChecked?: boolean;
}

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: Map<string, TreeNode>;
  entry?: FolderEntry;
  status: "same" | "modified" | "left-only" | "right-only";
  leftSize: number;
  rightSize: number;
  diffCount: number;
  fileCount: number;
}

interface TreeRow {
  kind: "dir" | "file";
  path: string;
  name: string;
  depth: number;
  status: "same" | "modified" | "left-only" | "right-only";
  leftSize: number | null;
  rightSize: number | null;
  diffCount: number;
  fileCount: number;
  collapsed?: boolean;
  entry?: FolderEntry;
}

function buildFolderTree(entries: FolderEntry[]): { rows: (collapsedDirs: Set<string>) => TreeRow[]; allDirPaths: string[] } {
  const root: TreeNode = {
    name: "",
    path: "",
    isDir: true,
    children: new Map(),
    status: "same",
    leftSize: 0,
    rightSize: 0,
    diffCount: 0,
    fileCount: 0,
  };
  const allDirPaths: string[] = [];

  for (const entry of entries) {
    const parts = entry.relPath.split("/");
    let cur = root;
    let accPath = "";
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      accPath = accPath ? `${accPath}/${part}` : part;
      const isLast = i === parts.length - 1;
      if (isLast) {
        cur.children.set(`file:${accPath}`, {
          name: part,
          path: entry.relPath,
          isDir: false,
          children: new Map(),
          entry,
          status: entry.status,
          leftSize: entry.left?.size ?? 0,
          rightSize: entry.right?.size ?? 0,
          diffCount: entry.status === "same" ? 0 : 1,
          fileCount: 1,
        });
      } else {
        let dir = cur.children.get(`dir:${accPath}`);
        if (!dir) {
          dir = {
            name: part,
            path: accPath,
            isDir: true,
            children: new Map(),
            status: "same",
            leftSize: 0,
            rightSize: 0,
            diffCount: 0,
            fileCount: 0,
          };
          cur.children.set(`dir:${accPath}`, dir);
          allDirPaths.push(accPath);
        }
        cur = dir;
      }
    }
  }

  const computeStats = (node: TreeNode) => {
    if (!node.isDir) return;
    let leftSize = 0;
    let rightSize = 0;
    let diffCount = 0;
    let fileCount = 0;
    let hasMod = false;
    let hasLeftOnly = false;
    let hasRightOnly = false;
    let hasSame = false;
    for (const child of node.children.values()) {
      computeStats(child);
      leftSize += child.leftSize;
      rightSize += child.rightSize;
      diffCount += child.diffCount;
      fileCount += child.fileCount;
      if (child.status === "modified") hasMod = true;
      else if (child.status === "left-only") hasLeftOnly = true;
      else if (child.status === "right-only") hasRightOnly = true;
      else hasSame = true;
    }
    node.leftSize = leftSize;
    node.rightSize = rightSize;
    node.diffCount = diffCount;
    node.fileCount = fileCount;
    if (hasMod || (hasLeftOnly && hasRightOnly) || ((hasLeftOnly || hasRightOnly) && hasSame)) {
      node.status = "modified";
    } else if (hasLeftOnly) {
      node.status = "left-only";
    } else if (hasRightOnly) {
      node.status = "right-only";
    } else {
      node.status = "same";
    }
  };
  computeStats(root);

  const flatten = (node: TreeNode, depth: number, collapsedDirs: Set<string>, out: TreeRow[]) => {
    const kids = Array.from(node.children.values()).sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const child of kids) {
      if (child.isDir) {
        const collapsed = collapsedDirs.has(child.path);
        out.push({
          kind: "dir",
          path: child.path,
          name: child.name,
          depth,
          status: child.status,
          leftSize: child.leftSize,
          rightSize: child.rightSize,
          diffCount: child.diffCount,
          fileCount: child.fileCount,
          collapsed,
        });
        if (!collapsed) flatten(child, depth + 1, collapsedDirs, out);
      } else if (child.entry) {
        out.push({
          kind: "file",
          path: child.path,
          name: child.name,
          depth,
          status: child.status,
          leftSize: child.entry.left?.size ?? null,
          rightSize: child.entry.right?.size ?? null,
          diffCount: child.diffCount,
          fileCount: 1,
          entry: child.entry,
        });
      }
    }
  };

  return {
    allDirPaths,
    rows: (collapsedDirs: Set<string>) => {
      const out: TreeRow[] = [];
      flatten(root, 0, collapsedDirs, out);
      return out;
    },
  };
}

export interface ExternalFolderDrop {
  rev: number;
  folders?: { name: string; files: { relPath: string; size: number; file: File }[] }[];
  zips?: File[];
}

interface FolderCompareViewProps {
  onOpenFileInDiff: (payload: {
    leftName: string;
    rightName: string;
    leftText: string;
    rightText: string;
    isHtml: boolean;
  }) => void;
  externalDrop?: ExternalFolderDrop | null;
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
  if (vf.bytes) return new TextDecoder("utf-8", { fatal: false }).decode(vf.bytes);
  if (vf.file) return vf.file.text();
  return "";
}

async function sha256Hex(vf: VirtualFile): Promise<string> {
  let buf: ArrayBuffer;
  if (vf.bytes) {
    buf = vf.bytes.buffer.slice(vf.bytes.byteOffset, vf.bytes.byteOffset + vf.bytes.byteLength) as ArrayBuffer;
  } else if (vf.text !== undefined) {
    buf = new TextEncoder().encode(vf.text).buffer as ArrayBuffer;
  } else if (vf.file) {
    buf = await vf.file.arrayBuffer();
  } else {
    return "";
  }
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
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
      size: 64,
      text: `{\n  "partition": "A653-A",\n  "heartbeatMs": 50,\n  "dal": "DAL-A"\n}\n`,
    },
    {
      relPath: "reports/flight-test.html",
      size: 109,
      text: `<!doctype html><html><body><h1>Test Summary</h1><p>Status: Pending Review</p><p>Margin: 14.2%</p></body></html>`,
    },
    {
      relPath: "docs/icd-overview.md",
      size: 59,
      text: `# FWS Interface Control\n\nARINC 429 & ARINC 653 baseline v2.4.\n`,
    },
    {
      relPath: "legacy/old-flag.cfg",
      size: 27,
      text: `LEGACY_COMPAT=true\nDEBUG=1\n`,
    },
  ];
  const right: VirtualFile[] = [
    {
      relPath: "config/fws.json",
      size: 64,
      // Same size (64 bytes) as left! Demonstrates why SHA-256 mode beats size-only check.
      text: `{\n  "partition": "A653-B",\n  "heartbeatMs": 25,\n  "dal": "DAL-A"\n}\n`,
    },
    {
      relPath: "reports/flight-test.html",
      size: 103,
      text: `<!doctype html><html><body><h1>Test Summary</h1><p>Status: Approved</p><p>Margin: 18.7%</p></body></html>`,
    },
    {
      relPath: "docs/icd-overview.md",
      size: 59,
      text: `# FWS Interface Control\n\nARINC 429 & ARINC 653 baseline v2.4.\n`,
    },
    {
      relPath: "tests/soi4-check.log",
      size: 54,
      text: `[PASS] Timing margin >= 15%\n[PASS] Zero partition faults\n`,
    },
  ];
  return { leftName: "release-v2.4", rightName: "release-v2.5", left, right };
}

export function FolderCompareView({ onOpenFileInDiff, externalDrop }: FolderCompareViewProps) {
  const [leftName, setLeftName] = useState("");
  const [rightName, setRightName] = useState("");
  const [leftFiles, setLeftFiles] = useState<VirtualFile[]>([]);
  const [rightFiles, setRightFiles] = useState<VirtualFile[]>([]);
  const [excludes, setExcludes] = useState(DEFAULT_EXCLUDES);
  const [filter, setFilter] = useState<"all" | "modified" | "orphans" | "same">("all");
  const [search, setSearch] = useState("");
  const [compareMode, setCompareMode] = useState<"fast" | "sha256">("sha256");
  const [viewMode, setViewMode] = useState<"split" | "tree" | "flat">("split");
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(() => new Set());
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [scopeFolder, setScopeFolder] = useState<string | null>(null);
  const [hashResults, setHashResults] = useState<Record<string, boolean>>({});
  const [hashing, setHashing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setError(null);
    setHashResults({});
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

  const handleZipPick = async (file: File | undefined, side: "left" | "right") => {
    if (!file) return;
    setError(null);
    setHashResults({});
    setBusy(true);
    try {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const list: VirtualFile[] = [];
      const entries = Object.values(zip.files).filter((zf) => !zf.dir);
      for (const zf of entries) {
        const bytes = await zf.async("uint8array");
        list.push({
          relPath: zf.name,
          size: bytes.byteLength,
          bytes,
        });
      }
      if (side === "left") {
        setLeftName(`[ZIP] ${file.name}`);
        setLeftFiles(list);
      } else {
        setRightName(`[ZIP] ${file.name}`);
        setRightFiles(list);
      }
    } catch {
      setError(`Could not open ZIP archive: ${file.name}`);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!externalDrop) return;
    queueMicrotask(() => {
      if (externalDrop.folders && externalDrop.folders.length > 0) {
        setError(null);
        setHashResults({});
        setScopeFolder(null);
        setSelectedPaths([]);
        const [f0, f1] = externalDrop.folders;
        if (f0) {
          setLeftName(f0.name);
          setLeftFiles(f0.files);
        }
        if (f1) {
          setRightName(f1.name);
          setRightFiles(f1.files);
        }
      } else if (externalDrop.zips && externalDrop.zips.length > 0) {
        const [z0, z1] = externalDrop.zips;
        if (z0) void handleZipPick(z0, "left");
        if (z1) void handleZipPick(z1, "right");
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDrop?.rev]);

  const loadSampleFolders = () => {
    setError(null);
    setHashResults({});
    const sample = buildSampleFolders();
    setLeftName(sample.leftName);
    setRightName(sample.rightName);
    setLeftFiles(sample.left);
    setRightFiles(sample.right);
  };

  // Base pairs before async SHA-256 verification
  const basePairs = useMemo(() => {
    if (!leftFiles.length && !rightFiles.length) return [];
    const lMap = new Map<string, VirtualFile>();
    const rMap = new Map<string, VirtualFile>();
    for (const f of leftFiles) {
      if (!excludeTokens.some((tok) => f.relPath.toLowerCase().split("/").includes(tok))) {
        lMap.set(f.relPath, f);
      }
    }
    for (const f of rightFiles) {
      if (!excludeTokens.some((tok) => f.relPath.toLowerCase().split("/").includes(tok))) {
        rMap.set(f.relPath, f);
      }
    }
    const allPaths = Array.from(new Set([...lMap.keys(), ...rMap.keys()])).sort();
    return allPaths.map((relPath) => ({
      relPath,
      left: lMap.get(relPath) ?? null,
      right: rMap.get(relPath) ?? null,
    }));
  }, [leftFiles, rightFiles, excludeTokens]);

  // Run Web Crypto SHA-256 comparison when Accurate mode is enabled for same-size pairs
  useEffect(() => {
    if (compareMode !== "sha256" || basePairs.length === 0) return;
    if (typeof crypto === "undefined" || !crypto.subtle) return;
    let cancelled = false;
    const toHash = basePairs.filter(
      (p) => p.left && p.right && p.left.size === p.right.size && !(p.relPath in hashResults)
    );
    if (toHash.length === 0) return;

    const run = async () => {
      setHashing(true);
      const next: Record<string, boolean> = {};
      for (const p of toHash) {
        if (cancelled) return;
        try {
          const [hl, hr] = await Promise.all([sha256Hex(p.left!), sha256Hex(p.right!)]);
          next[p.relPath] = hl === hr;
        } catch {
          next[p.relPath] = p.left!.size === p.right!.size;
        }
      }
      if (!cancelled) {
        setHashResults((prev) => ({ ...prev, ...next }));
        setHashing(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareMode, basePairs]);

  const entries = useMemo<FolderEntry[]>(() => {
    return basePairs.map(({ relPath, left, right }) => {
      if (left && !right) return { relPath, status: "left-only", left, right: null };
      if (!left && right) return { relPath, status: "right-only", left: null, right };
      let same = false;
      if (compareMode === "fast") {
        // Fast mode strictly compares byte size only (even for in-memory sample files)
        same = left!.size === right!.size;
      } else if (left!.text !== undefined && right!.text !== undefined) {
        same = left!.text === right!.text;
      } else if (left!.size !== right!.size) {
        same = false;
      } else if (relPath in hashResults) {
        same = hashResults[relPath];
      } else {
        same = true;
      }
      return {
        relPath,
        status: same ? "same" : "modified",
        left,
        right,
        hashChecked: compareMode === "sha256" && relPath in hashResults,
      };
    });
  }, [basePairs, compareMode, hashResults]);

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
      if (isExcluded(e.relPath)) return false;
      if (scopeFolder && !e.relPath.startsWith(`${scopeFolder}/`)) return false;
      if (filter === "modified" && e.status !== "modified") return false;
      if (filter === "orphans" && e.status !== "left-only" && e.status !== "right-only") return false;
      if (filter === "same" && e.status !== "same") return false;
      if (q && !e.relPath.toLowerCase().includes(q)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, filter, search, excludeTokens, scopeFolder]);

  const treeData = useMemo(() => buildFolderTree(visibleEntries), [visibleEntries]);
  const treeRows = useMemo(() => treeData.rows(collapsedDirs), [treeData, collapsedDirs]);

  const toggleDir = (dirPath: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const toggleSelectFile = (relPath: string) => {
    setSelectedPaths((prev) => {
      if (prev.includes(relPath)) return prev.filter((p) => p !== relPath);
      if (prev.length >= 2) return [prev[1], relPath];
      return [...prev, relPath];
    });
  };

  const compareSelectedFiles = async () => {
    if (selectedPaths.length !== 2) return;
    const e1 = entries.find((e) => e.relPath === selectedPaths[0]);
    const e2 = entries.find((e) => e.relPath === selectedPaths[1]);
    if (!e1 || !e2) return;
    const f1 = e1.left ?? e1.right;
    const f2 = e2.right ?? e2.left;
    const [t1, t2] = await Promise.all([readVirtualText(f1), readVirtualText(f2)]);
    const prefix1 = e1.left ? leftName || "left" : rightName || "right";
    const prefix2 = e2.right ? rightName || "right" : leftName || "left";
    onOpenFileInDiff({
      leftName: `${prefix1}/${e1.relPath}`,
      rightName: `${prefix2}/${e2.relPath}`,
      leftText: t1,
      rightText: t2,
      isHtml: /\.html?$/i.test(e1.relPath) || /\.html?$/i.test(e2.relPath),
    });
  };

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
      triggerDownload(
        blob,
        `folder-diff-${(leftName || "left").replace(/[^a-zA-Z0-9._-]/g, "_")}-vs-${(
          rightName || "right"
        ).replace(/[^a-zA-Z0-9._-]/g, "_")}.zip`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--t-bg)]">
      {/* Folder / Archive Loader Strip */}
      <div className="grid shrink-0 items-center gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 sm:grid-cols-12">
        {(["left", "right"] as const).map((side) => {
          const isLeft = side === "left";
          const name = isLeft ? leftName : rightName;
          const count = isLeft ? leftFiles.length : rightFiles.length;
          return (
            <div
              key={side}
              className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 text-xs sm:col-span-5"
            >
              <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[var(--t-text)]">
                <strong className="mr-1.5 text-[var(--t-text-faint)]">
                  {isLeft ? "L" : "R"}
                </strong>
                {name ? `${name} (${count})` : `Select ${side} folder or .zip`}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--t-accent)] hover:border-[var(--t-accent)]">
                  Folder
                  <input
                    type="file"
                    multiple
                    webkitdirectory=""
                    className="hidden"
                    onChange={(e) => handleFolderPick(e.target.files, side)}
                  />
                </label>
                <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]">
                  .zip
                  <input
                    type="file"
                    accept=".zip,application/zip"
                    className="hidden"
                    onChange={(e) => void handleZipPick(e.target.files?.[0], side)}
                  />
                </label>
              </div>
            </div>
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

      {error && (
        <div className="border-b border-red-500/30 bg-red-500/10 px-4 py-1.5 font-mono text-xs text-red-500">
          {error}
        </div>
      )}

      {entries.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="text-sm font-semibold text-[var(--t-text)]">
            Folder &amp; ZIP Archive Comparison
          </div>
          <p className="mt-1 max-w-md text-xs text-[var(--t-text-muted)]">
            Compare local directories or <code>.zip</code> archives completely offline using{" "}
            <strong className="text-[var(--t-text)]">SHA-256</strong> byte verification, click any
            file to open it in Diff Studio, or export a shareable offline <code>.zip</code> report.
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
          {/* Filter, Compare Mode & Export Toolbar */}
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
              <div
                className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5"
                title="Switch between Beyond Compare side-by-side Split tree, unified Tree, and Flat list"
              >
                {(
                  [
                    { id: "split", label: "Split" },
                    { id: "tree", label: "Tree" },
                    { id: "flat", label: "Flat" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                      viewMode === m.id
                        ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                        : "text-[var(--t-text-muted)]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {viewMode !== "flat" && treeData.allDirPaths.length > 0 && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCollapsedDirs(new Set())}
                    className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 font-mono text-[10px] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                  >
                    Expand
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollapsedDirs(new Set(treeData.allDirPaths))}
                    className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 font-mono text-[10px] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                  >
                    Collapse
                  </button>
                </div>
              )}
              {selectedPaths.length > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded border border-[var(--t-accent)]/40 bg-[var(--t-accent-soft)] px-2 py-0.5 font-mono text-[10px]">
                  <span className="text-[var(--t-accent)]">
                    {selectedPaths.length}/2 selected
                  </span>
                  {selectedPaths.length === 2 && (
                    <button
                      type="button"
                      onClick={() => void compareSelectedFiles()}
                      className="rounded bg-[var(--t-accent)] px-1.5 py-0.5 font-semibold text-white hover:bg-[var(--t-accent-hover)]"
                    >
                      Compare Selected
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedPaths([])}
                    className="text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                    title="Clear selection"
                  >
                    ×
                  </button>
                </div>
              )}
              <select
                value={compareMode}
                onChange={(e) => setCompareMode(e.target.value as "fast" | "sha256")}
                title="Compare mode: Fast (file size) or Accurate (SHA-256 content hash)"
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-1 font-mono text-[10px]"
              >
                <option value="sha256">Accurate (SHA-256)</option>
                <option value="fast">Fast (Size only)</option>
              </select>
              {hashing && (
                <span className="font-mono text-[10px] text-[var(--t-accent)]">Hashing…</span>
              )}
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter path…"
                className="h-7 w-36 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 font-mono text-[11px]"
              />
              <label className="hidden items-center gap-1 font-mono text-[10px] text-[var(--t-text-muted)] xl:flex">
                <span>Exclude:</span>
                <input
                  type="text"
                  value={excludes}
                  onChange={(e) => setExcludes(e.target.value)}
                  title="Comma-separated folder names to exclude"
                  className="h-7 w-60 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 font-mono text-[10px] text-[var(--t-text)]"
                />
              </label>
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

          {/* Scope Breadcrumb when focused on a subfolder */}
          {scopeFolder && (
            <div className="flex shrink-0 items-center gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-accent-soft)] px-3 py-1 font-mono text-[11px] text-[var(--t-accent)]">
              <button
                type="button"
                onClick={() => setScopeFolder(null)}
                className="hover:underline"
              >
                All Folders
              </button>
              <span className="opacity-60">/</span>
              <span className="font-semibold">{scopeFolder}</span>
              <button
                type="button"
                onClick={() => setScopeFolder(null)}
                className="ml-auto rounded border border-[var(--t-accent)]/40 bg-[var(--t-surface)] px-2 py-0.5 text-[10px] hover:bg-[var(--t-accent)] hover:text-white"
              >
                Clear Scope
              </button>
            </div>
          )}

          {/* Beyond Compare Side-by-Side Split Folder Tree OR Unified Tree / Flat Table */}
          {viewMode === "split" ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--t-surface)]">
              {/* Split Header */}
              <div className="grid shrink-0 grid-cols-[1fr_48px_1fr] border-b border-[var(--t-border)] bg-[var(--t-surface-2)] font-mono text-[10px] uppercase text-[var(--t-text-muted)]">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="truncate font-semibold text-[var(--t-text)]">
                    L · {leftName || "Left Folder"}
                  </span>
                  <span>Size</span>
                </div>
                <div className="flex items-center justify-center border-x border-[var(--t-border)] py-2 font-bold">
                  ⇄
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="truncate font-semibold text-[var(--t-text)]">
                    R · {rightName || "Right Folder"}
                  </span>
                  <span>Size / Action</span>
                </div>
              </div>

              {/* Single synchronized scroll body — guaranteed 0px drift */}
              <div className="min-h-0 flex-1 overflow-auto font-mono text-xs">
                {visibleEntries.length === 0 ? (
                  <div className="px-4 py-8 text-center font-mono text-xs text-[var(--t-text-muted)]">
                    No files match{search ? ` "${search}"` : " this filter"}.{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setFilter("all");
                        setScopeFolder(null);
                      }}
                      className="font-semibold text-[var(--t-accent)] hover:underline"
                    >
                      Clear filter
                    </button>
                  </div>
                ) : (
                  treeRows.map((row) => {
                    const hasLeft = row.status !== "right-only";
                    const hasRight = row.status !== "left-only";
                    const centerSym =
                      row.status === "modified"
                        ? "≠"
                        : row.status === "left-only"
                          ? "→"
                          : row.status === "right-only"
                            ? "←"
                            : "=";
                    const centerCls =
                      row.status === "modified"
                        ? "bg-[var(--diff-mod-bg)] text-[var(--diff-mod-text)]"
                        : row.status === "left-only"
                          ? "bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]"
                          : row.status === "right-only"
                            ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                            : "text-[var(--t-text-faint)]";
                    const leftBg = !hasLeft
                      ? "diff-filler-cell"
                      : row.status === "modified"
                        ? "bg-[var(--diff-mod-bg)]/50"
                        : row.status === "left-only"
                          ? "bg-[var(--diff-del-bg)]/60"
                          : "";
                    const rightBg = !hasRight
                      ? "diff-filler-cell"
                      : row.status === "modified"
                        ? "bg-[var(--diff-mod-bg)]/50"
                        : row.status === "right-only"
                          ? "bg-[var(--diff-add-bg)]/60"
                          : "";

                    if (row.kind === "dir") {
                      return (
                        <div
                          key={`split-dir:${row.path}`}
                          onClick={() => toggleDir(row.path)}
                          className="grid cursor-pointer grid-cols-[1fr_48px_1fr] border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)]/50 font-semibold hover:bg-[var(--t-surface-2)]"
                        >
                          {/* LEFT FOLDER */}
                          <div className={`flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 ${leftBg}`}>
                            {hasLeft ? (
                              <div
                                style={{ paddingLeft: `${row.depth * 18}px` }}
                                className="flex min-w-0 items-center gap-1.5"
                              >
                                <span className="w-3 shrink-0 text-center text-[10px] text-[var(--t-text-muted)]">
                                  {row.collapsed ? "▸" : "▾"}
                                </span>
                                <span aria-hidden="true" className="text-[12px]">
                                  {row.collapsed ? "📁" : "📂"}
                                </span>
                                <span className="truncate text-[var(--t-text)]">{row.name}</span>
                                <span className="shrink-0 text-[10px] font-normal text-[var(--t-text-faint)]">
                                  ({row.fileCount})
                                </span>
                              </div>
                            ) : (
                              <span className="select-none text-transparent">—</span>
                            )}
                            <span className="shrink-0 text-[10px] font-normal text-[var(--t-text-muted)]">
                              {hasLeft ? formatBytes(row.leftSize) : ""}
                            </span>
                          </div>

                          {/* CENTER */}
                          <div
                            title={`Folder status: ${row.status}`}
                            className={`flex items-center justify-center border-x border-[var(--t-border)] text-xs font-bold ${centerCls}`}
                          >
                            {centerSym}
                          </div>

                          {/* RIGHT FOLDER */}
                          <div className={`flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 ${rightBg}`}>
                            {hasRight ? (
                              <div
                                style={{ paddingLeft: `${row.depth * 18}px` }}
                                className="flex min-w-0 items-center gap-1.5"
                              >
                                <span className="w-3 shrink-0 text-center text-[10px] text-[var(--t-text-muted)]">
                                  {row.collapsed ? "▸" : "▾"}
                                </span>
                                <span aria-hidden="true" className="text-[12px]">
                                  {row.collapsed ? "📁" : "📂"}
                                </span>
                                <span className="truncate text-[var(--t-text)]">{row.name}</span>
                                {row.diffCount > 0 && (
                                  <span className="shrink-0 rounded bg-[var(--diff-mod-bg)] px-1 text-[9px] font-semibold text-[var(--diff-mod-text)]">
                                    {row.diffCount} diff
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="select-none text-transparent">—</span>
                            )}
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[10px] font-normal text-[var(--t-text-muted)]">
                                {hasRight ? formatBytes(row.rightSize) : ""}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setScopeFolder(row.path);
                                }}
                                className="text-[10px] font-semibold text-[var(--t-accent)] hover:underline"
                              >
                                Scope
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const entry = row.entry!;
                    const checked = selectedPaths.includes(entry.relPath);
                    return (
                      <div
                        key={`split-file:${entry.relPath}`}
                        onDoubleClick={() => void openEntry(entry)}
                        className={`grid cursor-pointer grid-cols-[1fr_48px_1fr] border-b border-[var(--t-border-subtle)] hover:bg-[var(--t-surface-2)]/60 ${
                          checked ? "ring-1 ring-inset ring-[var(--t-accent)]" : ""
                        }`}
                      >
                        {/* LEFT FILE */}
                        <div className={`flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 ${leftBg}`}>
                          <div className="flex min-w-0 items-center gap-1.5">
                            {hasLeft ? (
                              <>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectFile(entry.relPath)}
                                  title="Select 2 files to compare directly"
                                  className="shrink-0 cursor-pointer accent-[var(--t-accent)]"
                                />
                                <div
                                  style={{ paddingLeft: `${row.depth * 18 + 6}px` }}
                                  className="flex min-w-0 items-center gap-1.5"
                                >
                                  <span aria-hidden="true" className="text-[11px] opacity-60">
                                    📄
                                  </span>
                                  <span className="truncate font-medium text-[var(--t-text)]">
                                    {row.name}
                                  </span>
                                  {entry.hashChecked && (
                                    <span className="hidden shrink-0 text-[9px] text-[var(--t-text-faint)] sm:inline">
                                      SHA-256
                                    </span>
                                  )}
                                </div>
                              </>
                            ) : (
                              <span className="select-none pl-4 text-[10px] italic text-[var(--t-text-faint)]">
                                (missing on left)
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 text-[10px] text-[var(--t-text-muted)]">
                            {hasLeft ? formatBytes(entry.left?.size ?? null) : ""}
                          </span>
                        </div>

                        {/* CENTER STATUS / DIFF */}
                        <button
                          type="button"
                          onClick={() => void openEntry(entry)}
                          title={
                            row.status === "left-only"
                              ? "Only on Left — open diff (→)"
                              : row.status === "right-only"
                                ? "Only on Right — open diff (←)"
                                : "Open file diff"
                          }
                          className={`flex items-center justify-center border-x border-[var(--t-border)] text-xs font-bold hover:brightness-95 ${centerCls}`}
                        >
                          {centerSym}
                        </button>

                        {/* RIGHT FILE */}
                        <div className={`flex min-w-0 items-center justify-between gap-2 px-3 py-1.5 ${rightBg}`}>
                          {hasRight ? (
                            <div className="flex min-w-0 items-center gap-1.5">
                              {!hasLeft && (
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectFile(entry.relPath)}
                                  title="Select 2 files to compare directly"
                                  className="shrink-0 cursor-pointer accent-[var(--t-accent)]"
                                />
                              )}
                              <div
                                style={{ paddingLeft: `${row.depth * 18 + (hasLeft ? 12 : 6)}px` }}
                                className="flex min-w-0 items-center gap-1.5"
                              >
                                <span aria-hidden="true" className="text-[11px] opacity-60">
                                  📄
                                </span>
                                <span className="truncate font-medium text-[var(--t-text)]">
                                  {row.name}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="select-none pl-4 text-[10px] italic text-[var(--t-text-faint)]">
                              (missing on right)
                            </span>
                          )}
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[10px] text-[var(--t-text-muted)]">
                              {hasRight ? formatBytes(entry.right?.size ?? null) : ""}
                            </span>
                            <button
                              type="button"
                              onClick={() => void openEntry(entry)}
                              className="text-[10px] font-semibold text-[var(--t-accent)] hover:underline"
                            >
                              Diff →
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
          <div className="min-h-0 flex-1 overflow-auto bg-[var(--t-surface)]">
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--t-surface-2)] text-[10px] uppercase text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-9 border-b border-[var(--t-border)] px-2 py-2 text-center" title="Select 2 files to compare">
                    ✓
                  </th>
                  <th className="w-28 border-b border-[var(--t-border)] px-3 py-2">Status</th>
                  <th className="border-b border-[var(--t-border)] px-3 py-2">
                    {viewMode === "tree" ? "Name / Folder Hierarchy" : "Relative Path"}
                  </th>
                  <th className="w-24 border-b border-[var(--t-border)] px-3 py-2 text-right">
                    Left Size
                  </th>
                  <th className="w-24 border-b border-[var(--t-border)] px-3 py-2 text-right">
                    Right Size
                  </th>
                  <th className="w-32 border-b border-[var(--t-border)] px-3 py-2 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--t-border-subtle)]">
                {visibleEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center font-mono text-xs text-[var(--t-text-muted)]"
                    >
                      No files match{search ? ` "${search}"` : " this filter"}.{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setFilter("all");
                          setScopeFolder(null);
                        }}
                        className="font-semibold text-[var(--t-accent)] hover:underline"
                      >
                        Clear filter
                      </button>
                    </td>
                  </tr>
                ) : viewMode === "tree" ? (
                  treeRows.map((row) => {
                    const badgeCls =
                      row.status === "modified"
                        ? "bg-[var(--diff-mod-bg)] text-[var(--diff-mod-text)]"
                        : row.status === "right-only"
                          ? "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                          : row.status === "left-only"
                            ? "bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]"
                            : "bg-[var(--t-surface-3)] text-[var(--t-text-muted)]";
                    const badgeLabel =
                      row.status === "modified"
                        ? "~ MOD"
                        : row.status === "right-only"
                          ? "+ R ONLY"
                          : row.status === "left-only"
                            ? "− L ONLY"
                            : "= SAME";

                    if (row.kind === "dir") {
                      return (
                        <tr
                          key={`dir:${row.path}`}
                          onClick={() => toggleDir(row.path)}
                          className="cursor-pointer bg-[var(--t-surface-2)]/60 font-semibold transition-colors hover:bg-[var(--t-surface-2)]"
                        >
                          <td className="px-2 py-1.5 text-center text-[10px] text-[var(--t-text-faint)]">
                            —
                          </td>
                          <td className="px-3 py-1.5">
                            <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${badgeCls}`}>
                              {badgeLabel}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 text-[var(--t-text)]">
                            <div
                              style={{ paddingLeft: `${row.depth * 18}px` }}
                              className="flex items-center gap-1.5"
                            >
                              <span className="w-3 text-center text-[10px] text-[var(--t-text-muted)]">
                                {row.collapsed ? "▸" : "▾"}
                              </span>
                              <span aria-hidden="true" className="text-[12px]">
                                {row.collapsed ? "📁" : "📂"}
                              </span>
                              <span>{row.name}</span>
                              <span className="ml-1 text-[10px] font-normal text-[var(--t-text-faint)]">
                                ({row.fileCount} file{row.fileCount === 1 ? "" : "s"}
                                {row.diffCount > 0 ? `, ${row.diffCount} diff` : ""})
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-1.5 text-right font-normal text-[var(--t-text-muted)]">
                            {formatBytes(row.leftSize)}
                          </td>
                          <td className="px-3 py-1.5 text-right font-normal text-[var(--t-text-muted)]">
                            {formatBytes(row.rightSize)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setScopeFolder(row.path);
                              }}
                              className="whitespace-nowrap text-[11px] font-semibold text-[var(--t-accent)] hover:underline"
                            >
                              Compare Folder
                            </button>
                          </td>
                        </tr>
                      );
                    }

                    const entry = row.entry!;
                    const checked = selectedPaths.includes(entry.relPath);
                    return (
                      <tr
                        key={`file:${entry.relPath}`}
                        onDoubleClick={() => void openEntry(entry)}
                        className={`cursor-pointer transition-colors hover:bg-[var(--t-surface-2)] ${
                          checked ? "bg-[var(--t-accent-soft)]/60" : ""
                        }`}
                      >
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectFile(entry.relPath)}
                            title="Select 2 files to compare directly"
                            className="cursor-pointer accent-[var(--t-accent)]"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${badgeCls}`}>
                            {badgeLabel}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-medium text-[var(--t-text)]">
                          <div
                            style={{ paddingLeft: `${row.depth * 18 + 16}px` }}
                            className="flex items-center gap-1.5"
                          >
                            <span aria-hidden="true" className="text-[11px] opacity-60">
                              📄
                            </span>
                            <span>{row.name}</span>
                            {entry.hashChecked && (
                              <span className="ml-1 text-[9px] text-[var(--t-text-faint)]">
                                SHA-256
                              </span>
                            )}
                          </div>
                        </td>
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
                    );
                  })
                ) : (
                  visibleEntries.map((entry) => {
                    const checked = selectedPaths.includes(entry.relPath);
                    return (
                      <tr
                        key={entry.relPath}
                        onDoubleClick={() => void openEntry(entry)}
                        className={`cursor-pointer transition-colors hover:bg-[var(--t-surface-2)] ${
                          checked ? "bg-[var(--t-accent-soft)]/60" : ""
                        }`}
                      >
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectFile(entry.relPath)}
                            title="Select 2 files to compare directly"
                            className="cursor-pointer accent-[var(--t-accent)]"
                          />
                        </td>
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
                            {entry.status === "modified"
                              ? "~ MOD"
                              : entry.status === "right-only"
                                ? "+ R ONLY"
                                : entry.status === "left-only"
                                  ? "− L ONLY"
                                  : "= SAME"}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-medium text-[var(--t-text)]">
                          {entry.relPath}
                          {entry.hashChecked && (
                            <span className="ml-2 text-[9px] text-[var(--t-text-faint)]">
                              SHA-256
                            </span>
                          )}
                        </td>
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
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          )}
        </>
      )}
    </div>
  );
}
