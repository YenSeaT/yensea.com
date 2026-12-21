"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExcelDiffView, type ExternalFilesDrop } from "@/components/tools/ExcelDiffView";
import { FolderCompareView, type ExternalFolderDrop } from "@/components/tools/FolderCompareView";
import { ThreeWayMergeView } from "@/components/tools/ThreeWayMergeView";
import { HexDiffView } from "@/components/tools/HexDiffView";
import { DocsExtractDiffView, ImageDiffView } from "@/components/tools/UniversalMediaDocsDiff";
import { classifyDroppedMode, readDroppedPayload } from "@/lib/smartDrop";
import { clearDraft, loadDraft, saveDraft, type DraftPayload } from "@/lib/draftStore";
import { buildTextDiffHtmlReport, triggerDownload } from "@/lib/diffReport";
import { ToolGuideModal } from "@/components/tools/ToolGuideModal";
import {
  applyHunkCopy,
  applySingleLineCopy,
  buildFoldableEntries,
  buildHighlightedHtmlPair,
  computeAlignedDiff,
  exportUnifiedPatch,
  extractVisibleHtmlText,
  prettyFormatHtml,
  type AlignedDiffRow,
  type DiffOptions,
  type DisplayEntry,
  type RowKind,
  type WordSegment,
} from "@/lib/diffEngine";

type ToolMode = "text" | "3way" | "html" | "excel" | "folders" | "images" | "docs" | "hex";
type DiffLayout = "split" | "vertical" | "inline";
type FilterMode = "all" | "context" | "diffs" | "same";
type HtmlMode = "visible" | "formatted" | "raw" | "preview";

const SAMPLE_CONFIG_LEFT = `// Flight Warning System Config v2.4
{
  "system": "FWS-Core",
  "partition": "ARINC-653-A",
  "heartbeatMs": 50,
  "dalLevel": "DAL-A",
  "logging": "verbose",
  "timeout": {
    "masterWarning": 1200,
    "masterCaution": 2400
  },
  "deprecatedFlag": false
}`;

const SAMPLE_CONFIG_RIGHT = `// Flight Warning System Config v2.5
{
  "system": "FWS-Core",
  "partition": "ARINC-653-B",
  "heartbeatMs": 25,
  "dalLevel": "DAL-A",
  "logging": "structured",
  "timeout": {
    "masterWarning": 800,
    "masterCaution": 2400,
    "redundancyCheck": true
  }
}`;

const SAMPLE_HTML_LEFT = `<!doctype html><html><head><title>Avionics Report v1</title><style>body{color:#111}</style></head><body><h1>Flight Test Summary</h1><p>Status: <strong>Pending Review</strong></p><ul><li>SOI-3 Audit: Pass</li><li>Timing Margin: 14.2%</li></ul><script>console.log('v1')</script></body></html>`;

const SAMPLE_HTML_RIGHT = `<!doctype html><html><head><title>Avionics Report v2</title><style>body{color:#000}</style></head><body><h1>Flight Test Summary</h1><p>Status: <strong>Approved for Release</strong></p><ul><li>SOI-3 Audit: Pass</li><li>Timing Margin: 18.7%</li><li>SOI-4 Signoff: Complete</li></ul><script>console.log('v2')</script></body></html>`;

const SAMPLE_LOG_LEFT = `[08:12:01.104] INFO\tINIT\tBoot sequence started (build 4820)  
[08:12:01.410] INFO\tA653\tPartition P1 scheduled (window 10ms)
[08:12:01.425] INFO\tA653\tPartition P2 scheduled (window 15ms)
[08:12:02.008] WARN\tBUS429\tParity retry on label 203 (count=1)
[08:12:02.110] INFO\tBITE\tSelf-test passed (0 faults)
[08:12:02.500] INFO\tSYS\tSystem ready — NORMAL`;

const SAMPLE_LOG_RIGHT = `[08:12:01.104] INFO\tINIT\tBoot sequence started (build 4825)
[08:12:01.410] INFO\tA653\tPartition P1 scheduled (window 10ms)
[08:12:01.425] INFO\tA653\tPartition P2 scheduled (window 15ms)
[08:12:02.008] INFO\tBUS429\tLabel 203 frame OK (retries=0)
[08:12:02.110] INFO\tBITE\tSelf-test passed (0 faults)
[08:12:02.312] INFO\tWATCH\tRedundancy heartbeat synced
[08:12:02.500] INFO\tSYS\tSystem ready — NORMAL`;


interface InlineRenderRow {
  key: string;
  kind: "equal" | "del" | "add" | "fold";
  leftNum: number | null;
  rightNum: number | null;
  text: string;
  segments: WordSegment[] | null;
  sourceRow?: AlignedDiffRow;
  hunkId?: number | null;
  isHunkStart?: boolean;
  foldId?: string;
  hiddenCount?: number;
}

interface HistorySnapshot {
  leftText: string;
  rightText: string;
}

interface FolderFileTab {
  id: string;
  label: string;
  leftName: string;
  rightName: string;
  leftText: string;
  rightText: string;
  isHtml: boolean;
}


