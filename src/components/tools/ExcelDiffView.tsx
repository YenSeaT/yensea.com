"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { buildExcelDiffHtmlReport, triggerDownload } from "@/lib/diffReport";

interface RawWorkbook {
  name: string;
  wb: XLSX.WorkBook;
}

interface AlignedExcelRow {
  key: string;
  rowKind: "equal" | "mod" | "add" | "del";
  leftRowNum: number | null;
  rightRowNum: number | null;
  leftCells: string[];
  rightCells: string[];
  diffCols: boolean[];
}

const PAGE_SIZE = 200;

function colName(idx: number): string {
  let s = "";
  let n = idx;
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function sheetToMatrix(
  wb: XLSX.WorkBook,
  sheetName: string,
  formatted: boolean
): { values: string[][]; formulas: string[][] } {
  const ws = wb.Sheets[sheetName];
  if (!ws) return { values: [], formulas: [] };
  const range = ws["!ref"] ? XLSX.utils.decode_range(ws["!ref"]) : null;
  if (!range) return { values: [], formulas: [] };
  const rowCount = range.e.r + 1;
  const colCount = range.e.c + 1;
  const values: string[][] = [];
  const formulas: string[][] = [];
  for (let r = 0; r < rowCount; r++) {
    const vRow: string[] = [];
    const fRow: string[] = [];
    for (let c = 0; c < colCount; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr] as XLSX.CellObject | undefined;
      if (!cell) {
        vRow.push("");
        fRow.push("");
      } else {
        const display =
          formatted && cell.w !== undefined
            ? String(cell.w)
            : cell.v == null
              ? ""
              : String(cell.v);
        vRow.push(display);
        fRow.push(cell.f ? `=${cell.f}` : "");
      }
    }
    values.push(vRow);
    formulas.push(fRow);
  }
  return { values, formulas };
}

function cellsEqual(a: string, b: string, ignoreCase: boolean, tolerance: number): boolean {
  const sa = a.trim();
  const sb = b.trim();
  if (sa === sb) return true;
  if (ignoreCase && sa.toLowerCase() === sb.toLowerCase()) return true;
  if (tolerance > 0 && sa !== "" && sb !== "") {
    const na = Number(sa);
    const nb = Number(sb);
    if (Number.isFinite(na) && Number.isFinite(nb) && Math.abs(na - nb) <= tolerance) {
      return true;
    }
  }
  return false;
}

interface CellSeg {
  text: string;
  changed: boolean;
}

function computeCellDataDiff(a: string, b: string): { left: CellSeg[]; right: CellSeg[] } {
  if (a === b) {
    return {
      left: [{ text: a, changed: false }],
      right: [{ text: b, changed: false }],
    };
  }
  // Use fast prefix/suffix trim + middle highlight for very long cells
  if (a.length > 160 || b.length > 160) {
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    let s = 0;
    while (
      s < a.length - p &&
      s < b.length - p &&
      a[a.length - 1 - s] === b[b.length - 1 - s]
    ) {
      s++;
    }
    const left: CellSeg[] = [];
    const right: CellSeg[] = [];
    if (p > 0) {
      left.push({ text: a.slice(0, p), changed: false });
      right.push({ text: b.slice(0, p), changed: false });
    }
    const aMid = a.slice(p, a.length - s);
    const bMid = b.slice(p, b.length - s);
    if (aMid) left.push({ text: aMid, changed: true });
    if (bMid) right.push({ text: bMid, changed: true });
    if (s > 0) {
      left.push({ text: a.slice(a.length - s), changed: false });
      right.push({ text: b.slice(b.length - s), changed: false });
    }
    return { left, right };
  }

  // Character-level LCS for crisp numeric/ID/text cell diffs
  const m = a.length;
  const n = b.length;
  const dp = new Uint16Array((m + 1) * (n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i * (n + 1) + j] = dp[(i + 1) * (n + 1) + j + 1] + 1;
      else dp[i * (n + 1) + j] = Math.max(dp[(i + 1) * (n + 1) + j], dp[i * (n + 1) + j + 1]);
    }
  }
  const left: CellSeg[] = [];
  const right: CellSeg[] = [];
  const push = (arr: CellSeg[], ch: string, changed: boolean) => {
    const last = arr[arr.length - 1];
    if (last && last.changed === changed) last.text += ch;
    else arr.push({ text: ch, changed });
  };
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      push(left, a[i], false);
      push(right, b[j], false);
      i++;
      j++;
    } else if (dp[(i + 1) * (n + 1) + j] >= dp[i * (n + 1) + j + 1]) {
      push(left, a[i], true);
      i++;
    } else {
      push(right, b[j], true);
      j++;
    }
  }
  while (i < m) push(left, a[i++], true);
  while (j < n) push(right, b[j++], true);
  return { left, right };
}

