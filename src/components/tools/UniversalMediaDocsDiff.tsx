"use client";

import { useEffect, useRef, useState } from "react";
import JSZip from "jszip";

type ImageViewMode = "side-by-side" | "onion" | "swipe" | "pixel";

interface LoadedMedia {
  name: string;
  url: string;
}

interface UniversalDocsDiffProps {
  onOpenExtractedTextInDiff: (payload: {
    leftName: string;
    rightName: string;
    leftText: string;
    rightText: string;
  }) => void;
}

function makeSampleSvgDataUrl(version: 1 | 2): string {
  const statusColor = version === 1 ? "#f59e0b" : "#10b981";
  const statusText = version === 1 ? "REVIEW" : "APPROVED";
  const margin = version === 1 ? "14.2%" : "18.7%";
  const extraDot = version === 2 ? `<circle cx="420" cy="110" r="14" fill="#2563eb"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="300" viewBox="0 0 520 300">
    <rect width="520" height="300" rx="14" fill="#0f172a"/>
    <rect x="24" y="24" width="472" height="54" rx="8" fill="#1e293b"/>
    <text x="42" y="58" fill="#e2e8f0" font-family="monospace" font-size="20" font-weight="bold">FWS TELEMETRY v${version}</text>
    <rect x="360" y="37" width="118" height="28" rx="6" fill="${statusColor}"/>
    <text x="419" y="56" text-anchor="middle" fill="#0f172a" font-family="monospace" font-size="13" font-weight="bold">${statusText}</text>
    <rect x="24" y="96" width="230" height="176" rx="10" fill="#1e293b"/>
    <text x="42" y="130" fill="#94a3b8" font-family="monospace" font-size="12">TIMING MARGIN</text>
    <text x="42" y="176" fill="${statusColor}" font-family="monospace" font-size="40" font-weight="bold">${margin}</text>
    <rect x="42" y="206" width="190" height="10" rx="5" fill="#334155"/>
    <rect x="42" y="206" width="${version === 1 ? 112 : 156}" height="10" rx="5" fill="${statusColor}"/>
    <rect x="272" y="96" width="224" height="176" rx="10" fill="#1e293b"/>
    <text x="290" y="130" fill="#94a3b8" font-family="monospace" font-size="12">SOI-3 STATUS</text>
    <circle cx="320" cy="186" r="24" fill="#10b981"/>
    <text x="360" y="192" fill="#e2e8f0" font-family="monospace" font-size="18" font-weight="bold">PASS</text>
    ${extraDot}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Extracts text and tracked changes (w:ins / w:del) from a .docx OOXML archive client-side. */
async function extractDocxText(file: File): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docXmlFile = zip.file("word/document.xml");
  if (!docXmlFile) {
    throw new Error("Invalid .docx file (missing word/document.xml).");
  }
  const xmlText = await docXmlFile.async("string");
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, "application/xml");
  const paragraphs = Array.from(xml.getElementsByTagName("w:p"));
  const out: string[] = [];

  for (const p of paragraphs) {
    let line = "";
    const walk = (node: Node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as Element;
      const tag = el.tagName;
      if (tag === "w:del") {
        const delText = Array.from(el.getElementsByTagName("w:delText"))
          .map((n) => n.textContent ?? "")
          .join("");
        if (delText) line += `[-${delText}-]`;
        return;
      }
      if (tag === "w:ins") {
        const insText = Array.from(el.getElementsByTagName("w:t"))
          .map((n) => n.textContent ?? "")
          .join("");
        if (insText) line += `[+${insText}+]`;
        return;
      }
      if (tag === "w:t") {
        line += el.textContent ?? "";
        return;
      }
      if (tag === "w:tab") {
        line += "\t";
        return;
      }
      el.childNodes.forEach(walk);
    };
    p.childNodes.forEach(walk);
    const trimmed = line.trim();
    if (trimmed) out.push(trimmed);
  }
  return out.join("\n");
}

/** Extracts plain text page-by-page from a PDF using our local /pdf.worker.min.mjs. */
async function extractPdfText(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const loadingTask = pdfjs.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    pages.push(`--- Page ${i} / ${pdf.numPages} ---\n${lines}`);
  }
  await loadingTask.destroy();
  return pages.join("\n\n");
}

export function ImageDiffView({
  externalDrop,
}: {
  externalDrop?: { rev: number; files: File[] } | null;
}) {
  const [left, setLeft] = useState<LoadedMedia | null>(null);
  const [right, setRight] = useState<LoadedMedia | null>(null);
  const [viewMode, setViewMode] = useState<ImageViewMode>("swipe");
  const [opacity, setOpacity] = useState(0.5);
  const [swipePct, setSwipePct] = useState(50);
  const [diffStats, setDiffStats] = useState<{ changed: number; total: number; pct: string } | null>(
    null
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const pickImage = (file: File | undefined, side: "left" | "right") => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (side === "left") setLeft({ name: file.name, url });
    else setRight({ name: file.name, url });
  };

  useEffect(() => {
    if (!externalDrop?.files?.length) return;
    const [f0, f1] = externalDrop.files;
    queueMicrotask(() => {
      if (f0) pickImage(f0, "left");
      if (f1) pickImage(f1, "right");
    });
  }, [externalDrop]);

  const loadSampleImages = () => {
    setLeft({ name: "telemetry-v1.svg", url: makeSampleSvgDataUrl(1) });
    setRight({ name: "telemetry-v2.svg", url: makeSampleSvgDataUrl(2) });
  };

  // Compute pixel difference heatmap locally when Pixel Diff mode is active
  useEffect(() => {
    if (viewMode !== "pixel" || !left || !right || !canvasRef.current) return;
    let cancelled = false;
    const imgL = new Image();
    const imgR = new Image();
    imgL.crossOrigin = "anonymous";
    imgR.crossOrigin = "anonymous";

    const loadImg = (img: HTMLImageElement, src: string) =>
      new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej();
        img.src = src;
      });

    void Promise.all([loadImg(imgL, left.url), loadImg(imgR, right.url)])
      .then(() => {
        if (cancelled || !canvasRef.current) return;
        const w = Math.max(imgL.naturalWidth || 520, imgR.naturalWidth || 520);
        const h = Math.max(imgL.naturalHeight || 300, imgR.naturalHeight || 300);

        const cL = document.createElement("canvas");
        const cR = document.createElement("canvas");
        cL.width = cR.width = w;
        cL.height = cR.height = h;
        const ctxL = cL.getContext("2d");
        const ctxR = cR.getContext("2d");
        const outCanvas = canvasRef.current;
        outCanvas.width = w;
        outCanvas.height = h;
        const ctxOut = outCanvas.getContext("2d");
        if (!ctxL || !ctxR || !ctxOut) return;

        ctxL.drawImage(imgL, 0, 0, w, h);
        ctxR.drawImage(imgR, 0, 0, w, h);
        const dL = ctxL.getImageData(0, 0, w, h).data;
        const dR = ctxR.getImageData(0, 0, w, h).data;
        const out = ctxOut.createImageData(w, h);
        let changed = 0;
        const total = w * h;

        for (let i = 0; i < dL.length; i += 4) {
          const dr = Math.abs(dL[i] - dR[i]);
          const dg = Math.abs(dL[i + 1] - dR[i + 1]);
          const db = Math.abs(dL[i + 2] - dR[i + 2]);
          const da = Math.abs(dL[i + 3] - dR[i + 3]);
          if (dr + dg + db + da > 18) {
            changed++;
            // Highlight changed pixels in crisp magenta/red
            out.data[i] = 239;
            out.data[i + 1] = 68;
            out.data[i + 2] = 68;
            out.data[i + 3] = 255;
          } else {
            // Desaturate unchanged regions so diffs pop
            const gray = Math.round((dR[i] + dR[i + 1] + dR[i + 2]) / 3);
            out.data[i] = gray;
            out.data[i + 1] = gray;
            out.data[i + 2] = gray;
            out.data[i + 3] = 95;
          }
        }
        ctxOut.putImageData(out, 0, 0);
        setDiffStats({
          changed,
          total,
          pct: ((changed / Math.max(total, 1)) * 100).toFixed(2),
        });
      })
      .catch(() => setDiffStats(null));

    return () => {
      cancelled = true;
    };
  }, [viewMode, left, right]);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--t-bg)]">
      {/* Image Picker Strip */}
      <div className="grid shrink-0 items-center gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-2 sm:grid-cols-12">
        {(["left", "right"] as const).map((side) => {
          const media = side === "left" ? left : right;
          return (
            <label
              key={side}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-xs hover:border-[var(--t-accent)] sm:col-span-5"
            >
              <span className="truncate font-mono text-[11px] text-[var(--t-text)]">
                <strong className="mr-1.5 text-[var(--t-text-faint)]">
                  {side === "left" ? "L" : "R"}
                </strong>
                {media ? media.name : `Open ${side} image (PNG/JPG/WebP/SVG)`}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-[var(--t-accent)]">Browse</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pickImage(e.target.files?.[0], side)}
              />
            </label>
          );
        })}
        <div className="sm:col-span-2">
          <button
            type="button"
            onClick={loadSampleImages}
            className="w-full rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 py-1.5 font-mono text-[11px] font-medium hover:border-[var(--t-accent)] hover:text-[var(--t-accent)]"
          >
            Sample Images
          </button>
        </div>
      </div>

      {!left || !right ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="text-sm font-semibold text-[var(--t-text)]">
            Visual Image Diff (Side-by-Side · Onion Skin · Swipe · Pixel Delta)
          </div>
          <p className="mt-1 max-w-md text-xs text-[var(--t-text-muted)]">
            Compare PNG, JPG, WebP, or SVG images 100% locally with exact pixel-difference heatmaps.
          </p>
          <button
            type="button"
            onClick={loadSampleImages}
            className="mt-4 rounded-lg bg-[var(--t-accent)] px-4 py-2 font-mono text-xs font-semibold text-white hover:bg-[var(--t-accent-hover)]"
          >
            Load Sample Image Diff
          </button>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-[11px]">
            <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5">
              {(
                [
                  { id: "side-by-side", label: "Side-by-Side" },
                  { id: "swipe", label: "Swipe" },
                  { id: "onion", label: "Onion Skin" },
                  { id: "pixel", label: "Pixel Diff" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium ${
                    viewMode === m.id
                      ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                      : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {viewMode === "onion" && (
              <label className="flex items-center gap-2 font-mono">
                <span>Blend: {Math.round(opacity * 100)}%</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                />
              </label>
            )}
            {viewMode === "swipe" && (
              <label className="flex items-center gap-2 font-mono">
                <span>Split: {swipePct}%</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={swipePct}
                  onChange={(e) => setSwipePct(Number(e.target.value))}
                />
              </label>
            )}
            {viewMode === "pixel" && diffStats && (
              <span className="font-mono text-red-500">
                {diffStats.changed.toLocaleString()} px changed ({diffStats.pct}%)
              </span>
            )}
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
            {viewMode === "side-by-side" && (
              <div className="grid max-w-5xl gap-4 sm:grid-cols-2">
                {[left, right].map((m, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3"
                  >
                    <div className="mb-2 font-mono text-[10px] text-[var(--t-text-muted)]">
                      {idx === 0 ? "L" : "R"} · {m.name}
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt={m.name} className="max-h-[60vh] rounded border border-[var(--t-border-subtle)]" />
                  </div>
                ))}
              </div>
            )}

            {viewMode === "onion" && (
              <div className="relative inline-block overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={left.url} alt={left.name} className="block max-h-[65vh]" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={right.url}
                  alt={right.name}
                  style={{ opacity }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                />
              </div>
            )}

            {viewMode === "swipe" && (
              <div className="relative inline-block overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={right.url} alt={right.name} className="block max-h-[65vh]" />
                <div
                  style={{ clipPath: `inset(0 ${100 - swipePct}% 0 0)` }}
                  className="pointer-events-none absolute inset-0"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={left.url} alt={left.name} className="h-full w-full object-contain" />
                </div>
                <div
                  style={{ left: `${swipePct}%` }}
                  className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-[var(--t-accent)] shadow"
                />
              </div>
            )}

            {viewMode === "pixel" && (
              <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 shadow-sm">
                <canvas ref={canvasRef} className="max-h-[65vh] max-w-full rounded" />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function DocsExtractDiffView({
  onOpenExtractedTextInDiff,
  externalDrop,
}: UniversalDocsDiffProps & {
  externalDrop?: { rev: number; files: File[] } | null;
}) {
  const [docType, setDocType] = useState<"docx" | "pdf">("docx");
  const [leftFile, setLeftFile] = useState<File | null>(null);
  const [rightFile, setRightFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!externalDrop?.files?.length) return;
    const [f0, f1] = externalDrop.files;
    queueMicrotask(() => {
      if (f0?.name.toLowerCase().endsWith(".pdf") || f1?.name.toLowerCase().endsWith(".pdf")) {
        setDocType("pdf");
      } else if (f0?.name.toLowerCase().endsWith(".docx") || f1?.name.toLowerCase().endsWith(".docx")) {
        setDocType("docx");
      }
      if (f0) setLeftFile(f0);
      if (f1) setRightFile(f1);
      setError(null);
    });
  }, [externalDrop]);

  const runCompare = async () => {
    if (!leftFile || !rightFile) {
      setError(`Select both Left and Right .${docType} files.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const extractor = docType === "docx" ? extractDocxText : extractPdfText;
      const [leftText, rightText] = await Promise.all([extractor(leftFile), extractor(rightFile)]);
      onOpenExtractedTextInDiff({
        leftName: leftFile.name,
        rightName: rightFile.name,
        leftText,
        rightText,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to extract text from .${docType} files.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-[var(--t-bg)] p-8">
      <div className="w-full max-w-2xl space-y-5 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--t-text)]">
              Document Text Diff (<code className="font-mono text-sm">.docx</code> &amp;{" "}
              <code className="font-mono text-sm">.pdf</code>)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--t-text-muted)]">
              Extracts OOXML paragraphs &amp; tracked changes (
              <code className="font-mono text-[11px]">w:ins</code> /{" "}
              <code className="font-mono text-[11px]">w:del</code>) or PDF text completely
              offline—no MS Word or uploads required.
            </p>
          </div>
          <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 font-mono text-xs">
            {(["docx", "pdf"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setDocType(t);
                  setLeftFile(null);
                  setRightFile(null);
                  setError(null);
                }}
                className={`rounded px-3 py-1 uppercase ${
                  docType === t
                    ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                    : "text-[var(--t-text-muted)]"
                }`}
              >
                .{t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(["left", "right"] as const).map((side) => {
            const f = side === "left" ? leftFile : rightFile;
            return (
              <label
                key={side}
                className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-[var(--t-border)] bg-[var(--t-surface-2)] p-4 text-xs hover:border-[var(--t-accent)]"
              >
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--t-text-faint)]">
                  {side === "left" ? "Left (Original)" : "Right (Modified)"}
                </span>
                <span className="truncate font-mono text-[11px] text-[var(--t-text)]">
                  {f ? f.name : `Choose .${docType} file…`}
                </span>
                <input
                  type="file"
                  accept={docType === "docx" ? ".docx" : ".pdf,application/pdf"}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    if (side === "left") setLeftFile(file);
                    else setRightFile(file);
                  }}
                />
              </label>
            );
          })}
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-500">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={busy || !leftFile || !rightFile}
          onClick={() => void runCompare()}
          className="w-full rounded-lg bg-[var(--t-accent)] px-4 py-2.5 font-mono text-xs font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:cursor-not-allowed disabled:bg-[var(--t-surface-3)] disabled:text-[var(--t-text-muted)]"
        >
          {busy
            ? `Extracting .${docType} text locally…`
            : `Extract & Compare .${docType.toUpperCase()} in Diff Studio →`}
        </button>
      </div>
    </div>
  );
}
