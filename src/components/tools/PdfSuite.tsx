"use client";

import { useState } from "react";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

type PdfMode = "merge" | "split" | "watermark";

interface LoadedPdf {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  bytes: ArrayBuffer;
}

function downloadBlob(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parsePageRanges(input: string, maxPage: number): number[] {
  const pages = new Set<number>();
  const parts = input.split(",").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-").map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start) {
        for (let p = start; p <= Math.min(end, maxPage); p++) {
          pages.add(p - 1);
        }
      }
    } else {
      const p = Number(part);
      if (Number.isInteger(p) && p >= 1 && p <= maxPage) {
        pages.add(p - 1);
      }
    }
  }
  return Array.from(pages).sort((a, b) => a - b);
}

export function PdfSuite() {
  const [mode, setMode] = useState<PdfMode>("merge");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<LoadedPdf[]>([]);

  // Split state
  const [splitFile, setSplitFile] = useState<LoadedPdf | null>(null);
  const [pageRange, setPageRange] = useState("1-3");

  // Watermark state
  const [wmFile, setWmFile] = useState<LoadedPdf | null>(null);
  const [wmText, setWmText] = useState("CONFIDENTIAL — INTERNAL USE ONLY");
  const [wmOpacity, setWmOpacity] = useState(0.22);
  const [wmColor, setWmColor] = useState<"red" | "slate" | "blue">("red");

  const readPdfFile = async (file: File): Promise<LoadedPdf> => {
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    return {
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      size: file.size,
      pageCount: doc.getPageCount(),
      bytes,
    };
  };

  const handleMergeUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    setStatus(null);
    try {
      const loaded = await Promise.all(Array.from(files).map(readPdfFile));
      setMergeFiles((prev) => [...prev, ...loaded]);
    } catch {
      setError("Could not read one or more PDFs (ensure they are valid, unencrypted PDF files).");
    }
  };

  const moveMergeFile = (index: number, delta: -1 | 1) => {
    setMergeFiles((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const runMerge = async () => {
    if (mergeFiles.length < 2) {
      setError("Add at least 2 PDF files to merge.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const merged = await PDFDocument.create();
      for (const item of mergeFiles) {
        const src = await PDFDocument.load(item.bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const out = await merged.save();
      downloadBlob(out, "yensea-merged.pdf");
      setStatus(`Merged ${mergeFiles.length} PDFs (${merged.getPageCount()} pages total) locally.`);
    } catch {
      setError("Failed to merge PDFs.");
    } finally {
      setBusy(false);
    }
  };

  const handleSingleUpload = async (
    files: FileList | null,
    setter: (pdf: LoadedPdf | null) => void
  ) => {
    if (!files?.[0]) return;
    setError(null);
    setStatus(null);
    try {
      const loaded = await readPdfFile(files[0]);
      setter(loaded);
      if (setter === setSplitFile) {
        setPageRange(loaded.pageCount > 1 ? `1-${Math.min(3, loaded.pageCount)}` : "1");
      }
    } catch {
      setError("Could not read PDF (ensure it is a valid, unencrypted PDF).");
    }
  };

  const runSplit = async () => {
    if (!splitFile) return;
    const indices = parsePageRanges(pageRange, splitFile.pageCount);
    if (!indices.length) {
      setError(`Enter valid page numbers between 1 and ${splitFile.pageCount} (e.g. 1-3, 5).`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const src = await PDFDocument.load(splitFile.bytes);
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(src, indices);
      copied.forEach((p) => outDoc.addPage(p));
      const out = await outDoc.save();
      const base = splitFile.name.replace(/\.pdf$/i, "");
      downloadBlob(out, `${base}-extracted.pdf`);
      setStatus(`Extracted ${indices.length} page(s) locally.`);
    } catch {
      setError("Failed to extract pages.");
    } finally {
      setBusy(false);
    }
  };

  const runWatermark = async () => {
    if (!wmFile || !wmText.trim()) {
      setError("Select a PDF and enter watermark text.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const doc = await PDFDocument.load(wmFile.bytes);
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const color =
        wmColor === "red"
          ? rgb(0.82, 0.16, 0.16)
          : wmColor === "blue"
            ? rgb(0.08, 0.42, 0.78)
            : rgb(0.35, 0.42, 0.5);

      for (const page of doc.getPages()) {
        const { width, height } = page.getSize();
        const fontSize = Math.max(18, Math.min(44, width / Math.max(10, wmText.length * 0.65)));
        const textWidth = font.widthOfTextAtSize(wmText, fontSize);
        page.drawText(wmText, {
          x: Math.max(24, (width - textWidth * 0.7) / 2),
          y: height * 0.38,
          size: fontSize,
          font,
          color,
          opacity: wmOpacity,
          rotate: degrees(38),
        });
      }
      const out = await doc.save();
      const base = wmFile.name.replace(/\.pdf$/i, "");
      downloadBlob(out, `${base}-watermarked.pdf`);
      setStatus(`Watermarked ${doc.getPageCount()} page(s) locally.`);
    } catch {
      setError("Failed to watermark PDF.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "merge", label: "Merge & Reorder" },
            { id: "split", label: "Split / Extract Pages" },
            { id: "watermark", label: "Confidential Watermark" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setError(null);
              setStatus(null);
            }}
            className={`rounded-lg border px-4 py-2 font-mono text-xs font-semibold transition-colors ${
              mode === tab.id
                ? "border-[var(--accent)] bg-[var(--accent)] text-white dark:text-[#0b0f17]"
                : "border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          {error}
        </div>
      )}
      {status && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
          {status}
        </div>
      )}

      {/* MERGE */}
      {mode === "merge" && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              Select PDF files to merge (processed locally in memory)
            </label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={(e) => void handleMergeUpload(e.target.files)}
              className="block w-full cursor-pointer rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg-primary)] p-4 text-sm text-[var(--text-secondary)] file:mr-4 file:rounded-md file:border-0 file:bg-[var(--accent)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white dark:file:text-[#0b0f17]"
            />
          </div>

          {mergeFiles.length > 0 && (
            <div className="space-y-2">
              {mergeFiles.map((f, idx) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] px-4 py-2.5 text-sm"
                >
                  <div>
                    <span className="mr-2 font-mono text-xs text-[var(--accent)]">#{idx + 1}</span>
                    <span className="font-medium">{f.name}</span>
                    <span className="ml-2 font-mono text-xs text-[var(--text-secondary)]">
                      ({f.pageCount} pages · {(f.size / 1024).toFixed(0)} KB)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveMergeFile(idx, -1)}
                      disabled={idx === 0}
                      className="rounded border border-[var(--border)] px-2 py-1 text-xs disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveMergeFile(idx, 1)}
                      disabled={idx === mergeFiles.length - 1}
                      className="rounded border border-[var(--border)] px-2 py-1 text-xs disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => setMergeFiles((p) => p.filter((x) => x.id !== f.id))}
                      className="rounded border border-red-500/30 px-2 py-1 text-xs text-red-500"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || mergeFiles.length < 2}
              onClick={() => void runMerge()}
              className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 dark:text-[#0b0f17]"
            >
              {busy ? "Merging..." : "Merge & Download PDF"}
            </button>
            {mergeFiles.length > 0 && (
              <button
                type="button"
                onClick={() => setMergeFiles([])}
                className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm text-[var(--text-secondary)]"
              >
                Clear All
              </button>
            )}
          </div>
        </div>
      )}

      {/* SPLIT */}
      {mode === "split" && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-semibold">Select a PDF to extract pages</label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => void handleSingleUpload(e.target.files, setSplitFile)}
              className="block w-full cursor-pointer rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg-primary)] p-4 text-sm text-[var(--text-secondary)] file:mr-4 file:rounded-md file:border-0 file:bg-[var(--accent)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white dark:file:text-[#0b0f17]"
            />
          </div>

          {splitFile && (
            <div className="space-y-4">
              <div className="font-mono text-xs text-[var(--text-secondary)]">
                Loaded: <strong className="text-[var(--text-primary)]">{splitFile.name}</strong> (
                {splitFile.pageCount} pages)
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Pages to extract (e.g. <code>1-3, 5, 8-10</code>)
                </label>
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-3.5 py-2 font-mono text-sm"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runSplit()}
                className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 dark:text-[#0b0f17]"
              >
                {busy ? "Extracting..." : "Extract & Download PDF"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* WATERMARK */}
      {mode === "watermark" && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-semibold">Select a PDF to watermark</label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => void handleSingleUpload(e.target.files, setWmFile)}
              className="block w-full cursor-pointer rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg-primary)] p-4 text-sm text-[var(--text-secondary)] file:mr-4 file:rounded-md file:border-0 file:bg-[var(--accent)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white dark:file:text-[#0b0f17]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium">Watermark Text</label>
              <input
                type="text"
                value={wmText}
                onChange={(e) => setWmText(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-3.5 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Color &amp; Opacity</label>
              <div className="flex gap-2">
                <select
                  value={wmColor}
                  onChange={(e) => setWmColor(e.target.value as "red" | "slate" | "blue")}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-3 py-2 text-sm"
                >
                  <option value="red">Red</option>
                  <option value="slate">Slate</option>
                  <option value="blue">Blue</option>
                </select>
                <input
                  type="number"
                  min={0.08}
                  max={0.6}
                  step={0.05}
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                  className="w-20 rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-2.5 py-2 font-mono text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !wmFile}
            onClick={() => void runWatermark()}
            className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-40 dark:text-[#0b0f17]"
          >
            {busy ? "Applying..." : "Watermark & Download PDF"}
          </button>
        </div>
      )}
    </div>
  );
}