function alignSheetRows(
  lRows: string[][],
  rRows: string[][],
  keyColIdx: number,
  ignoreCase: boolean,
  tolerance: number
): { aligned: AlignedExcelRow[]; maxCols: number; changedCells: number; changedRows: number } {
  let maxCols = 0;
  for (const r of lRows) maxCols = Math.max(maxCols, r.length);
  for (const r of rRows) maxCols = Math.max(maxCols, r.length);

  const aligned: AlignedExcelRow[] = [];
  let changedCells = 0;
  let changedRows = 0;

  const pushPair = (
    li: number | null,
    ri: number | null,
    lRow: string[] | null,
    rRow: string[] | null,
    key: string
  ) => {
    const leftCells = Array.from({ length: maxCols }, (_, c) => lRow?.[c] ?? "");
    const rightCells = Array.from({ length: maxCols }, (_, c) => rRow?.[c] ?? "");
    if (lRow && !rRow) {
      changedRows++;
      aligned.push({
        key,
        rowKind: "del",
        leftRowNum: li !== null ? li + 1 : null,
        rightRowNum: null,
        leftCells,
        rightCells,
        diffCols: Array(maxCols).fill(true),
      });
      return;
    }
    if (!lRow && rRow) {
      changedRows++;
      aligned.push({
        key,
        rowKind: "add",
        leftRowNum: null,
        rightRowNum: ri !== null ? ri + 1 : null,
        leftCells,
        rightCells,
        diffCols: Array(maxCols).fill(true),
      });
      return;
    }
    const diffCols: boolean[] = [];
    let rowDiff = false;
    for (let c = 0; c < maxCols; c++) {
      const eq = cellsEqual(leftCells[c], rightCells[c], ignoreCase, tolerance);
      diffCols.push(!eq);
      if (!eq) {
        rowDiff = true;
        changedCells++;
      }
    }
    if (rowDiff) changedRows++;
    aligned.push({
      key,
      rowKind: rowDiff ? "mod" : "equal",
      leftRowNum: li !== null ? li + 1 : null,
      rightRowNum: ri !== null ? ri + 1 : null,
      leftCells,
      rightCells,
      diffCols,
    });
  };

  if (keyColIdx < 0) {
    const maxR = Math.max(lRows.length, rRows.length);
    for (let i = 0; i < maxR; i++) {
      pushPair(
        i < lRows.length ? i : null,
        i < rRows.length ? i : null,
        i < lRows.length ? lRows[i] : null,
        i < rRows.length ? rRows[i] : null,
        `r-${i}`
      );
    }
  } else {
    const rMap = new Map<string, { idx: number; row: string[] }[]>();
    rRows.forEach((row, idx) => {
      const k = (row[keyColIdx] ?? "").trim();
      const normKey = ignoreCase ? k.toLowerCase() : k;
      const list = rMap.get(normKey) ?? [];
      list.push({ idx, row });
      rMap.set(normKey, list);
    });
    const usedR = new Set<number>();

    lRows.forEach((lRow, li) => {
      const k = (lRow[keyColIdx] ?? "").trim();
      const normKey = ignoreCase ? k.toLowerCase() : k;
      const candidates = normKey ? rMap.get(normKey) : undefined;
      const match = candidates?.find((c) => !usedR.has(c.idx));
      if (match) {
        usedR.add(match.idx);
        pushPair(li, match.idx, lRow, match.row, `k-${normKey}-${li}`);
      } else {
        pushPair(li, null, lRow, null, `del-${li}`);
      }
    });

    rRows.forEach((rRow, ri) => {
      if (!usedR.has(ri)) {
        pushPair(null, ri, null, rRow, `add-${ri}`);
      }
    });
  }

  return { aligned, maxCols, changedCells, changedRows };
}

