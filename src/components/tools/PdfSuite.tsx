"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ToolGuideModal } from "@/components/tools/ToolGuideModal";
import {
  WATERMARK_CSS_COLORS,
  buildOutputPdf,
  createSamplePdfBytes,
  loadPdfIntoItems,
  parsePageRangeSelection,
  renderSinglePdfPageHighRes,
  type PdfPageItem,
  type PdfSource,
  type WatermarkConfig,
} from "@/lib/pdfEngine";

type InspectorTab = "organize" | "watermark";
type ThumbSize = "sm" | "md" | "lg";

const THUMB_GRID_CLS: Record<ThumbSize, string> = {
  sm: "grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6",
  md: "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5",
  lg: "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
};

const WM_PRESETS = ["CONFIDENTIAL", "DRAFT", "INTERNAL USE ONLY", "DO NOT DISTRIBUTE"];

function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function PdfSuite() {
  const [sources, setSources] = useState<Map<string, PdfSource>>(() => new Map());
  const [pages, setPages] = useState<PdfPageItem[]>([]);
  const [history, setHistory] = useState<PdfPageItem[][]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("organize");
  const [thumbSize, setThumbSize] = useState<ThumbSize>("md");
  const [rangeInput, setRangeInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [dragOverWorkspace, setDragOverWorkspace] = useState(false);
  const [dragPageIdx, setDragPageIdx] = useState<number | null>(null);
  const [dragTargetIdx, setDragTargetIdx] = useState<number | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  // Watermark live config
  const [watermark, setWatermark] = useState<WatermarkConfig>({
    enabled: false,
    text: "CONFIDENTIAL",
    color: "red",
    opacity: 0.28,
    angle: 35,
    fontSize: 42,
    position: "center",
  });

  // Preview-before-download modal state (rendered via local pdfjs canvas so it works everywhere, including embedded webviews)
  const [previewModal, setPreviewModal] = useState<{
    bytes: Uint8Array;
    filename: string;
    pageCount: number;
    pageImages: string[];
  } | null>(null);

  // High-res cached preview for the currently focused page in the right inspector
  const [highResPreview, setHighResPreview] = useState<{ key: string; url: string } | null>(null);
  const previewCacheRef = useRef<Map<string, string>>(new Map());

  const fileInputRef = useRef<HTMLInputElement>(null);

  const closePreview = useCallback(() => {
    setPreviewModal(null);
  }, []);

  const pushHistory = useCallback(() => {
    setHistory((prev) => [...prev.slice(-19), pages]);
  }, [pages]);

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setPages(last);
      return prev.slice(0, -1);
    });
  }, []);

  // Keyboard Undo (Ctrl+Z) & Escape to close preview modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      if (e.key === "Escape" && previewModal) {
        closePreview();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !isInput && history.length > 0) {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewModal, closePreview, history.length, undo]);

  const ingestFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).filter(
      (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name)
    );
    if (list.length === 0) {
      setError("Please select one or more valid .pdf files.");
      return;
    }
    setBusy(true);
    setBusyLabel(`Rendering thumbnails for ${list.length} PDF(s)…`);
    setError(null);
    setStatus(null);
    try {
      const nextSources = new Map(sources);
      const addedItems: PdfPageItem[] = [];
      for (const file of list) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const { source, items } = await loadPdfIntoItems(bytes, file.name);
        nextSources.set(source.id, source);
        addedItems.push(...items);
      }
      if (pages.length > 0) pushHistory();
      setSources(nextSources);
      setPages((prev) => [...prev, ...addedItems]);
      if (!focusedId && addedItems[0]) setFocusedId(addedItems[0].id);
      setStatus(`Added ${addedItems.length} page(s) from ${list.length} PDF(s) locally.`);
    } catch {
      setError("Could not open PDF. Make sure the file is valid and not password-protected.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const loadSample = async () => {
    setBusy(true);
    setBusyLabel("Generating 4-page sample PDF locally…");
    setError(null);
    setStatus(null);
    try {
      const bytes = await createSamplePdfBytes();
      const { source, items } = await loadPdfIntoItems(bytes, "FWS-SOI3-Sample.pdf");
      setSources(new Map([[source.id, source]]));
      setPages(items);
      setHistory([]);
      setSelectedIds(new Set());
      setFocusedId(items[0]?.id ?? null);
      setStatus("Loaded 4-page sample avionics PDF locally.");
    } catch {
      setError("Failed to generate sample PDF.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const toggleSelect = (id: string) => {
    setFocusedId(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(pages.map((p) => p.id)));
  const clearSelection = () => setSelectedIds(new Set());
  const selectOdd = () =>
    setSelectedIds(new Set(pages.filter((_, i) => i % 2 === 0).map((p) => p.id)));
  const selectEven = () =>
    setSelectedIds(new Set(pages.filter((_, i) => i % 2 === 1).map((p) => p.id)));
  const invertSelection = () =>
    setSelectedIds((prev) => new Set(pages.filter((p) => !prev.has(p.id)).map((p) => p.id)));

  const applyRangeSelect = () => {
    const idxs = parsePageRangeSelection(rangeInput, pages.length);
    if (idxs.size === 0) {
      setError(`Enter valid page numbers (1–${pages.length}), e.g. 1-2, 4.`);
      return;
    }
    setError(null);
    const next = new Set<string>();
    idxs.forEach((i) => {
      if (pages[i]) next.add(pages[i].id);
    });
    setSelectedIds(next);
    const first = Array.from(idxs)[0];
    if (pages[first]) setFocusedId(pages[first].id);
  };

  const rotatePage = (id: string, delta: 90 | -90) => {
    pushHistory();
    setPages((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p
      )
    );
  };

  const rotateSelected = (delta: 90 | -90) => {
    if (selectedIds.size === 0) return;
    pushHistory();
    setPages((prev) =>
      prev.map((p) =>
        selectedIds.has(p.id) ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p
      )
    );
  };

  const duplicatePage = (idx: number) => {
    pushHistory();
    const target = pages[idx];
    if (!target) return;
    const copy: PdfPageItem = {
      ...target,
      id: `${target.sourceId}-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setPages((prev) => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
  };

  const deletePage = (id: string) => {
    pushHistory();
    setPages((prev) => prev.filter((p) => p.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (focusedId === id) setFocusedId(null);
  };

  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    pushHistory();
    setPages((prev) => prev.filter((p) => !selectedIds.has(p.id)));
    setSelectedIds(new Set());
    setFocusedId(null);
  };

  const movePage = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= pages.length) return;
    pushHistory();
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const buildAndAct = async (action: "preview" | "download", onlySelected: boolean) => {
    const targetPages = onlySelected
      ? pages.filter((p) => selectedIds.has(p.id))
      : pages;
    if (targetPages.length === 0) {
      setError(onlySelected ? "Select at least one page to extract." : "Add a PDF first.");
      return;
    }
    setBusy(true);
    setBusyLabel("Building output PDF locally…");
    setError(null);
    try {
      const outBytes = await buildOutputPdf(sources, targetPages, watermark);
      const filename = onlySelected
        ? "yensea-extracted.pdf"
        : watermark.enabled
          ? "yensea-watermarked.pdf"
          : "yensea-organized.pdf";

      if (action === "download") {
        triggerPdfDownload(outBytes, filename);
        setStatus(`Downloaded ${filename} (${targetPages.length} pages, ${(outBytes.length / 1024).toFixed(0)} KB).`);
      } else {
        // Re-render actual compiled PDF bytes at crisp PNG resolution (1100px wide * DPR) so text is razor-sharp
        const rendered = await loadPdfIntoItems(outBytes, filename, {
          targetWidth: 1100,
          format: "png",
        });
        setPreviewModal({
          bytes: outBytes,
          filename,
          pageCount: targetPages.length,
          pageImages: rendered.items.map((it) => it.thumbUrl),
        });
      }
    } catch {
      setError("Failed to build output PDF.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const focusedPage = useMemo(
    () => pages.find((p) => p.id === focusedId) ?? pages[0] ?? null,
    [pages, focusedId]
  );

  // Lazy-render a razor-sharp PNG for the focused page in the Right Inspector
  useEffect(() => {
    if (!focusedPage) return;
    const key = `${focusedPage.sourceId}:${focusedPage.sourcePageIndex}`;
    const cached = previewCacheRef.current.get(key);
    if (cached) {
      setHighResPreview({ key, url: cached });
      return;
    }
    const src = sources.get(focusedPage.sourceId);
    if (!src) return;
    let cancelled = false;
    void renderSinglePdfPageHighRes(src.bytes, focusedPage.sourcePageIndex, 900)
      .then((url) => {
        if (cancelled) return;
        previewCacheRef.current.set(key, url);
        setHighResPreview({ key, url });
      })
      .catch(() => {
        // Fall back silently to thumbnail URL
      });
    return () => {
      cancelled = true;
    };
  }, [focusedPage, sources]);

  const focusedHighResUrl =
    focusedPage && highResPreview?.key === `${focusedPage.sourceId}:${focusedPage.sourcePageIndex}`
      ? highResPreview.url
      : focusedPage?.thumbUrl;

  const focusedPageNumber = focusedPage
    ? pages.findIndex((p) => p.id === focusedPage.id) + 1
    : 0;

  const renderWatermarkOverlay = (scaleFactor: number) => {
    if (!watermark.enabled || !watermark.text.trim()) return null;
    const posCls =
      watermark.position === "top"
        ? "items-start pt-4"
        : watermark.position === "bottom"
          ? "items-end pb-4"
          : "items-center";
    return (
      <div
        className={`pointer-events-none absolute inset-0 flex justify-center overflow-hidden ${posCls}`}
      >
        <span
          style={{
            color: WATERMARK_CSS_COLORS[watermark.color],
            opacity: watermark.opacity,
            fontSize: `${Math.max(8, watermark.fontSize * scaleFactor)}px`,
            transform:
              watermark.position === "center" ? `rotate(${-watermark.angle}deg)` : "none",
          }}
          className="select-none whitespace-nowrap font-sans font-extrabold tracking-wide"
        >
          {watermark.text}
        </span>
      </div>
    );
  };

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragOverWorkspace(true);
        }
      }}
      onDragLeave={() => setDragOverWorkspace(false)}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault();
          setDragOverWorkspace(false);
          void ingestFiles(e.dataTransfer.files);
        }
      }}
      className={`flex h-[calc(100vh-44px)] flex-col overflow-hidden bg-[var(--t-bg)] ${
        dragOverWorkspace ? "ring-2 ring-inset ring-[var(--t-accent)]" : ""
      }`}
    >
      {/* Hidden multi-file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void ingestFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* TOP ADOBE-STYLE TOOLBAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md bg-[var(--t-accent)] px-3 py-1 font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-50"
          >
            + Add PDFs
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void loadSample()}
            className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--t-text)] hover:border-[var(--t-accent)]"
          >
            Sample PDF
          </button>

          {pages.length > 0 && (
            <>
              <div className="mx-1 h-4 w-px bg-[var(--t-border)]" />
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={selectAll}
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[11px] hover:border-[var(--t-accent)]"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={selectOdd}
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[11px] hover:border-[var(--t-accent)]"
                >
                  Odd
                </button>
                <button
                  type="button"
                  onClick={selectEven}
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[11px] hover:border-[var(--t-accent)]"
                >
                  Even
                </button>
                <button
                  type="button"
                  onClick={invertSelection}
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[11px] hover:border-[var(--t-accent)]"
                >
                  Invert
                </button>
                {selectedIds.size > 0 && (
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="rounded border border-[var(--t-border)] px-2 py-0.5 text-[11px] text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="hidden items-center rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 sm:inline-flex">
                {(["sm", "md", "lg"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setThumbSize(sz)}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                      thumbSize === sz
                        ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                        : "text-[var(--t-text-muted)]"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {pages.length > 0 && (
            <>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={undo}
                  title="Undo last action (Ctrl+Z)"
                  className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 font-mono text-[11px] hover:border-[var(--t-accent)]"
                >
                  ↶ Undo
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => void buildAndAct("preview", false)}
                className="rounded-md border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--t-accent)] hover:brightness-95 disabled:opacity-50"
              >
                Preview Final PDF
              </button>

              {selectedIds.size > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void buildAndAct("download", true)}
                  className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1 font-mono text-[11px] font-medium hover:border-[var(--t-accent)] disabled:opacity-50"
                >
                  Extract ({selectedIds.size})
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => void buildAndAct("download", false)}
                className="rounded-md bg-emerald-600 px-3 py-1 font-mono text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                Download PDF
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

      {/* Inline Feedback Banner */}
      {(error || status || busy) && (
        <div
          className={`flex shrink-0 items-center justify-between border-b px-4 py-1.5 font-mono text-[11px] ${
            error
              ? "border-red-500/30 bg-red-500/10 text-red-500"
              : busy
                ? "border-[var(--t-border)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          }`}
        >
          <span>{error ?? (busy ? busyLabel : status)}</span>
          {!busy && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStatus(null);
              }}
              className="ml-4 opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {/* MAIN WORKSPACE */}
      {pages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] text-red-500 shadow-xs">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <path d="M9 15h6M9 11h2" />
            </svg>
          </div>
          <h1 className="text-lg font-bold text-[var(--t-text)]">Adobe-Style PDF Privacy Suite</h1>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--t-text-muted)]">
            Drop one or more PDFs here to visually organize pages, drag to reorder, rotate,
            duplicate, extract, apply live confidential watermarks, and{" "}
            <strong className="text-[var(--t-text)]">preview the final PDF</strong> before
            downloading. 100% local in browser memory.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-[var(--t-accent)] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[var(--t-accent-hover)]"
            >
              + Open PDF Files
            </button>
            <button
              type="button"
              onClick={() => void loadSample()}
              className="rounded-lg border border-[var(--t-border)] bg-[var(--t-surface)] px-4 py-2 font-mono text-xs font-medium text-[var(--t-text)] hover:border-[var(--t-accent)]"
            >
              Load 4-Page Sample PDF
            </button>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* LEFT / CENTER: VISUAL PAGE THUMBNAIL GRID */}
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-5">
            <div className={`grid gap-4 ${THUMB_GRID_CLS[thumbSize]}`}>
              {pages.map((page, idx) => {
                const isSelected = selectedIds.has(page.id);
                const isFocused = focusedPage?.id === page.id;
                const isDropTarget = dragTargetIdx === idx && dragPageIdx !== idx;

                return (
                  <div
                    key={page.id}
                    draggable
                    onDragStart={() => setDragPageIdx(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragTargetIdx(idx);
                    }}
                    onDragLeave={() => setDragTargetIdx(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragPageIdx !== null) movePage(dragPageIdx, idx);
                      setDragPageIdx(null);
                      setDragTargetIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragPageIdx(null);
                      setDragTargetIdx(null);
                    }}
                    onClick={() => toggleSelect(page.id)}
                    className={`group relative flex cursor-pointer flex-col rounded-xl border bg-[var(--t-surface)] p-2 transition-all ${
                      isDropTarget
                        ? "border-2 border-dashed border-[var(--t-accent)]"
                        : isSelected
                          ? "border-[var(--t-accent)] ring-2 ring-[var(--t-accent)]/30"
                          : isFocused
                            ? "border-[var(--t-accent)]/60"
                            : "border-[var(--t-border)] hover:border-[var(--t-text-faint)]"
                    }`}
                  >
                    {/* Top overlay: selection checkbox + page badge */}
                    <div className="mb-1.5 flex items-center justify-between text-[10px]">
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded border font-bold ${
                          isSelected
                            ? "border-[var(--t-accent)] bg-[var(--t-accent)] text-white"
                            : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-transparent group-hover:border-[var(--t-accent)]"
                        }`}
                      >
                        ✓
                      </span>
                      <span className="truncate font-mono text-[var(--t-text-faint)]">
                        {page.rotation > 0 ? `${page.rotation}° · ` : ""}P{idx + 1}
                      </span>
                    </div>

                    {/* Thumbnail canvas image + live watermark overlay */}
                    <div className="relative flex aspect-[1/1.414] w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--t-border-subtle)] bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={page.thumbUrl}
                        alt={`Page ${idx + 1} of ${page.sourceName}`}
                        style={{
                          transform:
                            page.rotation % 180 !== 0
                              ? `rotate(${page.rotation}deg) scale(0.7)`
                              : `rotate(${page.rotation}deg)`,
                        }}
                        className="max-h-full max-w-full object-contain transition-transform duration-150"
                      />
                      {renderWatermarkOverlay(0.28)}
                    </div>

                    {/* Source name + Quick Per-Page Actions */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2 flex items-center justify-between gap-1"
                    >
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => movePage(idx, idx - 1)}
                          disabled={idx === 0}
                          title="Move left"
                          className="rounded px-1 py-0.5 text-[11px] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-2)] disabled:opacity-25"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          onClick={() => movePage(idx, idx + 1)}
                          disabled={idx === pages.length - 1}
                          title="Move right"
                          className="rounded px-1 py-0.5 text-[11px] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-2)] disabled:opacity-25"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          onClick={() => rotatePage(page.id, 90)}
                          title="Rotate 90° clockwise"
                          className="rounded px-1 py-0.5 text-[11px] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-2)]"
                        >
                          ↻
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicatePage(idx)}
                          title="Duplicate page"
                          className="rounded px-1 py-0.5 text-[11px] text-[var(--t-text-muted)] hover:bg-[var(--t-surface-2)]"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => deletePage(page.id)}
                        title="Delete page"
                        className="rounded px-1 py-0.5 text-[11px] text-red-500 hover:bg-red-500/10"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT INSPECTOR SIDEBAR: LIVE PREVIEW + CONTROLS */}
          <aside className="hidden w-[310px] shrink-0 flex-col border-l border-[var(--t-border)] bg-[var(--t-surface)] md:flex">
            {/* Live Page Preview */}
            <div className="border-b border-[var(--t-border)] p-3">
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-[var(--t-text-faint)]">
                <span>LIVE PREVIEW {focusedPage ? `· P${focusedPageNumber}` : ""}</span>
                {focusedPage && (
                  <span className="max-w-[160px] truncate">{focusedPage.sourceName}</span>
                )}
              </div>
              {focusedPage && (
                <div className="relative mx-auto flex h-[230px] w-full items-center justify-center overflow-hidden rounded-lg border border-[var(--t-border)] bg-white p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={focusedHighResUrl}
                    alt={`Live preview of page ${focusedPageNumber}`}
                    style={{
                      transform:
                        focusedPage.rotation % 180 !== 0
                          ? `rotate(${focusedPage.rotation}deg) scale(0.7)`
                          : `rotate(${focusedPage.rotation}deg)`,
                    }}
                    className="max-h-full max-w-full object-contain transition-transform duration-150"
                  />
                  {renderWatermarkOverlay(0.45)}
                </div>
              )}
            </div>

            {/* Inspector Tabs */}
            <div className="flex border-b border-[var(--t-border)] bg-[var(--t-surface-2)] text-xs">
              {(["organize", "watermark"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setInspectorTab(t)}
                  className={`flex-1 py-2 font-mono text-[11px] font-semibold capitalize ${
                    inspectorTab === t
                      ? "border-b-2 border-[var(--t-accent)] bg-[var(--t-surface)] text-[var(--t-accent)]"
                      : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Inspector Content */}
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3.5 text-xs">
              {inspectorTab === "organize" ? (
                <>
                  <div>
                    <label className="mb-1.5 block font-mono text-[10px] font-semibold uppercase text-[var(--t-text-faint)]">
                      Select by Page Range
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={rangeInput}
                        onChange={(e) => setRangeInput(e.target.value)}
                        placeholder={`e.g. 1-2, ${Math.min(4, pages.length)}`}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") applyRangeSelect();
                        }}
                        className="min-w-0 flex-1 rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={applyRangeSelect}
                        className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 font-mono text-[11px] hover:border-[var(--t-accent)]"
                      >
                        Select
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] font-semibold uppercase text-[var(--t-text-faint)]">
                      Selected Actions ({selectedIds.size})
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={selectedIds.size === 0}
                        onClick={() => rotateSelected(-90)}
                        className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 text-[11px] hover:border-[var(--t-accent)] disabled:opacity-40"
                      >
                        ↺ Rotate -90°
                      </button>
                      <button
                        type="button"
                        disabled={selectedIds.size === 0}
                        onClick={() => rotateSelected(90)}
                        className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 text-[11px] hover:border-[var(--t-accent)] disabled:opacity-40"
                      >
                        ↻ Rotate +90°
                      </button>
                      <button
                        type="button"
                        disabled={selectedIds.size === 0}
                        onClick={() => void buildAndAct("preview", true)}
                        className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 text-[11px] hover:border-[var(--t-accent)] disabled:opacity-40"
                      >
                        Preview Selected
                      </button>
                      <button
                        type="button"
                        disabled={selectedIds.size === 0}
                        onClick={deleteSelected}
                        className="rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-500 hover:bg-red-500/20 disabled:opacity-40"
                      >
                        Delete Selected
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3.5">
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-2">
                    <span className="font-semibold">Enable Watermark</span>
                    <input
                      type="checkbox"
                      checked={watermark.enabled}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, enabled: e.target.checked }))
                      }
                    />
                  </label>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[var(--t-text-faint)]">
                      Text
                    </label>
                    <input
                      type="text"
                      value={watermark.text}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, text: e.target.value, enabled: true }))
                      }
                      className="w-full rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 font-mono text-xs"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {WM_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setWatermark((w) => ({ ...w, text: preset, enabled: true }))
                          }
                          className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)]"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[var(--t-text-faint)]">
                      Color
                    </label>
                    <div className="flex gap-2">
                      {(["red", "slate", "blue", "black"] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setWatermark((w) => ({ ...w, color: c, enabled: true }))}
                          style={{ backgroundColor: WATERMARK_CSS_COLORS[c] }}
                          aria-label={`Watermark color ${c}`}
                          className={`h-6 w-6 rounded-full border-2 ${
                            watermark.color === c ? "border-[var(--t-accent)] scale-110" : "border-white/70"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between font-mono text-[10px] text-[var(--t-text-faint)]">
                      <span>OPACITY</span>
                      <span>{Math.round(watermark.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.08}
                      max={0.6}
                      step={0.02}
                      value={watermark.opacity}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, opacity: Number(e.target.value), enabled: true }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between font-mono text-[10px] text-[var(--t-text-faint)]">
                      <span>FONT SIZE</span>
                      <span>{watermark.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={16}
                      max={64}
                      step={2}
                      value={watermark.fontSize}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, fontSize: Number(e.target.value), enabled: true }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between font-mono text-[10px] text-[var(--t-text-faint)]">
                      <span>ANGLE</span>
                      <span>{watermark.angle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-45}
                      max={45}
                      step={5}
                      value={watermark.angle}
                      onChange={(e) =>
                        setWatermark((w) => ({ ...w, angle: Number(e.target.value), enabled: true }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[var(--t-text-faint)]">
                      Position
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {(["top", "center", "bottom"] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() =>
                            setWatermark((w) => ({ ...w, position: pos, enabled: true }))
                          }
                          className={`rounded border py-1 font-mono text-[10px] capitalize ${
                            watermark.position === pos
                              ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                              : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-[var(--t-text-muted)]"
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* REAL PREVIEW-BEFORE-DOWNLOAD MODAL */}
      {previewModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-4 py-2.5 text-xs">
              <div className="font-mono">
                <span className="font-bold text-[var(--t-text)]">Preview Before Download</span>
                <span className="ml-2 text-[var(--t-text-muted)]">
                  {previewModal.filename} · {previewModal.pageCount} page(s) ·{" "}
                  {(previewModal.bytes.length / 1024).toFixed(0)} KB
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => triggerPdfDownload(previewModal.bytes, previewModal.filename)}
                  className="rounded-md bg-emerald-600 px-3 py-1.5 font-mono text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Download Now
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-1.5 font-mono text-xs hover:border-[var(--t-accent)]"
                >
                  Close (Esc)
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--t-bg)] p-6">
              <div className="mx-auto flex max-w-2xl flex-col items-center gap-6">
                {previewModal.pageImages.map((src, i) => (
                  <div key={i} className="w-full">
                    <div className="mb-1.5 text-center font-mono text-[10px] text-[var(--t-text-faint)]">
                      FINAL OUTPUT · PAGE {i + 1} OF {previewModal.pageCount}
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Final PDF preview page ${i + 1}`}
                      className="mx-auto w-full rounded-lg border border-[var(--t-border)] bg-white shadow-lg"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ToolGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="PDF Privacy Suite Guide"
        subtitle="Merge, split, reorder, rotate, watermark, and preview PDFs 100% locally in browser RAM."
        overviewColumns={["Feature", "What it does", "Notes"]}
        overviewRows={[
          {
            label: "Merge & Organize",
            description: "Drop multiple PDFs together, drag thumbnails to reorder, rotate (±90°), duplicate, or delete individual pages.",
            detail: "Thumbnails render locally via pdf.js Web Worker.",
          },
          {
            label: "Selection & Ranges",
            description: "Use All, Odd, Even, Invert, or page range syntax (e.g. 1-3, 5) to batch-rotate, delete, or extract pages.",
            detail: "Extract exports only the currently selected pages.",
          },
          {
            label: "Live Watermark",
            description: "Add configurable text watermarks (color, opacity, angle, font size, position) with instant preview on every page.",
            detail: "Stamped directly into the exported PDF using pdf-lib.",
          },
          {
            label: "Preview Before Download",
            description: "Compiles the real output PDF bytes in RAM and renders lossless PNG previews before you save.",
            detail: "Verifies exact rotation, page order, and watermark placement.",
          },
          {
            label: "Undo History",
            description: "Tracks up to 20 page-organization actions (reorder, rotate, duplicate, delete, merge).",
            detail: "Press Ctrl+Z or click ↶ Undo.",
          },
        ]}
        howToSteps={[
          "Click + Add PDFs, drag PDF files onto the workspace, or click Sample PDF to test immediately with a 4-page avionics document.",
          "Drag page cards to reorder them, click thumbnails to select pages, or use Odd / Even / Range selection in the toolbar.",
          "Switch the right inspector to Watermark to configure confidential stamps and verify placement on the high-resolution page preview.",
          "Click Preview Final PDF to inspect the exact compiled pages, then click Download PDF or Extract (N).",
        ]}
        shortcuts={[
          { keys: "Ctrl+Z", action: "Undo last page organization action" },
          { keys: "Esc", action: "Close preview or guide modal" },
        ]}
        limitations={[
          "Does not edit existing PDF body text, run OCR on scanned pages, or add/remove digital cryptographic signatures.",
          "Password-protected or encrypted PDFs cannot be decrypted or modified — unlock them first in a trusted local viewer.",
          "Large PDFs (hundreds of high-DPI pages) consume browser RAM during rendering and export; split huge jobs into smaller batches.",
          "Saving always downloads a new copy — your original source PDF on disk is never overwritten.",
        ]}
        tip="Always use Preview Final PDF before sharing confidential documents to verify page rotation, order, and watermark legibility."
      />

      {/* STATUS BAR */}
      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 font-mono text-[10px] text-[var(--t-text-muted)]">
        <div className="flex items-center gap-3">
          <span>{pages.length} page(s)</span>
          <span>·</span>
          <span>{selectedIds.size} selected</span>
          <span>·</span>
          <span>{sources.size} source file(s)</span>
          {watermark.enabled && (
            <>
              <span>·</span>
              <span className="text-[var(--t-accent)]">Watermark ON</span>
            </>
          )}
        </div>
        <div className="hidden sm:block">
          Drag thumbnails to reorder · Ctrl+Z undo · 100% local in browser RAM
        </div>
      </footer>
    </div>
  );
}