function downloadFile(content: string, filename: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


function formatInvisibles(text: string): string {
  return text.replace(/ /g, "·").replace(/\t/g, "→   ");
}

function rowBgClass(kind: RowKind | "fold"): string {
  switch (kind) {
    case "add":
      return "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]";
    case "del":
      return "bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]";
    case "mod":
      return "bg-[var(--diff-mod-bg)] text-[var(--diff-mod-text)]";
    case "filler":
      return "diff-filler-cell text-transparent select-none";
    default:
      return "text-[var(--t-text)]";
  }
}

function highlightText(
  text: string,
  findQuery: string,
  showInvisibles: boolean
): React.ReactNode {
  const display = showInvisibles ? formatInvisibles(text) : text;
  if (!findQuery) return display || "\u00A0";
  const needle = showInvisibles ? formatInvisibles(findQuery) : findQuery;
  const lowerDisplay = display.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  if (!lowerNeedle) return display || "\u00A0";

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let matchIdx = lowerDisplay.indexOf(lowerNeedle, cursor);
  let k = 0;
  while (matchIdx !== -1) {
    if (matchIdx > cursor) nodes.push(display.slice(cursor, matchIdx));
    nodes.push(
      <mark key={`f-${k++}`} className="rounded-[2px] bg-yellow-400/60 px-0 text-slate-950">
        {display.slice(matchIdx, matchIdx + needle.length)}
      </mark>
    );
    cursor = matchIdx + needle.length;
    matchIdx = lowerDisplay.indexOf(lowerNeedle, cursor);
  }
  if (cursor < display.length) nodes.push(display.slice(cursor));
  return nodes.length ? nodes : display || "\u00A0";
}

function renderSegments(
  segments: WordSegment[] | null,
  text: string | null,
  side: "left" | "right",
  showInvisibles: boolean,
  findQuery: string
) {
  if (text === null) return "\u00A0";
  if (!segments) return highlightText(text, findQuery, showInvisibles);
  const hlBg = side === "left" ? "bg-[var(--diff-del-word)]" : "bg-[var(--diff-add-word)]";
  return segments.map((seg, i) =>
    seg.changed ? (
      <mark key={i} className={`${hlBg} rounded-[2px] px-[1px] text-inherit`}>
        {highlightText(seg.text, findQuery, showInvisibles)}
      </mark>
    ) : (
      <span key={i}>{highlightText(seg.text, findQuery, showInvisibles)}</span>
    )
  );
}

export function DiffStudio() {
  const [mode, setMode] = useState<ToolMode>("folders");
  const [globalDragActive, setGlobalDragActive] = useState(false);
  const globalDragDepthRef = useRef(0);
  const dropRevRef = useRef(1);
  const [dropToast, setDropToast] = useState<string | null>(null);
  const [folderDrop, setFolderDrop] = useState<ExternalFolderDrop | null>(null);
  const [excelDrop, setExcelDrop] = useState<ExternalFilesDrop | null>(null);
  const [threeWayDrop, setThreeWayDrop] = useState<ExternalFilesDrop | null>(null);
  const [hexDrop, setHexDrop] = useState<ExternalFilesDrop | null>(null);
  const [imageDrop, setImageDrop] = useState<ExternalFilesDrop | null>(null);
  const [docsDrop, setDocsDrop] = useState<ExternalFilesDrop | null>(null);
  const [layout, setLayout] = useState<DiffLayout>("split");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [htmlMode, setHtmlMode] = useState<HtmlMode>("formatted");
  const [editMode, setEditMode] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [wordWrap, setWordWrap] = useState(false);
  const [syncScrollEnabled, setSyncScrollEnabled] = useState(true);
  const [pendingDraft, setPendingDraft] = useState<DraftPayload | null>(null);
  const [showInvisibles, setShowInvisibles] = useState(false);
  const [expandedFolds, setExpandedFolds] = useState<Set<string>>(() => new Set());

  // Find bar (Ctrl+F)
  const [showFind, setShowFind] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const findInputRef = useRef<HTMLInputElement>(null);

  // Resizable split ratio (%)
  const [splitRatio, setSplitRatio] = useState(50);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const draggingSplitRef = useRef(false);

  // Text / HTML inputs + Undo stack for merges
  const [leftText, setLeftText] = useState(SAMPLE_CONFIG_LEFT);
  const [rightText, setRightText] = useState(SAMPLE_CONFIG_RIGHT);
  const [leftName, setLeftName] = useState("config-v2.4.json");
  const [rightName, setRightName] = useState("config-v2.5.json");
  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [folderTabs, setFolderTabs] = useState<FolderFileTab[]>([]);
  const [activeFolderTabId, setActiveFolderTabId] = useState<string | null>(null);
  const [dragSide, setDragSide] = useState<"left" | "right" | null>(null);

  // Active row for WinMerge/Beyond Compare bottom Line Compare inspector
  const [selectedRowIdx, setSelectedRowIdx] = useState<number | null>(null);
  const [cursorInfo, setCursorInfo] = useState<{ side: "L" | "R"; ln: number; col: number } | null>(
    null
  );
  const [copiedSide, setCopiedSide] = useState<"L" | "R" | null>(null);

  const copyPath = (side: "L" | "R", path: string) => {
    void navigator.clipboard?.writeText(path);
    setCopiedSide(side);
    window.setTimeout(() => setCopiedSide((cur) => (cur === side ? null : cur)), 1500);
  };

  const updateCursor = (e: React.SyntheticEvent<HTMLTextAreaElement>, side: "L" | "R") => {
    const el = e.currentTarget;
    const before = el.value.slice(0, el.selectionStart);
    const lines = before.split("\n");
    setCursorInfo({ side, ln: lines.length, col: lines[lines.length - 1].length + 1 });
  };

  // Comparison options
  const [opts, setOpts] = useState<DiffOptions>({
    ignoreWhitespace: false,
    ignoreCase: false,
    ignoreBlankLines: false,
    trimTrailing: false,
    autoFormatJson: false,
  });

  // Navigation & viewport scroll state (for minimap viewport thumb)
  const [activeHunkIdx, setActiveHunkIdx] = useState(0);
  const [scrollMetrics, setScrollMetrics] = useState({ top: 0, height: 500, total: 500 });
  const leftPaneRef = useRef<HTMLDivElement>(null);
  const rightPaneRef = useRef<HTMLDivElement>(null);
  const inlinePaneRef = useRef<HTMLDivElement>(null);
  const syncLockRef = useRef<"left" | "right" | null>(null);


  // Push undo snapshot before mutating via hunk merge / swap
  const pushHistory = useCallback(() => {
    setHistory((prev) => [...prev.slice(-24), { leftText, rightText }]);
  }, [leftText, rightText]);

  const undoMerge = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setLeftText(last.leftText);
      setRightText(last.rightText);
      return prev.slice(0, -1);
    });
  }, []);

  // Load sample preset (resets undo history since this is a fresh comparison)
  const loadSample = (kind: "json" | "html" | "log" | "blank") => {
    setHistory([]);
    setExpandedFolds(new Set());
    setActiveHunkIdx(0);
    setSelectedRowIdx(null);
    if (kind === "json") {
      setMode("text");
      setLeftName("config-v2.4.json");
      setRightName("config-v2.5.json");
      setLeftText(SAMPLE_CONFIG_LEFT);
      setRightText(SAMPLE_CONFIG_RIGHT);
    } else if (kind === "html") {
      setMode("html");
      setHtmlMode("formatted");
      setLeftName("report-v1.html");
      setRightName("report-v2.html");
      setLeftText(SAMPLE_HTML_LEFT);
      setRightText(SAMPLE_HTML_RIGHT);
    } else if (kind === "log") {
      setMode("text");
      setLeftName("boot-4820.log");
      setRightName("boot-4825.log");
      setLeftText(SAMPLE_LOG_LEFT);
      setRightText(SAMPLE_LOG_RIGHT);
    } else {
      setMode("text");
      setLeftName("left.txt");
      setRightName("right.txt");
      setLeftText("");
      setRightText("");
      setEditMode(true);
    }
  };

  // Effective texts for HTML mode
  const effectiveLeft = useMemo(() => {
    if (mode !== "html") return leftText;
    if (htmlMode === "visible") return extractVisibleHtmlText(leftText);
    if (htmlMode === "formatted") return prettyFormatHtml(leftText);
    return leftText;
  }, [mode, htmlMode, leftText]);

  const effectiveRight = useMemo(() => {
    if (mode !== "html") return rightText;
    if (htmlMode === "visible") return extractVisibleHtmlText(rightText);
    if (htmlMode === "formatted") return prettyFormatHtml(rightText);
    return rightText;
  }, [mode, htmlMode, rightText]);

  const diffResult = useMemo(() => {
    return computeAlignedDiff(effectiveLeft, effectiveRight, opts);
  }, [effectiveLeft, effectiveRight, opts]);

  const highlightedHtml = useMemo(() => {
    if (mode !== "html" || htmlMode !== "preview") return null;
    return buildHighlightedHtmlPair(leftText, rightText);
  }, [mode, htmlMode, leftText, rightText]);

  // Display entries supporting GitHub-style foldable unchanged regions
  const displayEntries = useMemo<DisplayEntry[]>(() => {
    if (filterMode === "context") {
      return buildFoldableEntries(diffResult.rows, 3, expandedFolds);
    }
    if (filterMode === "diffs") {
      return diffResult.rows.filter((r) => r.hunkId !== null).map((row) => ({ kind: "row", row }));
    }
    if (filterMode === "same") {
      return diffResult.rows.filter((r) => r.hunkId === null).map((row) => ({ kind: "row", row }));
    }
    return diffResult.rows.map((row) => ({ kind: "row", row }));
  }, [diffResult.rows, filterMode, expandedFolds]);

  // GitHub PR-style inline rows: modified lines expand to `-` above `+`!
  const inlineRows = useMemo<InlineRenderRow[]>(() => {
    const out: InlineRenderRow[] = [];
    for (const entry of displayEntries) {
      if (entry.kind === "fold") {
        out.push({
          key: entry.foldId,
          kind: "fold",
          leftNum: null,
          rightNum: null,
          text: `${entry.hiddenRows.length} unchanged lines hidden — click to expand`,
          segments: null,
          foldId: entry.foldId,
          hiddenCount: entry.hiddenRows.length,
        });
        continue;
      }
      const r = entry.row;
      if (r.leftKind === "mod" && r.rightKind === "mod") {
        out.push({
          key: `in-del-${r.index}`,
          kind: "del",
          leftNum: r.leftNum,
          rightNum: null,
          text: r.leftText ?? "",
          segments: r.leftSegments,
          sourceRow: r,
          hunkId: r.hunkId,
          isHunkStart: r.isHunkStart,
        });
        out.push({
          key: `in-add-${r.index}`,
          kind: "add",
          leftNum: null,
          rightNum: r.rightNum,
          text: r.rightText ?? "",
          segments: r.rightSegments,
          sourceRow: r,
          hunkId: r.hunkId,
        });
      } else if (r.leftKind === "del") {
        out.push({
          key: `in-d-${r.index}`,
          kind: "del",
          leftNum: r.leftNum,
          rightNum: null,
          text: r.leftText ?? "",
          segments: null,
          sourceRow: r,
          hunkId: r.hunkId,
          isHunkStart: r.isHunkStart,
        });
      } else if (r.rightKind === "add") {
        out.push({
          key: `in-a-${r.index}`,
          kind: "add",
          leftNum: null,
          rightNum: r.rightNum,
          text: r.rightText ?? "",
          segments: null,
          sourceRow: r,
          hunkId: r.hunkId,
          isHunkStart: r.isHunkStart,
        });
      } else {
        out.push({
          key: `in-e-${r.index}`,
          kind: "equal",
          leftNum: r.leftNum,
          rightNum: r.rightNum,
          text: r.leftText ?? "",
          segments: null,
          sourceRow: r,
        });
      }
    }
    return out;
  }, [displayEntries]);

  // Search matches count
  const matchRowIndices = useMemo(() => {
    if (!findQuery.trim()) return [];
    const q = findQuery.toLowerCase();
    const hits: number[] = [];
    displayEntries.forEach((entry, i) => {
      if (entry.kind !== "row") return;
      const lt = (entry.row.leftText ?? "").toLowerCase();
      const rt = (entry.row.rightText ?? "").toLowerCase();
      if (lt.includes(q) || rt.includes(q)) hits.push(i);
    });
    return hits;
  }, [displayEntries, findQuery]);

  // Active row for bottom Line Compare Inspector
  const activeInspectRow = useMemo(() => {
    if (selectedRowIdx !== null && diffResult.rows[selectedRowIdx]) {
      return diffResult.rows[selectedRowIdx];
    }
    const h = diffResult.hunks[activeHunkIdx];
    if (h) return diffResult.rows[h.firstRowIndex] ?? null;
    return null;
  }, [selectedRowIdx, diffResult.rows, diffResult.hunks, activeHunkIdx]);

  // Sync scrolling between Left/Right (or Top/Bottom) panes + update minimap viewport thumb
  const updateScrollMetrics = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    setScrollMetrics({
      top: el.scrollTop,
      height: el.clientHeight || 1,
      total: Math.max(el.scrollHeight, 1),
    });
  }, []);

  // Check for unsaved IndexedDB draft on initial mount (REQ-SAVE-04)
  useEffect(() => {
    void loadDraft().then((draft) => {
      if (
        draft &&
        (draft.leftText !== SAMPLE_CONFIG_LEFT || draft.rightText !== SAMPLE_CONFIG_RIGHT)
      ) {
        setPendingDraft(draft);
      }
    });
  }, []);

  // Debounced auto-save draft to IndexedDB when editing text (REQ-SAVE-03)
  useEffect(() => {
    if (!editMode) return;
    const t = window.setTimeout(() => {
      void saveDraft({ leftName, rightName, leftText, rightText });
    }, 2000);
    return () => window.clearTimeout(t);
  }, [editMode, leftName, rightName, leftText, rightText]);

  const handleSyncScroll = useCallback(
    (side: "left" | "right") => {
      if (syncLockRef.current && syncLockRef.current !== side) return;
      const src = side === "left" ? leftPaneRef.current : rightPaneRef.current;
      const dst = side === "left" ? rightPaneRef.current : leftPaneRef.current;
      if (!src) return;
      updateScrollMetrics(src);
      if (dst && syncScrollEnabled) {
        syncLockRef.current = side;
        dst.scrollTop = src.scrollTop;
        dst.scrollLeft = src.scrollLeft;
        requestAnimationFrame(() => {
          syncLockRef.current = null;
        });
      }
    },
    [updateScrollMetrics, syncScrollEnabled]
  );

  // Scroll to a row via data attribute (works seamlessly with wrap & fold rows!)
  const scrollToHunk = useCallback(
    (hunkIdx: number) => {
      const target = diffResult.hunks[hunkIdx];
      if (!target) return;
      setActiveHunkIdx(hunkIdx);
      setSelectedRowIdx(target.firstRowIndex);
      const selector = `[data-hunk-id="${target.id}"]`;
      const container =
        layout === "inline" ? inlinePaneRef.current : leftPaneRef.current;
      const el = container?.querySelector<HTMLElement>(selector);
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    },
    [diffResult.hunks, layout]
  );

  const jumpHunk = useCallback(
    (delta: 1 | -1) => {
      if (diffResult.hunks.length === 0) return;
      const next = (activeHunkIdx + delta + diffResult.hunks.length) % diffResult.hunks.length;
      scrollToHunk(next);
    },
    [activeHunkIdx, diffResult.hunks.length, scrollToHunk]
  );

  // Resizable splitter drag handlers
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingSplitRef.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const raw =
        layout === "vertical"
          ? ((e.clientY - rect.top) / rect.height) * 100
          : ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.max(20, Math.min(80, raw)));
    };
    const onUp = () => {
      draggingSplitRef.current = false;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [layout]);

  // Keyboard shortcuts: F7 / Shift+F7, Ctrl+F, Ctrl+Z (undo merge), Esc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (mode === "excel") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" && !editMode) {
        e.preventDefault();
        setShowFind(true);
        requestAnimationFrame(() => findInputRef.current?.focus());
      } else if (e.key === "F7" && !editMode) {
        e.preventDefault();
        jumpHunk(e.shiftKey ? -1 : 1);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !editMode && history.length > 0) {
        e.preventDefault();
        undoMerge();
      } else if (e.key === "Escape" && showFind) {
        setShowFind(false);
        setFindQuery("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, editMode, jumpHunk, history.length, undoMerge, showFind]);

  // Hunk merge actions
  const copyHunkToRight = (hunkId: number) => {
    const h = diffResult.hunks[hunkId];
    if (!h) return;
    pushHistory();
    const updated = applyHunkCopy(
      diffResult.normalizedLeft,
      diffResult.normalizedRight,
      h.leftStart,
      h.leftCount,
      h.rightStart,
      h.rightCount
    );
    setRightText(updated);
  };

  const copyHunkToLeft = (hunkId: number) => {
    const h = diffResult.hunks[hunkId];
    if (!h) return;
    pushHistory();
    const updated = applyHunkCopy(
      diffResult.normalizedRight,
      diffResult.normalizedLeft,
      h.rightStart,
      h.rightCount,
      h.leftStart,
      h.leftCount
    );
    setLeftText(updated);
  };

  const copyLineAcross = (row: AlignedDiffRow, dir: "toRight" | "toLeft") => {
    pushHistory();
    if (dir === "toRight") {
      const updated = applySingleLineCopy(
        diffResult.normalizedLeft,
        diffResult.normalizedRight,
        row.leftNum,
        row.rightNum,
        row.leftNum
      );
      setRightText(updated);
    } else {
      const updated = applySingleLineCopy(
        diffResult.normalizedRight,
        diffResult.normalizedLeft,
        row.rightNum,
        row.leftNum,
        row.rightNum
      );
      setLeftText(updated);
    }
  };

  const loadTextFile = async (file: File | undefined, side: "left" | "right") => {
    if (!file) return;
    const content = await file.text();
    pushHistory();
    if (side === "left") {
      setLeftText(content);
      setLeftName(file.name);
    } else {
      setRightText(content);
      setRightName(file.name);
    }
    if (/\.html?$/i.test(file.name)) {
      setMode("html");
      // Auto-select Raw Source for large HTML files (> 300 KB) so browser stays instant
      if (file.size > 300_000) {
        setHtmlMode("raw");
      }
    }
    setExpandedFolds(new Set());
    setActiveHunkIdx(0);
    setSelectedRowIdx(null);
  };


  const handleDrop = (e: React.DragEvent, side: "left" | "right") => {
    e.preventDefault();
    setDragSide(null);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setMode("excel");
    } else {
      void loadTextFile(file, side);
    }
  };

  const swapSides = () => {
    pushHistory();
    setLeftText(rightText);
    setRightText(leftText);
    setLeftName(rightName);
    setRightName(leftName);
  };

  // Minimap markers + WinMerge viewport thumb
  const minimapMarkers = useMemo(() => {
    const total = displayEntries.length;
    if (total === 0) return [];
    const step = Math.max(1, Math.floor(total / 200));
    const marks: { pct: number; color: string }[] = [];
    for (let i = 0; i < total; i += step) {
      let hasDel = false;
      let hasAdd = false;
      let hasMod = false;
      for (let j = i; j < Math.min(total, i + step); j++) {
        const e = displayEntries[j];
        if (e.kind !== "row") continue;
        if (e.row.leftKind === "mod" || e.row.rightKind === "mod") hasMod = true;
        else if (e.row.leftKind === "del") hasDel = true;
        else if (e.row.rightKind === "add") hasAdd = true;
      }
      if (hasMod || hasDel || hasAdd) {
        marks.push({
          pct: (i / total) * 100,
          color: hasMod ? "#f59e0b" : hasAdd ? "#22c55e" : "#ef4444",
        });
      }
    }
    return marks;
  }, [displayEntries]);

  const thumbTopPct = Math.min(100, (scrollMetrics.top / scrollMetrics.total) * 100);
  const thumbHeightPct = Math.max(6, Math.min(100, (scrollMetrics.height / scrollMetrics.total) * 100));

  const canMergeHunks = mode === "text" || (mode === "html" && htmlMode === "raw");

  const { leftLineDiffMap, rightLineDiffMap } = useMemo(() => {
    const lMap = new Map<number, { kind: RowKind; segments: WordSegment[] | null }>();
    const rMap = new Map<number, { kind: RowKind; segments: WordSegment[] | null }>();
    for (const row of diffResult.rows) {
      if (row.leftNum !== null) {
        lMap.set(row.leftNum, { kind: row.leftKind, segments: row.leftSegments });
      }
      if (row.rightNum !== null) {
        rMap.set(row.rightNum, { kind: row.rightKind, segments: row.rightSegments });
      }
    }
    return { leftLineDiffMap: lMap, rightLineDiffMap: rMap };
  }, [diffResult.rows]);

  const renderSplitPane = (side: "left" | "right") => {
    const isLeft = side === "left";
    const refObj = isLeft ? leftPaneRef : rightPaneRef;
    const fileName = isLeft ? leftName : rightName;
    const wrapCls = wordWrap ? "whitespace-pre-wrap break-words" : "whitespace-pre";
    const rawText = isLeft ? leftText : rightText;
    const rawLines = rawText.split("\n");
    const lineDiffMap = isLeft ? leftLineDiffMap : rightLineDiffMap;
    const isRawEmpty = rawText.length === 0;

    const paneStyle =
      layout === "vertical"
        ? { flexBasis: isLeft ? `${splitRatio}%` : `${100 - splitRatio}%`, flexGrow: 0, flexShrink: 0 }
        : { flexBasis: isLeft ? `${splitRatio}%` : `${100 - splitRatio}%`, flexGrow: 0, flexShrink: 0 };

    return (
      <div
        style={paneStyle}
        onDragOver={(e) => {
          e.preventDefault();
          setDragSide(side);
        }}
        onDragLeave={() => setDragSide(null)}
        onDrop={(e) => handleDrop(e, side)}
        className={`relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-[var(--t-surface)] ${
          dragSide === side ? "ring-2 ring-inset ring-[var(--t-accent)]" : ""
        }`}
      >
        {/* Pane Header */}
        <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 text-[11px]">
          <div className="flex min-w-0 items-center gap-2">
            <span className="rounded bg-[var(--t-surface-3)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
              {isLeft ? "L" : "R"}
            </span>
            <span className="truncate font-mono font-medium text-[var(--t-text)]">{fileName}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]">
              Open
              <input
                type="file"
                className="hidden"
                onChange={(e) => void loadTextFile(e.target.files?.[0], side)}
              />
            </label>
            <button
              type="button"
              onClick={() => downloadFile(isLeft ? leftText : rightText, fileName)}
              title="Download this pane"
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
            >
              Save
            </button>
          </div>
        </div>

        {/* Pane Body */}
        {editMode ? (
          <div
            ref={refObj}
            onScroll={() => handleSyncScroll(side)}
            className="min-h-0 flex-1 overflow-auto bg-[var(--t-surface)] font-mono text-xs"
          >
            <div className="relative grid min-h-full">
              {/* Diff-highlighted backdrop layer (drives height, colors & line numbers) */}
              <div
                aria-hidden="true"
                style={{ tabSize: 4 }}
                className="pointer-events-none col-start-1 row-start-1 select-none py-2"
              >
                {isRawEmpty ? (
                  <div className="flex min-h-[22px] leading-[22px]">
                    <span className="w-11 shrink-0 border-r border-[var(--t-border-subtle)] pr-2 text-right text-[10px] text-[var(--t-text-faint)]">
                      1
                    </span>
                    <span className="min-w-0 flex-1 px-2 text-[var(--t-text-faint)]">
                      Paste or drop {side} file here...
                    </span>
                  </div>
                ) : (
                  rawLines.map((line, i) => {
                    const lineNum = i + 1;
                    const info = lineDiffMap.get(lineNum);
                    const kind: RowKind = info?.kind ?? "equal";
                    return (
                      <div
                        key={`${side}-ed-${lineNum}`}
                        className={`flex min-h-[22px] items-stretch leading-[22px] ${rowBgClass(kind)}`}
                      >
                        <span className="w-11 shrink-0 border-r border-[var(--t-border-subtle)] pr-2 text-right text-[10px] text-[var(--t-text-faint)]">
                          {lineNum}
                        </span>
                        <span className={`min-w-0 flex-1 px-2 ${wrapCls}`}>
                          {line.length === 0
                            ? "\u200B"
                            : renderSegments(
                                info?.segments ?? null,
                                line,
                                side,
                                false,
                                findQuery
                              )}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Transparent native textarea directly on top (exact same grid cell, font, padding & wrap) */}
              <textarea
                value={rawText}
                onChange={(e) => {
                  if (isLeft) setLeftText(e.target.value);
                  else setRightText(e.target.value);
                  updateCursor(e, isLeft ? "L" : "R");
                }}
                onClick={(e) => updateCursor(e, isLeft ? "L" : "R")}
                onKeyUp={(e) => updateCursor(e, isLeft ? "L" : "R")}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                    e.preventDefault();
                    downloadFile(isLeft ? leftText : rightText, fileName);
                  } else if (e.key === "Tab") {
                    e.preventDefault();
                    const el = e.currentTarget;
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const val = el.value;
                    const next = val.slice(0, start) + "\t" + val.slice(end);
                    if (isLeft) setLeftText(next);
                    else setRightText(next);
                    requestAnimationFrame(() => {
                      el.selectionStart = el.selectionEnd = start + 1;
                    });
                  }
                }}
                spellCheck={false}
                style={{ tabSize: 4 }}
                className={`col-start-1 row-start-1 min-h-full w-full resize-none overflow-hidden bg-transparent py-2 pl-[52px] pr-2 font-mono text-xs leading-[22px] text-transparent caret-[var(--t-text)] selection:bg-[var(--t-accent)]/30 focus:outline-none ${wrapCls}`}
              />
            </div>
          </div>
        ) : (
          <div
            ref={refObj}
            onScroll={() => handleSyncScroll(side)}
            className="min-h-0 flex-1 overflow-auto font-mono text-xs"
          >
            {displayEntries.map((entry, eIdx) => {
              if (entry.kind === "fold") {
                return (
                  <button
                    key={`${side}-${entry.foldId}`}
                    type="button"
                    onClick={() =>
                      setExpandedFolds((prev) => {
                        const next = new Set(prev);
                        next.add(entry.foldId);
                        return next;
                      })
                    }
                    className="flex w-full items-center gap-2 border-y border-[var(--t-border-subtle)] bg-[var(--t-accent-soft)] px-3 py-1 text-left font-mono text-[11px] text-[var(--t-accent)] hover:brightness-95"
                  >
                    <span>⋯</span>
                    <span>
                      {entry.hiddenRows.length} unchanged lines hidden — click to expand
                    </span>
                  </button>
                );
              }

              const row = entry.row;
              const kind = isLeft ? row.leftKind : row.rightKind;
              const num = isLeft ? row.leftNum : row.rightNum;
              const text = isLeft ? row.leftText : row.rightText;
              const segments = isLeft ? row.leftSegments : row.rightSegments;
              const isSelected = selectedRowIdx === row.index;
              const isHunkActive =
                row.hunkId !== null && diffResult.hunks[activeHunkIdx]?.id === row.hunkId;

              return (
                <div
                  key={`${side}-${eIdx}`}
                  data-hunk-id={row.isHunkStart && row.hunkId !== null ? row.hunkId : undefined}
                  onClick={() => setSelectedRowIdx(row.index)}
                  className={`flex min-h-[22px] cursor-pointer items-stretch leading-[22px] ${rowBgClass(kind)} ${
                    isSelected
                      ? "ring-1 ring-inset ring-[var(--t-accent)]"
                      : isHunkActive
                        ? "shadow-[inset_3px_0_0_var(--t-accent)]"
                        : ""
                  }`}
                >
                  <span className="w-11 shrink-0 select-none border-r border-[var(--t-border-subtle)] pr-2 text-right text-[10px] text-[var(--t-text-faint)]">
                    {num ?? ""}
                  </span>
                  <span className="flex w-10 shrink-0 items-center justify-center gap-0.5">
                    {canMergeHunks && row.hunkId !== null && (
                      <>
                        {row.isHunkStart && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isLeft) copyHunkToRight(row.hunkId!);
                              else copyHunkToLeft(row.hunkId!);
                            }}
                            title={
                              isLeft
                                ? "Copy entire block to Right (⇒)"
                                : "(⇐) Copy entire block to Left"
                            }
                            className="rounded px-0.5 text-[11px] font-bold text-[var(--t-accent)] hover:bg-[var(--t-accent-soft)]"
                          >
                            {isLeft ? "⇒" : "⇐"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyLineAcross(row, isLeft ? "toRight" : "toLeft");
                          }}
                          title={
                            isLeft
                              ? "Copy just this line to Right (→)"
                              : "(←) Copy just this line to Left"
                          }
                          className="rounded px-0.5 text-[10px] font-semibold text-[var(--t-text-muted)] opacity-60 hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent)] hover:opacity-100"
                        >
                          {isLeft ? "→" : "←"}
                        </button>
                      </>
                    )}
                  </span>
                  <span className={`min-w-0 flex-1 px-2 ${wrapCls}`}>
                    {renderSegments(segments, text, side, showInvisibles, findQuery)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const showDropToast = useCallback((msg: string) => {
    setDropToast(msg);
    setTimeout(() => {
      setDropToast((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  const handleGlobalDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    globalDragDepthRef.current = 0;
    setGlobalDragActive(false);

    const payload = await readDroppedPayload(e.dataTransfer);
    if (payload.folders.length === 0 && payload.files.length === 0) return;

    const target = classifyDroppedMode(payload);
    const rev = dropRevRef.current++;

    if (payload.folders.length > 0) {
      setFolderDrop({ rev, folders: payload.folders.slice(0, 2) });
      setMode("folders");
      showDropToast(
        payload.folders.length >= 2
          ? `Opened 2 folders (${payload.folders[0].name} vs ${payload.folders[1].name})`
          : `Opened folder "${payload.folders[0].name}" on Left`
      );
      return;
    }

    const files = payload.files;
    if (target === "folders") {
      setFolderDrop({ rev, zips: files.slice(0, 2) });
      setMode("folders");
      showDropToast(`Opened ${Math.min(files.length, 2)} .zip archive(s) in Folders / ZIP`);
    } else if (target === "3way") {
      setThreeWayDrop({ rev, files: files.slice(0, 3) });
      setMode("3way");
      showDropToast(`Opened ${Math.min(files.length, 3)} files in 3-Way Merge`);
    } else if (target === "excel") {
      setExcelDrop({ rev, files: files.slice(0, 2) });
      setMode("excel");
      showDropToast(`Opened ${Math.min(files.length, 2)} spreadsheet(s) in Excel / CSV`);
    } else if (target === "hex") {
      setHexDrop({ rev, files: files.slice(0, 2) });
      setMode("hex");
      showDropToast(`Opened ${Math.min(files.length, 2)} binary file(s) in Hex Diff`);
    } else if (target === "images") {
      setImageDrop({ rev, files: files.slice(0, 2) });
      setMode("images");
      showDropToast(`Opened ${Math.min(files.length, 2)} image(s) in Images view`);
    } else if (target === "docs") {
      setDocsDrop({ rev, files: files.slice(0, 2) });
      setMode("docs");
      showDropToast(`Loaded ${Math.min(files.length, 2)} document(s) in DOCX / PDF — click Extract & Compare`);
    } else {
      const [f0, f1] = files;
      if (f0) await loadTextFile(f0, "left");
      if (f1) await loadTextFile(f1, "right");
      if (target === "html") {
        setMode("html");
        setHtmlMode(
          (f0 && f0.size > 300_000) || (f1 && f1.size > 300_000) ? "raw" : "formatted"
        );
        showDropToast(`Opened ${Math.min(files.length, 2)} HTML file(s) in HTML view`);
      } else {
        setMode("text");
        showDropToast(`Opened ${Math.min(files.length, 2)} file(s) in Text / Code`);
      }
    }
  };

  return (
    <div
      onDragEnter={(e) => {
        if (!e.dataTransfer?.types?.includes("Files")) return;
        e.preventDefault();
        globalDragDepthRef.current += 1;
        setGlobalDragActive(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer?.types?.includes("Files")) return;
        e.preventDefault();
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer?.types?.includes("Files")) return;
        globalDragDepthRef.current = Math.max(0, globalDragDepthRef.current - 1);
        if (globalDragDepthRef.current === 0) setGlobalDragActive(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer?.types?.includes("Files")) return;
        void handleGlobalDrop(e);
      }}
      className="relative flex h-[calc(100vh-44px)] flex-col overflow-hidden bg-[var(--t-bg)]"
    >
      {/* Global Smart Drag-and-Drop Overlay */}
      {globalDragActive && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-[var(--t-bg)]/80 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--t-accent)] bg-[var(--t-surface)] px-10 py-8 text-center shadow-xl">
            <span aria-hidden="true" className="text-3xl">
              📂
            </span>
            <div className="text-sm font-semibold text-[var(--t-text)]">
              Drop folders or files anywhere to compare
            </div>
            <div className="font-mono text-[11px] text-[var(--t-text-muted)]">
              1–2 folders / .zip · 1–2 files · 3 files (3-Way) · Excel/CSV · HTML · Images · PDF · Binary
            </div>
          </div>
        </div>
      )}

      {/* Subtle Smart Drop Toast */}
      {dropToast && (
        <div className="pointer-events-none fixed bottom-9 right-4 z-50 rounded-lg border border-[var(--t-accent)]/40 bg-[var(--t-surface)] px-3 py-1.5 font-mono text-[11px] text-[var(--t-text)] shadow-lg">
          {dropToast}
        </div>
      )}

      {/* PRIMARY TOOLBAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode */}
          <div className="inline-flex rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5">
            {(
              [
                { id: "folders", label: "Folders / ZIP" },
                { id: "text", label: "Text / Code" },
                { id: "3way", label: "3-Way" },
                { id: "html", label: "HTML" },
                { id: "excel", label: "Excel / CSV" },
                { id: "images", label: "Images" },
                { id: "docs", label: "DOCX / PDF" },
                { id: "hex", label: "Hex" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  mode === m.id
                    ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                    : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === "html" && (
            <select
              value={htmlMode}
              onChange={(e) => setHtmlMode(e.target.value as HtmlMode)}
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text)]"
            >
              <option value="formatted">Pretty DOM Tags</option>
              <option value="visible">Visible Text Only</option>
              <option value="raw">Raw Source</option>
              <option value="preview">Rendered Preview (Safe)</option>
            </select>
          )}

          {mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" && (
            <>
              {/* Layout: Split | Vertical | Inline */}
              <div className="inline-flex rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5">
                {(
                  [
                    { id: "split", label: "Split", title: "Side-by-side (Left | Right)" },
                    { id: "vertical", label: "Vertical", title: "Stacked (Top / Bottom)" },
                    { id: "inline", label: "Inline", title: "GitHub-style unified diff" },
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    disabled={mode === "html" && htmlMode === "preview" && l.id === "inline"}
                    title={l.title}
                    onClick={() => setLayout(l.id)}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                      layout === l.id
                        ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                        : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              {/* Filter */}
              <select
                value={filterMode}
                onChange={(e) => {
                  setFilterMode(e.target.value as FilterMode);
                  setExpandedFolds(new Set());
                }}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text)]"
              >
                <option value="all">All Lines</option>
                <option value="context">Fold Unchanged (±3)</option>
                <option value="diffs">Diffs Only</option>
                <option value="same">Same Only</option>
              </select>

              {/* Quick Sample Switcher */}
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    loadSample(e.target.value as "json" | "html" | "log" | "blank");
                    e.target.value = "";
                  }
                }}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text-muted)]"
              >
                <option value="" disabled>
                  Samples…
                </option>
                <option value="json">Config JSON</option>
                <option value="html">HTML Report</option>
                <option value="log">Avionics Log</option>
                <option value="blank">Blank Compare</option>
              </select>
            </>
          )}
        </div>

        {/* Right Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
        {mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" && (
          <>
            {/* Prev / Next Diff */}
            <div className="inline-flex items-center rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)]">
              <button
                type="button"
                onClick={() => jumpHunk(-1)}
                disabled={diffResult.hunks.length === 0}
                title="Previous diff (Shift+F7)"
                className="px-2 py-1 font-mono text-[11px] hover:text-[var(--t-accent)] disabled:opacity-35"
              >
                ↑
              </button>
              <span className="border-x border-[var(--t-border)] px-2 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
                {diffResult.hunks.length === 0
                  ? "Identical"
                  : `${Math.min(activeHunkIdx + 1, diffResult.hunks.length)}/${diffResult.hunks.length}`}
              </span>
              <button
                type="button"
                onClick={() => jumpHunk(1)}
                disabled={diffResult.hunks.length === 0}
                title="Next diff (F7)"
                className="px-2 py-1 font-mono text-[11px] hover:text-[var(--t-accent)] disabled:opacity-35"
              >
                ↓
              </button>
            </div>

            {history.length > 0 && (
              <button
                type="button"
                onClick={undoMerge}
                title="Undo last merge/swap (Ctrl+Z)"
                className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text)] hover:border-[var(--t-accent)]"
              >
                ↶ Undo
              </button>
            )}

            <button
              type="button"
              onClick={() => setWordWrap((v) => !v)}
              title="Toggle word wrap"
              className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                wordWrap
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              Wrap
            </button>

            <button
              type="button"
              onClick={() => setSyncScrollEnabled((v) => !v)}
              title="Lock or unlock synchronized scrolling"
              className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                syncScrollEnabled
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              {syncScrollEnabled ? "Sync" : "Unsync"}
            </button>

            <button
              type="button"
              onClick={() => setShowInvisibles((v) => !v)}
              title="Show spaces (·) and tabs (→)"
              className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                showInvisibles
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              ¶
            </button>

            <button
              type="button"
              onClick={() => {
                setShowFind((v) => !v);
                requestAnimationFrame(() => findInputRef.current?.focus());
              }}
              title="Find in diff (Ctrl+F)"
              className={`rounded-md border px-2 py-1 font-mono text-[11px] ${
                showFind
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              Find
            </button>

            {/* Clear Read-Only / Edit mode switch */}
            <div
              role="group"
              aria-label="Edit mode"
              className="inline-flex rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  !editMode
                    ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                    : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                }`}
              >
                Read-Only
              </button>
              <button
                type="button"
                onClick={() => setEditMode(true)}
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  editMode
                    ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                    : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                }`}
              >
                Edit
              </button>
            </div>

            <button
              type="button"
              onClick={swapSides}
              title="Swap Left and Right panes"
              className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
            >
              ⇄
            </button>

            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                showRules
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              Rules
            </button>

            <button
              type="button"
              onClick={() =>
                downloadFile(
                  exportUnifiedPatch(
                    leftName,
                    rightName,
                    diffResult.normalizedLeft,
                    diffResult.normalizedRight
                  ),
                  `${leftName}-vs-${rightName}.patch`
                )
              }
              title="Export unified .patch"
              className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
            >
              .patch
            </button>

            <button
              type="button"
              onClick={() => {
                const html = buildTextDiffHtmlReport(leftName, rightName, diffResult);
                triggerDownload(
                  new Blob([html], { type: "text/html;charset=utf-8" }),
                  `diff-${leftName}-vs-${rightName}.html`
                );
              }}
              title="Export standalone shareable HTML diff report"
              className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
            >
              Report .html
            </button>
          </>
        )}
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="rounded-md border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white"
          >
            ? Guide
          </button>
        </div>
      </div>

      {/* Quiet IndexedDB Draft Crash Recovery Banner (REQ-SAVE-04) */}
      {pendingDraft && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--t-accent)]/30 bg-[var(--t-accent-soft)] px-3 py-1.5 font-mono text-[11px] text-[var(--t-accent)]">
          <span>
            Recovered unsaved draft: <strong>{pendingDraft.leftName}</strong> vs{" "}
            <strong>{pendingDraft.rightName}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLeftName(pendingDraft.leftName);
                setRightName(pendingDraft.rightName);
                setLeftText(pendingDraft.leftText);
                setRightText(pendingDraft.rightText);
                setPendingDraft(null);
              }}
              className="rounded bg-[var(--t-accent)] px-2.5 py-0.5 font-semibold text-white"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={() => {
                void clearDraft();
                setPendingDraft(null);
              }}
              className="rounded border border-[var(--t-accent)]/40 px-2 py-0.5"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Beyond Compare Session Tabs (shown whenever files are opened from Folders / ZIP) */}
      {folderTabs.length > 0 && (mode === "folders" || mode === "text" || mode === "html") && (
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 pt-1 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => {
              setActiveFolderTabId(null);
              setMode("folders");
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-t-md border border-b-0 px-2.5 py-1 transition-colors ${
              mode === "folders"
                ? "border-[var(--t-border)] bg-[var(--t-surface)] font-semibold text-[var(--t-accent)]"
                : "border-transparent text-[var(--t-text-muted)] hover:bg-[var(--t-surface)]/60 hover:text-[var(--t-text)]"
            }`}
          >
            <span aria-hidden="true">📁</span>
            <span>Folders</span>
          </button>
          {folderTabs.map((tab) => {
            const isActive = mode !== "folders" && activeFolderTabId === tab.id;
            return (
              <div
                key={tab.id}
                className={`group inline-flex shrink-0 items-center gap-1.5 rounded-t-md border border-b-0 px-2.5 py-1 transition-colors ${
                  isActive
                    ? "border-[var(--t-border)] bg-[var(--t-surface)] font-semibold text-[var(--t-text)]"
                    : "border-transparent text-[var(--t-text-muted)] hover:bg-[var(--t-surface)]/60 hover:text-[var(--t-text)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveFolderTabId(tab.id);
                    setLeftName(tab.leftName);
                    setRightName(tab.rightName);
                    setLeftText(tab.leftText);
                    setRightText(tab.rightText);
                    setMode(tab.isHtml ? "html" : "text");
                    if (tab.isHtml) setHtmlMode("formatted");
                    setEditMode(false);
                    setActiveHunkIdx(0);
                    setSelectedRowIdx(null);
                  }}
                  className="inline-flex items-center gap-1"
                  title={`${tab.leftName} vs ${tab.rightName}`}
                >
                  <span aria-hidden="true" className="text-[10px] opacity-70">
                    📄
                  </span>
                  <span className="max-w-[160px] truncate">{tab.label}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Close ${tab.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    const remaining = folderTabs.filter((t) => t.id !== tab.id);
                    setFolderTabs(remaining);
                    if (activeFolderTabId === tab.id) {
                      if (remaining.length > 0) {
                        const fallback = remaining[remaining.length - 1];
                        setActiveFolderTabId(fallback.id);
                        setLeftName(fallback.leftName);
                        setRightName(fallback.rightName);
                        setLeftText(fallback.leftText);
                        setRightText(fallback.rightText);
                        setMode(fallback.isHtml ? "html" : "text");
                      } else {
                        setActiveFolderTabId(null);
                        setMode("folders");
                      }
                    }
                  }}
                  className="rounded px-0.5 text-[10px] opacity-60 hover:bg-[var(--t-surface-3)] hover:opacity-100"
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Actionable Breadcrumb Path Bar (Jenkins / Google Drive style) */}
      {mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" && (
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)]/60 px-3 py-1 font-mono text-[10px] text-[var(--t-text-muted)]">
          <div className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="rounded bg-[var(--t-surface-3)] px-1 text-[9px] font-bold">L</span>
            <span className="truncate">{leftName}</span>
            <button
              type="button"
              onClick={() => copyPath("L", leftName)}
              title="Copy left path"
              className="shrink-0 opacity-70 hover:opacity-100"
            >
              {copiedSide === "L" ? "✓" : "⧉"}
            </button>
          </div>
          <div className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="rounded bg-[var(--t-surface-3)] px-1 text-[9px] font-bold">R</span>
            <span className="truncate">{rightName}</span>
            <button
              type="button"
              onClick={() => copyPath("R", rightName)}
              title="Copy right path"
              className="shrink-0 opacity-70 hover:opacity-100"
            >
              {copiedSide === "R" ? "✓" : "⧉"}
            </button>
          </div>
        </div>
      )}

      {/* Find Bar (Ctrl+F) */}
      {mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" && showFind && (
        <div className="flex shrink-0 items-center gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-xs">
          <input
            ref={findInputRef}
            type="text"
            value={findQuery}
            onChange={(e) => {
              setFindQuery(e.target.value);
              setActiveMatchIdx(0);
            }}
            placeholder="Find text across both panes…"
            className="h-7 w-64 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 font-mono text-xs focus:border-[var(--t-accent)] focus:outline-none"
          />
          <span className="font-mono text-[11px] text-[var(--t-text-muted)]">
            {findQuery
              ? matchRowIndices.length === 0
                ? "0 matches"
                : `${activeMatchIdx + 1} / ${matchRowIndices.length} lines`
              : "Type to highlight"}
          </span>
          <button
            type="button"
            onClick={() => {
              setShowFind(false);
              setFindQuery("");
            }}
            className="ml-auto rounded px-2 py-0.5 font-mono text-[11px] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-3)]"
          >
            Esc
          </button>
        </div>
      )}

      {/* Rules Strip */}
      {mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" && showRules && (
        <div className="flex shrink-0 flex-wrap items-center gap-4 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-4 py-2 text-[11px]">
          {(
            [
              { key: "ignoreWhitespace", label: "Ignore Whitespace" },
              { key: "ignoreCase", label: "Ignore Case" },
              { key: "ignoreBlankLines", label: "Ignore Blank Lines" },
              { key: "trimTrailing", label: "Trim Trailing Spaces" },
              { key: "autoFormatJson", label: "Auto-Format JSON" },
            ] as const
          ).map((rule) => (
            <label key={rule.key} className="flex cursor-pointer items-center gap-1.5 text-[var(--t-text)]">
              <input
                type="checkbox"
                checked={opts[rule.key]}
                onChange={(e) => setOpts((p) => ({ ...p, [rule.key]: e.target.checked }))}
              />
              <span>{rule.label}</span>
            </label>
          ))}
        </div>
      )}

      {/* MAIN WORKSPACE — keep ExcelDiffView & FolderCompareView mounted so state persists */}
      <div className={mode === "excel" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <ExcelDiffView externalDrop={excelDrop} />
      </div>

      <div className={mode === "folders" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <FolderCompareView
          externalDrop={folderDrop}
          onOpenFileInDiff={(payload) => {
            const tabId = `${payload.leftName}::${payload.rightName}`;
            const label = payload.rightName.split("/").pop() || payload.leftName.split("/").pop() || "Diff";
            setFolderTabs((prev) =>
              prev.some((t) => t.id === tabId)
                ? prev
                : [...prev, { id: tabId, label, ...payload }]
            );
            setActiveFolderTabId(tabId);
            setLeftName(payload.leftName);
            setRightName(payload.rightName);
            setLeftText(payload.leftText);
            setRightText(payload.rightText);
            setMode(payload.isHtml ? "html" : "text");
            if (payload.isHtml) setHtmlMode("formatted");
            setEditMode(false);
            setActiveHunkIdx(0);
            setSelectedRowIdx(null);
          }}
        />
      </div>

      <div className={mode === "3way" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <ThreeWayMergeView externalDrop={threeWayDrop} />
      </div>

      <div className={mode === "hex" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <HexDiffView externalDrop={hexDrop} />
      </div>

      <div className={mode === "images" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <ImageDiffView externalDrop={imageDrop} />
      </div>

      <div className={mode === "docs" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <DocsExtractDiffView
          externalDrop={docsDrop}
          onOpenExtractedTextInDiff={(payload) => {
            setLeftName(payload.leftName);
            setRightName(payload.rightName);
            setLeftText(payload.leftText);
            setRightText(payload.rightText);
            setMode("text");
            setEditMode(false);
            setActiveHunkIdx(0);
            setSelectedRowIdx(null);
          }}
        />
      </div>

      {mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" && mode === "html" && htmlMode === "preview" ? (
        <div
          className={`flex min-h-0 min-w-0 flex-1 overflow-hidden ${
            layout === "vertical"
              ? "flex-col divide-y-2 divide-[var(--t-border)]"
              : "flex-row divide-x-2 divide-[var(--t-border)]"
          }`}
        >
          {(["left", "right"] as const).map((side) => {
            const isLeft = side === "left";
            const srcDoc = isLeft
              ? highlightedHtml?.leftSrcDoc ?? leftText
              : highlightedHtml?.rightSrcDoc ?? rightText;
            return (
              <div key={side} className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
                <div className="flex h-7 shrink-0 items-center justify-between border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[10px]">
                  <span className="truncate font-semibold text-[var(--t-text)]">
                    {isLeft ? "L" : "R"} · {isLeft ? leftName : rightName}
                  </span>
                  <span
                    title="Untrusted scripts are stripped for security in corporate environments. Changed blocks are highlighted red (Left) / green (Right)."
                    className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-600 dark:text-emerald-400"
                  >
                    Visual Diff · No JS (Safe)
                  </span>
                </div>
                <iframe
                  title={`${side} HTML rendered preview`}
                  sandbox=""
                  srcDoc={srcDoc}
                  className="min-h-0 w-full flex-1 bg-white"
                />
              </div>
            );
          })}
        </div>
      ) : mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
            {layout === "inline" && !editMode ? (
              /* GITHUB PR-STYLE UNIFIED INLINE VIEW */
              <div
                ref={inlinePaneRef}
                onScroll={() => updateScrollMetrics(inlinePaneRef.current)}
                className="min-h-0 flex-1 overflow-auto bg-[var(--t-surface)] font-mono text-xs"
              >
                {inlineRows.map((row) => {
                  if (row.kind === "fold") {
                    return (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() =>
                          row.foldId &&
                          setExpandedFolds((prev) => {
                            const next = new Set(prev);
                            next.add(row.foldId!);
                            return next;
                          })
                        }
                        className="flex w-full items-center gap-2 border-y border-[var(--t-border-subtle)] bg-[var(--t-accent-soft)] px-3 py-1 text-left font-mono text-[11px] text-[var(--t-accent)]"
                      >
                        <span>⋯</span>
                        <span>{row.text}</span>
                      </button>
                    );
                  }
                  const side = row.kind === "del" ? "left" : "right";
                  return (
                    <div
                      key={row.key}
                      data-hunk-id={row.isHunkStart && row.hunkId !== null ? row.hunkId : undefined}
                      onClick={() => row.sourceRow && setSelectedRowIdx(row.sourceRow.index)}
                      className={`flex min-h-[22px] cursor-pointer items-stretch leading-[22px] ${rowBgClass(
                        row.kind
                      )}`}
                    >
                      <span className="w-10 shrink-0 select-none border-r border-[var(--t-border-subtle)] pr-1.5 text-right text-[10px] text-[var(--t-text-faint)]">
                        {row.leftNum ?? ""}
                      </span>
                      <span className="w-10 shrink-0 select-none border-r border-[var(--t-border-subtle)] pr-1.5 text-right text-[10px] text-[var(--t-text-faint)]">
                        {row.rightNum ?? ""}
                      </span>
                      <span className="w-5 shrink-0 select-none text-center font-bold opacity-75">
                        {row.kind === "add" ? "+" : row.kind === "del" ? "-" : " "}
                      </span>
                      <span
                        className={`min-w-0 flex-1 px-2 ${
                          wordWrap ? "whitespace-pre-wrap break-words" : "whitespace-pre"
                        }`}
                      >
                        {renderSegments(row.segments, row.text, side, showInvisibles, findQuery)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : layout === "split" && !editMode && syncScrollEnabled ? (
              /* ZERO-DRIFT SYNCHRONIZED SPLIT: single scroll container with CSS-paired rows so Left & Right NEVER drift even when wrapped! */
              <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--t-surface)]">
                {/* Sticky L | R Header Bar */}
                <div
                  style={{ gridTemplateColumns: `${splitRatio}fr 1px ${100 - splitRatio}fr` }}
                  className="grid h-8 shrink-0 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] text-[11px]"
                >
                  {(["left", "right"] as const).map((side, idx) => {
                    const isLeft = side === "left";
                    const fileName = isLeft ? leftName : rightName;
                    return (
                      <div
                        key={side}
                        style={{ gridColumn: idx === 0 ? 1 : 3 }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragSide(side);
                        }}
                        onDragLeave={() => setDragSide(null)}
                        onDrop={(e) => handleDrop(e, side)}
                        className="flex min-w-0 items-center justify-between px-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="rounded bg-[var(--t-surface-3)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--t-text-muted)]">
                            {isLeft ? "L" : "R"}
                          </span>
                          <span className="truncate font-mono font-medium text-[var(--t-text)]">
                            {fileName}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]">
                            Open
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => void loadTextFile(e.target.files?.[0], side)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => downloadFile(isLeft ? leftText : rightText, fileName)}
                            title="Download this pane"
                            className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="col-start-2 row-start-1 bg-[var(--t-border)]" />
                </div>

                {/* Single synchronized scroll body — guarantees 0px vertical drift forever */}
                <div
                  ref={leftPaneRef}
                  onScroll={() => updateScrollMetrics(leftPaneRef.current)}
                  className="min-h-0 flex-1 overflow-auto font-mono text-xs"
                >
                  {displayEntries.map((entry, eIdx) => {
                    if (entry.kind === "fold") {
                      return (
                        <button
                          key={entry.foldId}
                          type="button"
                          onClick={() =>
                            setExpandedFolds((prev) => {
                              const next = new Set(prev);
                              next.add(entry.foldId);
                              return next;
                            })
                          }
                          className="flex w-full items-center gap-2 border-y border-[var(--t-border-subtle)] bg-[var(--t-accent-soft)] px-3 py-1 text-left font-mono text-[11px] text-[var(--t-accent)] hover:brightness-95"
                        >
                          <span>⋯</span>
                          <span>{entry.hiddenRows.length} unchanged lines hidden — click to expand</span>
                        </button>
                      );
                    }

                    const row = entry.row;
                    const isSelected = selectedRowIdx === row.index;
                    const isHunkActive =
                      row.hunkId !== null && diffResult.hunks[activeHunkIdx]?.id === row.hunkId;
                    const wrapCls = wordWrap ? "whitespace-pre-wrap break-words" : "whitespace-pre";

                    return (
                      <div
                        key={`pair-${eIdx}`}
                        data-hunk-id={row.isHunkStart && row.hunkId !== null ? row.hunkId : undefined}
                        onClick={() => setSelectedRowIdx(row.index)}
                        style={{ gridTemplateColumns: `${splitRatio}fr 1px ${100 - splitRatio}fr` }}
                        className={`grid min-h-[22px] cursor-pointer items-stretch leading-[22px] ${
                          isSelected
                            ? "ring-1 ring-inset ring-[var(--t-accent)]"
                            : isHunkActive
                              ? "shadow-[inset_3px_0_0_var(--t-accent)]"
                              : ""
                        }`}
                      >
                        {/* LEFT CELL */}
                        <div className={`flex min-w-0 items-stretch overflow-x-auto ${rowBgClass(row.leftKind)}`}>
                          <span className="w-11 shrink-0 select-none border-r border-[var(--t-border-subtle)] pr-2 text-right text-[10px] text-[var(--t-text-faint)]">
                            {row.leftNum ?? ""}
                          </span>
                          <span className="flex w-10 shrink-0 items-center justify-center gap-0.5">
                            {canMergeHunks && row.hunkId !== null && (
                              <>
                                {row.isHunkStart && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyHunkToRight(row.hunkId!);
                                    }}
                                    title="Copy entire block to Right (⇒)"
                                    className="rounded px-0.5 text-[11px] font-bold text-[var(--t-accent)] hover:bg-[var(--t-accent-soft)]"
                                  >
                                    ⇒
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyLineAcross(row, "toRight");
                                  }}
                                  title="Copy just this line to Right (→)"
                                  className="rounded px-0.5 text-[10px] font-semibold text-[var(--t-text-muted)] opacity-60 hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent)] hover:opacity-100"
                                >
                                  →
                                </button>
                              </>
                            )}
                          </span>
                          <span className={`min-w-0 flex-1 px-2 ${wrapCls}`}>
                            {renderSegments(row.leftSegments, row.leftText, "left", showInvisibles, findQuery)}
                          </span>
                        </div>

                        {/* CENTER HAIRLINE */}
                        <div className="bg-[var(--t-border)]" />

                        {/* RIGHT CELL */}
                        <div className={`flex min-w-0 items-stretch overflow-x-auto ${rowBgClass(row.rightKind)}`}>
                          <span className="w-11 shrink-0 select-none border-r border-[var(--t-border-subtle)] pr-2 text-right text-[10px] text-[var(--t-text-faint)]">
                            {row.rightNum ?? ""}
                          </span>
                          <span className="flex w-10 shrink-0 items-center justify-center gap-0.5">
                            {canMergeHunks && row.hunkId !== null && (
                              <>
                                {row.isHunkStart && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyHunkToLeft(row.hunkId!);
                                    }}
                                    title="(⇐) Copy entire block to Left"
                                    className="rounded px-0.5 text-[11px] font-bold text-[var(--t-accent)] hover:bg-[var(--t-accent-soft)]"
                                  >
                                    ⇐
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyLineAcross(row, "toLeft");
                                  }}
                                  title="(←) Copy just this line to Left"
                                  className="rounded px-0.5 text-[10px] font-semibold text-[var(--t-text-muted)] opacity-60 hover:bg-[var(--t-accent-soft)] hover:text-[var(--t-accent)] hover:opacity-100"
                                >
                                  ←
                                </button>
                              </>
                            )}
                          </span>
                          <span className={`min-w-0 flex-1 px-2 ${wrapCls}`}>
                            {renderSegments(row.rightSegments, row.rightText, "right", showInvisibles, findQuery)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* VERTICAL, UNSYNCED SPLIT, OR EDIT MODE */
              <div
                ref={splitContainerRef}
                className={`flex min-h-0 min-w-0 flex-1 overflow-hidden ${
                  layout === "vertical" ? "flex-col" : "flex-row"
                }`}
              >
                {renderSplitPane("left")}
                <div
                  role="separator"
                  title="Drag to resize panes (double-click to reset 50/50)"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    draggingSplitRef.current = true;
                  }}
                  onDoubleClick={() => setSplitRatio(50)}
                  className={`shrink-0 bg-[var(--t-border)] transition-colors hover:bg-[var(--t-accent)] ${
                    layout === "vertical"
                      ? "h-[5px] cursor-row-resize"
                      : "w-[5px] cursor-col-resize"
                  }`}
                />
                {renderSplitPane("right")}
              </div>
            )}

            {/* Overview Minimap with WinMerge Active Viewport Thumb */}
            {!editMode && (
              <div
                title="Overview minimap — click to scroll"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientY - rect.top) / rect.height;
                  const target =
                    layout === "inline" ? inlinePaneRef.current : leftPaneRef.current;
                  if (target) {
                    target.scrollTop = ratio * target.scrollHeight - target.clientHeight / 2;
                  }
                }}
                className="relative hidden w-3.5 shrink-0 cursor-pointer border-l border-[var(--t-border)] bg-[var(--t-surface-2)] sm:block"
              >
                {minimapMarkers.map((m, i) => (
                  <div
                    key={i}
                    style={{ top: `${m.pct}%`, backgroundColor: m.color }}
                    className="absolute left-0 right-0 h-[3px] opacity-90"
                  />
                ))}
                {/* Active viewport indicator */}
                <div
                  style={{ top: `${thumbTopPct}%`, height: `${thumbHeightPct}%` }}
                  className="pointer-events-none absolute left-0 right-0 border border-[var(--t-accent)]/60 bg-[var(--t-accent)]/15"
                />
              </div>
            )}
          </div>

          {/* Docked Bottom Line Compare Inspector (Beyond Compare / WinMerge Signature!) */}
          {!editMode && activeInspectRow && activeInspectRow.hunkId !== null && (
            <div className="shrink-0 border-t border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 font-mono text-[11px]">
              <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--t-text-faint)]">
                <span>
                  LINE INSPECTOR · L{activeInspectRow.leftNum ?? "—"} / R
                  {activeInspectRow.rightNum ?? "—"}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRowIdx(null)}
                  className="hover:text-[var(--t-text)]"
                >
                  Clear
                </button>
              </div>
              <div className="overflow-x-auto rounded border border-[var(--t-border)] bg-[var(--t-surface)]">
                <div className="flex border-b border-[var(--t-border-subtle)] bg-[var(--diff-del-bg)] px-2 py-0.5 whitespace-pre text-[var(--diff-del-text)]">
                  <span className="w-5 shrink-0 font-bold opacity-70">L</span>
                  <span>
                    {renderSegments(
                      activeInspectRow.leftSegments,
                      activeInspectRow.leftText,
                      "left",
                      showInvisibles,
                      findQuery
                    )}
                  </span>
                </div>
                <div className="flex bg-[var(--diff-add-bg)] px-2 py-0.5 whitespace-pre text-[var(--diff-add-text)]">
                  <span className="w-5 shrink-0 font-bold opacity-70">R</span>
                  <span>
                    {renderSegments(
                      activeInspectRow.rightSegments,
                      activeInspectRow.rightText,
                      "right",
                      showInvisibles,
                      findQuery
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}

        </div>
      ) : null}

      {/* STATUS BAR */}
      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 font-mono text-[10px] text-[var(--t-text-muted)]">
        {mode !== "excel" && mode !== "folders" && mode !== "images" && mode !== "docs" && mode !== "3way" && mode !== "hex" ? (
          <>
            <div className="flex items-center gap-3">
              <span className="text-emerald-600 dark:text-emerald-400">
                +{diffResult.stats.added} added
              </span>
              <span className="text-red-500">-{diffResult.stats.removed} removed</span>
              <span className="text-amber-600 dark:text-amber-400">
                ~{diffResult.stats.modified} modified
              </span>
              <span>{diffResult.stats.equal} equal</span>
              {diffResult.fastMode && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  Fast Mode (first 2,000 rows shown)
                </span>
              )}
            </div>
            <div className="hidden items-center gap-3 sm:flex">
              {cursorInfo && editMode && (
                <span className="text-[var(--t-accent)]">
                  {cursorInfo.side} Ln {cursorInfo.ln}, Col {cursorInfo.col}
                </span>
              )}
              <span>{leftText.includes("\r\n") ? "CRLF" : "LF"}</span>
              <span>·</span>
              <span>{diffResult.stats.totalRows} rows</span>
              <span>·</span>
              <span>F7 diffs</span>
              <span>·</span>
              <span>Ctrl+F find</span>
              <span>·</span>
              <span>Ctrl+S save</span>
            </div>
          </>
        ) : mode === "excel" ? (
          <>
            <div>Excel / CSV Side-by-Side · Arrows navigate · Enter/dbl-click edits</div>
            <div>100% local in browser RAM</div>
          </>
        ) : mode === "hex" ? (
          <>
            <div>Binary / Hex Diff · Offset · 16 Bytes/Row · ASCII · Jump to Hex Offset</div>
            <div>100% local in browser RAM</div>
          </>
        ) : mode === "3way" ? (
          <>
            <div>3-Way Merge · Left (Ours) | Base | Right (Theirs) → Merged Output</div>
            <div>100% local in browser RAM</div>
          </>
        ) : mode === "images" ? (
          <>
            <div>Image Diff · Side-by-Side · Swipe · Onion Skin · Pixel Heatmap</div>
            <div>100% local in browser RAM</div>
          </>
        ) : mode === "docs" ? (
          <>
            <div>Document Text Diff · OOXML (.docx) &amp; local pdf.js (.pdf)</div>
            <div>100% local in browser RAM</div>
          </>
        ) : (
          <>
            <div>Folder &amp; ZIP Compare · Click any file to diff · Export ZIP report</div>
            <div>100% local in browser RAM</div>
          </>
        )}
      </footer>

      <ToolGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Diff Studio Guide"
        subtitle="Offline multi-format comparison suite inspired by Beyond Compare, WinMerge, and GitHub."
        overviewHeading="Comparison Modes"
        overviewColumns={["Mode", "Use It For", "Highlights"]}
        overviewRows={[
          {
            label: "Folders / ZIP",
            description: "Compare local directories or .zip archives side-by-side in a Split tree with SHA-256 verification.",
            detail: "Copy-direction arrows, exclude globs, Export ZIP Report, Session Tabs.",
          },
          {
            label: "Text / Code",
            description: "Split, Vertical, or Inline diff with word-level highlights, Wrap, Sync scroll, ¶ invisibles, and live inline Edit mode.",
            detail: "Hunk/line copy, Rules, .patch & standalone Report .html export.",
          },
          {
            label: "3-Way",
            description: "Three-pane merge (Left / Ours | Base | Right / Theirs) into a live merged output.",
            detail: "Conflict detection and per-side acceptance.",
          },
          {
            label: "HTML",
            description: "Compare Pretty DOM Tags, Visible Text Only, Raw Source, or sandboxed Rendered Preview.",
            detail: "Strict sandboxed iframe blocks scripts inside previews.",
          },
          {
            label: "Excel / CSV",
            description: "Side-by-side spreadsheet diff with key-column alignment, numeric tolerance, and inline cell editing.",
            detail: "Data Diff (default) or Cell Diff toggle, arrow-key navigation.",
          },
          {
            label: "Images",
            description: "Visual PNG/JPG/WebP/SVG comparison in Side-by-Side, Onion Skin, Swipe, and Pixel Delta modes.",
            detail: "Works completely offline in browser canvas.",
          },
          {
            label: "DOCX / PDF",
            description: "Extracts OOXML paragraphs & tracked changes (w:ins / w:del) or local PDF text via pdf.js worker.",
            detail: "No Microsoft Word or server upload required.",
          },
          {
            label: "Hex",
            description: "Byte-level binary diff (16 bytes/row) with offset jump and ASCII preview.",
            detail: "Great for firmware dumps and compiled artifacts.",
          },
        ]}
        howToSteps={[
          "Drag & drop 1 folder, 2 folders, .zip archives, or 2–3 files directly anywhere onto the window — Smart Drop automatically switches to the matching mode.",
          "In Folders / ZIP, click any file row to open it in a Session Tab; click the Folders / ZIP tab to return without losing your loaded tree.",
          "In Text / Code, switch between Read-Only and Edit at the top right to type directly inside the diff view with live highlighting and Tab indentation.",
          "Use F7 / Shift+F7 to jump between diff hunks, Rules to ignore whitespace/case/blank lines, and .patch or Report .html to export shareable offline reports.",
        ]}
        shortcuts={[
          { keys: "F7 / Shift+F7", action: "Jump to next / previous diff hunk" },
          { keys: "Ctrl+F", action: "Open find bar in current diff" },
          { keys: "Ctrl+Z", action: "Undo last merge / swap" },
          { keys: "Ctrl+S", action: "Save edited left/right pane" },
          { keys: "Tab", action: "Insert indentation inside inline Edit mode" },
          { keys: "Esc", action: "Close find bar or this guide dialog" },
        ]}
        limitations={[
          "Fast Mode activates automatically on very large files (>8,000 lines) to keep scrolling responsive, trading off word-level inline highlights.",
          "DOCX / PDF diff compares extracted text only — page layout, margins, fonts, embedded diagrams, and styling changes are not compared visually.",
          "Archive comparison supports .zip files natively; .7z, .rar, and .tar.gz archives must be extracted first.",
          "HTML Rendered Preview runs inside a strict sandboxed iframe so scripts and external resources are blocked by design.",
          "Browser RAM limits apply to multi-hundred-megabyte files, and saving may download a file copy where the File System Access API is unavailable.",
        ]}
        tip="Try dragging two folders onto the tab to compare trees, then open individual files — Session Tabs keep the folder tree one click away."
      />
    </div>
  );
}