function buildSampleWorkbooks(): { left: RawWorkbook; right: RawWorkbook } {
  const lwb = XLSX.utils.book_new();
  const rwb = XLSX.utils.book_new();

  const reqLeft: (string | number)[][] = [
    ["Req ID", "Subsystem", "DAL", "Latency (ms)", "Status", "Owner"],
    ["FWS-101", "Master Warning", "DAL-A", 50.0, "Approved", "Naga"],
    ["FWS-102", "Aural Alert", "DAL-B", 120.0, "In Review", "Arjun"],
    ["FWS-103", "Fire Detection", "DAL-A", 45.2, "Approved", "Meera"],
    ["FWS-104", "BITE Self-Test", "DAL-C", 250.0, "Pending", "Karthik"],
    ["FWS-105", "Legacy Lamp", "DAL-D", 300.0, "Deprecated", "Naga"],
  ];

  const reqRight: (string | number)[][] = [
    ["Req ID", "Subsystem", "DAL", "Latency (ms)", "Status", "Owner"],
    ["FWS-101", "Master Warning", "DAL-A", 50.0004, "Approved", "Naga"],
    ["FWS-101B", "Redundancy Sync", "DAL-A", 20.0, "New", "Naga"],
    ["FWS-102", "Aural Alert", "DAL-B", 95.0, "Approved", "Arjun"],
    ["FWS-103", "Fire Detection", "DAL-A", 45.2, "Approved", "Meera"],
    ["FWS-104", "BITE Self-Test", "DAL-C", 250.0, "Approved", "Karthik"],
  ];

  // Add 35-row Telemetry sheet so vertical scrolling & arrow-key navigation are immediately testable
  const telLeft: (string | number)[][] = [["Sample", "Bus", "Value", "State", "Notes"]];
  const telRight: (string | number)[][] = [["Sample", "Bus", "Value", "State", "Notes"]];
  for (let i = 1; i <= 35; i++) {
    const id = `S-${String(i).padStart(3, "0")}`;
    const v = 100 + i * 1.5;
    telLeft.push([id, "A429-1", v, "NOMINAL", `Reading #${i} nominal`]);
    telRight.push([
      id,
      "A429-1",
      i === 12 ? v + 3.2 : i === 27 ? v - 1.8 : v,
      i === 12 || i === 27 ? "DRIFT" : "NOMINAL",
      i === 12 ? "Threshold adjusted for SOI-4" : `Reading #${i} nominal`,
    ]);
  }

  const meta = [
    ["Document", "Program", "Audit"],
    ["FWS-ICD", "NextGen Flight Deck", "SOI-3"],
  ];

  XLSX.utils.book_append_sheet(lwb, XLSX.utils.aoa_to_sheet(reqLeft), "Requirements");
  XLSX.utils.book_append_sheet(lwb, XLSX.utils.aoa_to_sheet(telLeft), "Telemetry");
  XLSX.utils.book_append_sheet(lwb, XLSX.utils.aoa_to_sheet(meta), "Metadata");

  XLSX.utils.book_append_sheet(rwb, XLSX.utils.aoa_to_sheet(reqRight), "Requirements");
  XLSX.utils.book_append_sheet(rwb, XLSX.utils.aoa_to_sheet(telRight), "Telemetry");
  XLSX.utils.book_append_sheet(rwb, XLSX.utils.aoa_to_sheet(meta), "Metadata");

  return {
    left: { name: "FWS-Reqs-RevA.xlsx", wb: lwb },
    right: { name: "FWS-Reqs-RevB.xlsx", wb: rwb },
  };
}

export interface ExternalFilesDrop {
  rev: number;
  files: File[];
}

export function ExcelDiffView({ externalDrop }: { externalDrop?: ExternalFilesDrop | null }) {
  const [leftWb, setLeftWb] = useState<RawWorkbook | null>(null);
  const [rightWb, setRightWb] = useState<RawWorkbook | null>(null);
  const [selectedSheet, setSelectedSheet] = useState("");
  const [layout, setLayout] = useState<"split" | "vertical">("split");
  const [changedOnly, setChangedOnly] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [formatted, setFormatted] = useState(true);
  const [wordWrap, setWordWrap] = useState(false);
  const [cellDiffMode, setCellDiffMode] = useState<"data" | "cell">("data");
  const [tolerance, setTolerance] = useState(0);
  const [keyColIdx, setKeyColIdx] = useState<number>(-1);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragSide, setDragSide] = useState<"left" | "right" | null>(null);
  const [activeSelection, setActiveSelection] = useState<{
    rowIdx: number;
    colIdx: number;
    side: "left" | "right";
  } | null>(null);
  const [editingCell, setEditingCell] = useState<{
    side: "left" | "right";
    rowNum: number; // 1-based sheet row
    colIdx: number;
    value: string;
  } | null>(null);
  const [editRev, setEditRev] = useState(0);
  const [dirtyLeft, setDirtyLeft] = useState(false);
  const [dirtyRight, setDirtyRight] = useState(false);

  const leftScrollRef = useRef<HTMLDivElement>(null);
  const rightScrollRef = useRef<HTMLDivElement>(null);
  const syncRef = useRef<"left" | "right" | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);

  const loadWorkbook = async (file: File | undefined, side: "left" | "right") => {
    if (!file) return;
    setError(null);
    setActiveSelection(null);
    setEditingCell(null);
    setPage(0);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array", cellDates: true });
      const data: RawWorkbook = { name: file.name, wb };
      if (side === "left") {
        setLeftWb(data);
        setDirtyLeft(false);
        if (!selectedSheet && wb.SheetNames[0]) setSelectedSheet(wb.SheetNames[0]);
      } else {
        setRightWb(data);
        setDirtyRight(false);
        if (!selectedSheet && wb.SheetNames[0]) setSelectedSheet(wb.SheetNames[0]);
      }
    } catch {
      setError(`Could not parse ${file.name}. Ensure it is a valid .xlsx, .xls, or .csv file.`);
    }
  };

  const loadSamples = () => {
    const { left, right } = buildSampleWorkbooks();
    setLeftWb(left);
    setRightWb(right);
    setDirtyLeft(false);
    setDirtyRight(false);
    setSelectedSheet("Requirements");
    setKeyColIdx(0);
    setTolerance(0.001);
    setActiveSelection({ rowIdx: 0, colIdx: 0, side: "left" });
    setEditingCell(null);
    setPage(0);
    setError(null);
  };

  useEffect(() => {
    if (!externalDrop?.files?.length) return;
    const [f0, f1] = externalDrop.files;
    queueMicrotask(() => {
      if (f0) void loadWorkbook(f0, "left");
      if (f1) void loadWorkbook(f1, "right");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDrop?.rev]);

  const syncScroll = useCallback((side: "left" | "right") => {
    if (syncRef.current && syncRef.current !== side) return;
    const src = side === "left" ? leftScrollRef.current : rightScrollRef.current;
    const dst = side === "left" ? rightScrollRef.current : leftScrollRef.current;
    if (!src || !dst) return;
    syncRef.current = side;
    dst.scrollTop = src.scrollTop;
    dst.scrollLeft = src.scrollLeft;
    requestAnimationFrame(() => {
      syncRef.current = null;
    });
  }, []);

  const sheetOverview = useMemo(() => {
    void editRev;
    if (!leftWb && !rightWb) return [];
    const names = new Set<string>();
    leftWb?.wb.SheetNames.forEach((n) => names.add(n));
    rightWb?.wb.SheetNames.forEach((n) => names.add(n));
    return Array.from(names).map((name) => {
      const hasL = Boolean(leftWb?.wb.Sheets[name]);
      const hasR = Boolean(rightWb?.wb.Sheets[name]);
      if (hasL && !hasR) return { name, status: "left-only" as const, diffs: 0 };
      if (!hasL && hasR) return { name, status: "right-only" as const, diffs: 0 };
      const lMat = leftWb ? sheetToMatrix(leftWb.wb, name, formatted) : { values: [], formulas: [] };
      const rMat = rightWb ? sheetToMatrix(rightWb.wb, name, formatted) : { values: [], formulas: [] };
      const res = alignSheetRows(lMat.values, rMat.values, keyColIdx, ignoreCase, tolerance);
      return {
        name,
        status: res.changedRows === 0 ? ("same" as const) : ("modified" as const),
        diffs: res.changedRows,
      };
    });
  }, [leftWb, rightWb, formatted, keyColIdx, ignoreCase, tolerance, editRev]);

  const activeSheet =
    selectedSheet && sheetOverview.some((s) => s.name === selectedSheet)
      ? selectedSheet
      : sheetOverview[0]?.name ?? "";

  const diffData = useMemo(() => {
    void editRev;
    if (!leftWb || !rightWb || !activeSheet) return null;
    const lMat = sheetToMatrix(leftWb.wb, activeSheet, formatted);
    const rMat = sheetToMatrix(rightWb.wb, activeSheet, formatted);
    return alignSheetRows(lMat.values, rMat.values, keyColIdx, ignoreCase, tolerance);
  }, [leftWb, rightWb, activeSheet, formatted, keyColIdx, ignoreCase, tolerance, editRev]);

  const visibleRows = useMemo(() => {
    if (!diffData) return [];
    return changedOnly ? diffData.aligned.filter((r) => r.rowKind !== "equal") : diffData.aligned;
  }, [diffData, changedOnly]);

  const totalPages = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = visibleRows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const commitEdit = useCallback(() => {
    if (!editingCell) return;
    const isLeft = editingCell.side === "left";
    const targetWb = isLeft ? leftWb : rightWb;
    if (!targetWb) {
      setEditingCell(null);
      return;
    }
    const ws = targetWb.wb.Sheets[activeSheet];
    if (ws) {
      const addr = XLSX.utils.encode_cell({ r: editingCell.rowNum - 1, c: editingCell.colIdx });
      const trimmed = editingCell.value.trim();
      const numVal = Number(trimmed);
      const cellObj =
        trimmed !== "" && Number.isFinite(numVal) && /^-?\d+(\.\d+)?$/.test(trimmed)
          ? { t: "n" as const, v: numVal }
          : { t: "s" as const, v: editingCell.value };
      const updatedWs = { ...ws, [addr]: cellObj };
      const updatedWb: XLSX.WorkBook = {
        ...targetWb.wb,
        Sheets: { ...targetWb.wb.Sheets, [activeSheet]: updatedWs },
      };
      const updatedEntry: RawWorkbook = { name: targetWb.name, wb: updatedWb };
      if (isLeft) {
        setLeftWb(updatedEntry);
        setDirtyLeft(true);
      } else {
        setRightWb(updatedEntry);
        setDirtyRight(true);
      }
      setEditRev((r) => r + 1);
    }
    setEditingCell(null);
  }, [editingCell, leftWb, rightWb, activeSheet]);

  const saveWorkbook = (side: "left" | "right") => {
    const target = side === "left" ? leftWb : rightWb;
    if (!target) return;
    const outName = target.name.replace(/\.(xlsx|xls|csv)$/i, "") + ".xlsx";
    XLSX.writeFile(target.wb, outName);
    if (side === "left") setDirtyLeft(false);
    else setDirtyRight(false);
  };

  // Keyboard arrow navigation inside Excel grid
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingCell) return;
      if (!activeSelection || !diffData || pageRows.length === 0) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "SELECT")) return;

      let { rowIdx, colIdx } = activeSelection;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        rowIdx = Math.min(pageRows.length - 1, rowIdx + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        rowIdx = Math.max(0, rowIdx - 1);
      } else if (e.key === "ArrowRight" || (e.key === "Tab" && !e.shiftKey)) {
        e.preventDefault();
        colIdx = Math.min(diffData.maxCols - 1, colIdx + 1);
      } else if (e.key === "ArrowLeft" || (e.key === "Tab" && e.shiftKey)) {
        e.preventDefault();
        colIdx = Math.max(0, colIdx - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const row = pageRows[rowIdx];
        const side = activeSelection.side;
        const rowNum = side === "left" ? row?.leftRowNum : row?.rightRowNum;
        if (row && rowNum !== null) {
          setEditingCell({
            side,
            rowNum,
            colIdx,
            value: side === "left" ? row.leftCells[colIdx] : row.rightCells[colIdx],
          });
        }
        return;
      } else {
        return;
      }

      setActiveSelection({ ...activeSelection, rowIdx, colIdx });
      const cellEl = el.querySelector<HTMLElement>(
        `[data-xcell="${activeSelection.side}-${rowIdx}-${colIdx}"]`
      );
      cellEl?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    el.addEventListener("keydown", onKeyDown);
    return () => el.removeEventListener("keydown", onKeyDown);
  }, [activeSelection, diffData, pageRows, editingCell]);

  const inspectedRow = activeSelection !== null ? pageRows[activeSelection.rowIdx] : null;
  const inspectedCol = activeSelection?.colIdx ?? 0;

  const exportCsv = () => {
    if (!diffData) return;
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const lines = ["Status,Left Row,Right Row,Column,Left Value,Right Value"];
    for (const r of diffData.aligned) {
      if (r.rowKind === "equal") continue;
      if (r.rowKind === "add" || r.rowKind === "del") {
        lines.push(
          `${r.rowKind.toUpperCase()},${r.leftRowNum ?? ""},${r.rightRowNum ?? ""},ALL,${esc(
            r.leftCells.join(" | ")
          )},${esc(r.rightCells.join(" | "))}`
        );
      } else {
        r.diffCols.forEach((isDiff, c) => {
          if (isDiff) {
            lines.push(
              `MOD,${r.leftRowNum ?? ""},${r.rightRowNum ?? ""},${colName(c)},${esc(
                r.leftCells[c]
              )},${esc(r.rightCells[c])}`
            );
          }
        });
      }
    }
    triggerDownload(
      new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }),
      `excel-diff-${activeSheet || "sheet"}.csv`
    );
  };

  const exportHtmlReport = () => {
    if (!diffData || !leftWb || !rightWb) return;
    const cols = Array.from({ length: diffData.maxCols }, (_, c) => colName(c));
    const html = buildExcelDiffHtmlReport(
      leftWb.name,
      rightWb.name,
      activeSheet,
      cols,
      diffData.aligned,
      diffData.changedRows,
      diffData.changedCells
    );
    triggerDownload(
      new Blob([html], { type: "text/html;charset=utf-8" }),
      `excel-diff-${activeSheet || "sheet"}.html`
    );
  };

  const renderTablePane = (side: "left" | "right") => {
    const isLeft = side === "left";
    const wb = isLeft ? leftWb : rightWb;
    const dirty = isLeft ? dirtyLeft : dirtyRight;
    const scrollRef = isLeft ? leftScrollRef : rightScrollRef;

    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--t-surface)]">
        <div className="flex h-7 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[10px]">
          <div className="flex min-w-0 items-center gap-2">
            <span className="rounded bg-[var(--t-surface-3)] px-1.5 py-0.5 font-bold uppercase text-[var(--t-text-muted)]">
              {isLeft ? "L" : "R"}
            </span>
            <span className="truncate font-semibold text-[var(--t-text)]">
              {wb?.name ?? (isLeft ? "Left Workbook" : "Right Workbook")}
              {dirty ? " *" : ""}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-[var(--t-text-faint)] sm:inline">{activeSheet}</span>
            {wb && (
              <button
                type="button"
                onClick={() => saveWorkbook(side)}
                title={`Save ${side} workbook as .xlsx`}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-1.5 py-0.5 text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
              >
                Save .xlsx
              </button>
            )}
          </div>
        </div>

        <div
          ref={scrollRef}
          onScroll={() => syncScroll(side)}
          className="min-h-0 flex-1 overflow-auto"
        >
          {diffData && (
            <table className="w-full border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--t-surface-2)] text-[10px] text-[var(--t-text-muted)]">
                <tr>
                  <th className="w-9 border-b border-r border-[var(--t-border)] px-1.5 py-1 text-center">
                    #
                  </th>
                  {Array.from({ length: diffData.maxCols }).map((_, c) => (
                    <th
                      key={c}
                      className={`min-w-[78px] border-b border-r border-[var(--t-border)] px-2 py-1 ${
                        keyColIdx === c ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]" : ""
                      }`}
                    >
                      {colName(c)}
                      {keyColIdx === c ? " ⚿" : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, rIdx) => {
                  const rowNum = isLeft ? row.leftRowNum : row.rightRowNum;
                  const cells = isLeft ? row.leftCells : row.rightCells;
                  const isMissingSide =
                    (isLeft && row.rowKind === "add") || (!isLeft && row.rowKind === "del");
                  const isRowSelected = activeSelection?.rowIdx === rIdx;

                  const rowBg =
                    row.rowKind === "add"
                      ? isLeft
                        ? "diff-filler-cell"
                        : "bg-[var(--diff-add-bg)] text-[var(--diff-add-text)]"
                      : row.rowKind === "del"
                        ? isLeft
                          ? "bg-[var(--diff-del-bg)] text-[var(--diff-del-text)]"
                          : "diff-filler-cell"
                        : "";

                  return (
                    <tr
                      key={`${side}-${row.key}`}
                      className={`border-b border-[var(--t-border-subtle)] ${rowBg} ${
                        isRowSelected ? "outline outline-1 outline-inset outline-[var(--t-accent)]/60" : ""
                      }`}
                    >
                      <td className="border-r border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5 py-1 text-center text-[10px] text-[var(--t-text-faint)]">
                        {rowNum ?? ""}
                      </td>
                      {cells.map((val, cIdx) => {
                        const isCellDiff = row.rowKind === "mod" && row.diffCols[cIdx];
                        const isCellSelected =
                          isRowSelected && activeSelection?.colIdx === cIdx;
                        const isEditing =
                          editingCell &&
                          editingCell.side === side &&
                          rowNum !== null &&
                          editingCell.rowNum === rowNum &&
                          editingCell.colIdx === cIdx;

                        return (
                          <td
                            key={cIdx}
                            data-xcell={`${side}-${rIdx}-${cIdx}`}
                            onClick={() => {
                              setActiveSelection({ rowIdx: rIdx, colIdx: cIdx, side });
                              workspaceRef.current?.focus({ preventScroll: true });
                            }}
                            onDoubleClick={() => {
                              if (rowNum !== null && !isMissingSide) {
                                setEditingCell({ side, rowNum, colIdx: cIdx, value: val });
                              }
                            }}
                            className={`max-w-[240px] cursor-pointer border-r border-[var(--t-border-subtle)] px-2 py-1 ${
                              wordWrap ? "whitespace-pre-wrap break-words" : "truncate whitespace-nowrap"
                            } ${
                              isCellDiff
                                ? isLeft
                                  ? "bg-[var(--diff-del-bg)] font-semibold text-[var(--diff-del-text)]"
                                  : "bg-[var(--diff-add-bg)] font-semibold text-[var(--diff-add-text)]"
                                : isMissingSide
                                  ? "text-transparent select-none"
                                  : "text-[var(--t-text)]"
                            } ${
                              isCellSelected ? "ring-2 ring-inset ring-[var(--t-accent)]" : ""
                            }`}
                            title={isMissingSide ? "" : `${val} (double-click or Enter to edit)`}
                          >
                            {isEditing ? (
                              <input
                                autoFocus
                                value={editingCell.value}
                                onChange={(e) =>
                                  setEditingCell({ ...editingCell, value: e.target.value })
                                }
                                onBlur={commitEdit}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    commitEdit();
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    setEditingCell(null);
                                  }
                                }}
                                className="w-full rounded bg-[var(--t-surface)] px-1 font-mono text-xs text-[var(--t-text)] ring-1 ring-[var(--t-accent)] focus:outline-none"
                              />
                            ) : isMissingSide ? (
                              "\u00A0"
                            ) : isCellDiff && cellDiffMode === "data" ? (
                              (() => {
                                const segs = computeCellDataDiff(
                                  row.leftCells[cIdx] ?? "",
                                  row.rightCells[cIdx] ?? ""
                                );
                                const list = isLeft ? segs.left : segs.right;
                                return list.map((seg, sIdx) =>
                                  seg.changed ? (
                                    <span
                                      key={sIdx}
                                      className={`rounded-[2px] px-[1px] font-bold ${
                                        isLeft
                                          ? "bg-[var(--diff-del-word)] text-[var(--diff-del-text)]"
                                          : "bg-[var(--diff-add-word)] text-[var(--diff-add-text)]"
                                      }`}
                                    >
                                      {seg.text}
                                    </span>
                                  ) : (
                                    <span key={sIdx} className="font-normal opacity-80">
                                      {seg.text}
                                    </span>
                                  )
                                );
                              })()
                            ) : (
                              val
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={workspaceRef}
      tabIndex={0}
      className="flex min-h-0 flex-1 flex-col bg-[var(--t-bg)] focus:outline-none"
    >
      {/* File Loader Strip */}
      <div className="grid shrink-0 items-center gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 sm:grid-cols-12">
        {(["left", "right"] as const).map((side) => {
          const wb = side === "left" ? leftWb : rightWb;
          return (
            <label
              key={side}
              onDragOver={(e) => {
                e.preventDefault();
                setDragSide(side);
              }}
              onDragLeave={() => setDragSide(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragSide(null);
                void loadWorkbook(e.dataTransfer.files?.[0], side);
              }}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-1.5 text-xs transition-colors sm:col-span-5 ${
                dragSide === side
                  ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)]"
                  : "border-[var(--t-border)] bg-[var(--t-surface-2)] hover:border-[var(--t-accent)]"
              }`}
            >
              <span className="truncate font-mono text-[11px] text-[var(--t-text)]">
                {wb ? wb.name : `Drop or open ${side} .xlsx / .xls / .csv`}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-[var(--t-accent)]">Browse</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => void loadWorkbook(e.target.files?.[0], side)}
              />
            </label>
          );
        })}

        <div className="flex items-center justify-end gap-1.5 sm:col-span-2">
          <button
            type="button"
            onClick={loadSamples}
            className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--t-text)] hover:border-[var(--t-accent)] hover:text-[var(--t-accent)]"
          >
            Load Sample
          </button>
        </div>
      </div>

      {error && (
        <div className="border-b border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-500">
          {error}
        </div>
      )}

      {leftWb && rightWb ? (
        <>
          {/* Sheet Tabs + Controls */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {sheetOverview.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => {
                    setSelectedSheet(s.name);
                    setActiveSelection({ rowIdx: 0, colIdx: 0, side: "left" });
                    setEditingCell(null);
                    setPage(0);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono ${
                    activeSheet === s.name
                      ? "border-[var(--t-accent)] bg-[var(--t-surface)] text-[var(--t-text)]"
                      : "border-[var(--t-border)] bg-transparent text-[var(--t-text-muted)] hover:bg-[var(--t-surface)]"
                  }`}
                >
                  <span>{s.name}</span>
                  {s.status === "same" && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Identical" />
                  )}
                  {s.status === "modified" && (
                    <span className="rounded bg-amber-500/20 px-1 text-[10px] text-amber-600 dark:text-amber-400">
                      {s.diffs}
                    </span>
                  )}
                  {s.status === "left-only" && (
                    <span className="rounded bg-red-500/20 px-1 text-[10px] text-red-500">L</span>
                  )}
                  {s.status === "right-only" && (
                    <span className="rounded bg-emerald-500/20 px-1 text-[10px] text-emerald-500">R</span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5">
                {(["split", "vertical"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLayout(l)}
                    className={`rounded px-2 py-0.5 text-[10px] font-medium capitalize ${
                      layout === l
                        ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                        : "text-[var(--t-text-muted)]"
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <select
                value={keyColIdx}
                onChange={(e) => {
                  setKeyColIdx(Number(e.target.value));
                  setPage(0);
                }}
                title="Match rows by key ID column instead of row position"
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[11px]"
              >
                <option value={-1}>Align: Row #</option>
                {Array.from({ length: Math.min(diffData?.maxCols ?? 0, 12) }).map((_, c) => (
                  <option key={c} value={c}>
                    Align: Key Col {colName(c)}
                  </option>
                ))}
              </select>

              <div
                className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5"
                title="Switch between inline character-level Data Diff and whole-cell highlight"
              >
                {(
                  [
                    { id: "data", label: "Data Diff" },
                    { id: "cell", label: "Cell Diff" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCellDiffMode(m.id)}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                      cellDiffMode === m.id
                        ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                        : "text-[var(--t-text-muted)]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setWordWrap((v) => !v)}
                className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                  wordWrap
                    ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                    : "border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text-muted)]"
                }`}
              >
                Wrap
              </button>

              <label className="flex cursor-pointer items-center gap-1">
                <input
                  type="checkbox"
                  checked={changedOnly}
                  onChange={(e) => {
                    setChangedOnly(e.target.checked);
                    setPage(0);
                  }}
                />
                <span>Diffs only</span>
              </label>

              <label className="flex cursor-pointer items-center gap-1">
                <input
                  type="checkbox"
                  checked={formatted}
                  onChange={(e) => setFormatted(e.target.checked)}
                />
                <span>Formatted</span>
              </label>

              <label className="flex cursor-pointer items-center gap-1">
                <input
                  type="checkbox"
                  checked={ignoreCase}
                  onChange={(e) => setIgnoreCase(e.target.checked)}
                />
                <span>Case</span>
              </label>

              <label className="flex items-center gap-1 font-mono">
                <span className="text-[var(--t-text-muted)]">Tol:</span>
                <input
                  type="number"
                  min={0}
                  step={0.001}
                  value={tolerance}
                  onChange={(e) => setTolerance(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-1.5 py-0.5 text-[11px] tabular-nums"
                />
              </label>

              <button
                type="button"
                onClick={exportCsv}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] hover:border-[var(--t-accent)]"
              >
                CSV
              </button>
              <button
                type="button"
                onClick={exportHtmlReport}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 font-mono text-[10px] hover:border-[var(--t-accent)]"
              >
                Report .html
              </button>
            </div>
          </div>

          {/* Synchronized Dual-Table Side-by-Side Workspace */}
          {pageRows.length === 0 ? (
            <div className="flex flex-1 items-center justify-center bg-[var(--t-surface)] font-mono text-xs text-emerald-600 dark:text-emerald-400">
              Sheet &ldquo;{activeSheet}&rdquo; is identical across both workbooks.
            </div>
          ) : (
            <div
              className={`flex min-h-0 flex-1 overflow-hidden ${
                layout === "vertical"
                  ? "flex-col divide-y-2 divide-[var(--t-border)]"
                  : "flex-row divide-x-2 divide-[var(--t-border)]"
              }`}
            >
              {renderTablePane("left")}
              {renderTablePane("right")}
            </div>
          )}

          {/* Cell Inspector + Stats + Pagination */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 font-mono text-[11px]">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              {inspectedRow ? (
                <>
                  <span className="font-bold text-[var(--t-accent)]">
                    {colName(inspectedCol)} (L{inspectedRow.leftRowNum ?? "—"} / R
                    {inspectedRow.rightRowNum ?? "—"})
                  </span>
                  <span className="max-w-[260px] truncate text-[var(--diff-del-text)]">
                    L: {inspectedRow.leftCells[inspectedCol] || "∅"}
                  </span>
                  <span className="max-w-[260px] truncate text-[var(--diff-add-text)]">
                    R: {inspectedRow.rightCells[inspectedCol] || "∅"}
                  </span>
                  {(() => {
                    const lWs = leftWb?.wb.Sheets[activeSheet];
                    const rWs = rightWb?.wb.Sheets[activeSheet];
                    const lAddr =
                      inspectedRow.leftRowNum !== null
                        ? XLSX.utils.encode_cell({ r: inspectedRow.leftRowNum - 1, c: inspectedCol })
                        : null;
                    const rAddr =
                      inspectedRow.rightRowNum !== null
                        ? XLSX.utils.encode_cell({ r: inspectedRow.rightRowNum - 1, c: inspectedCol })
                        : null;
                    const lf = lAddr ? (lWs?.[lAddr] as XLSX.CellObject | undefined)?.f : undefined;
                    const rf = rAddr ? (rWs?.[rAddr] as XLSX.CellObject | undefined)?.f : undefined;
                    if (!lf && !rf) return null;
                    const mismatch = (lf ?? "") !== (rf ?? "");
                    return (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          mismatch
                            ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                            : "bg-[var(--t-surface-3)] text-[var(--t-text-muted)]"
                        }`}
                      >
                        fx {mismatch ? "DIFF" : ""}: L={lf ? `=${lf}` : "val"} | R={rf ? `=${rf}` : "val"}
                      </span>
                    );
                  })()}
                </>
              ) : (
                <span className="text-[var(--t-text-muted)]">
                  Click a cell or use ↑↓←→ keys · Enter / double-click to edit
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-[10px] text-[var(--t-text-muted)]">
              {diffData && (
                <span>
                  {visibleRows.length} rows × {diffData.maxCols} cols · {diffData.changedCells} mod ·{" "}
                  {sheetOverview.length} sheets
                </span>
              )}
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span>
                    Page {safePage + 1}/{totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="text-sm font-semibold text-[var(--t-text)]">
            True Side-by-Side Spreadsheet Diff &amp; Editor
          </div>
          <p className="mt-1 max-w-md text-xs text-[var(--t-text-muted)]">
            Synchronized Left &amp; Right tables, arrow-key navigation, inline editing +{" "}
            <code>.xlsx</code> save, key-column row alignment, tolerance, and HTML report export.
          </p>
          <button
            type="button"
            onClick={loadSamples}
            className="mt-4 rounded-lg bg-[var(--t-accent)] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[var(--t-accent-hover)]"
          >
            Load Sample Requirements Diff
          </button>
        </div>
      )}
    </div>
  );
}
