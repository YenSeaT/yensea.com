import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";

export interface PdfSource {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

export interface PdfPageItem {
  id: string;
  sourceId: string;
  sourceName: string;
  sourcePageIndex: number; // 0-based index in source PDF
  rotation: number; // 0, 90, 180, 270 (additional rotation)
  thumbUrl: string;
  width: number;
  height: number;
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  color: "red" | "slate" | "blue" | "black";
  opacity: number; // 0.08 - 0.6
  angle: number; // -45 to 45
  fontSize: number; // 18 - 64
  position: "center" | "top" | "bottom";
}

export const WATERMARK_CSS_COLORS: Record<WatermarkConfig["color"], string> = {
  red: "#dc2626",
  slate: "#475569",
  blue: "#2563eb",
  black: "#0f172a",
};

/** Dynamically imports pdfjs-dist only on the client and renders fast local thumbnails. */
export async function loadPdfIntoItems(
  fileBytes: Uint8Array,
  sourceName: string,
  opts?: { targetWidth?: number; format?: "jpeg" | "png"; quality?: number }
): Promise<{ source: PdfSource; items: PdfPageItem[] }> {
  const targetWidth = opts?.targetWidth ?? 520;
  const format = opts?.format ?? "jpeg";
  const quality = opts?.quality ?? 0.9;
  const sourceId = `src-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  // Copy bytes so pdf.js transferring buffer to worker never detaches our pdf-lib source copy
  const workerCopy = fileBytes.slice();
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjs.getDocument({ data: workerCopy });
  const pdf = await loadingTask.promise;
  const items: PdfPageItem[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const scale = Math.min(3.0, (targetWidth * dpr) / Math.max(baseVp.width, 1));
    const vp = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    }

    items.push({
      id: `${sourceId}-p${i}-${Math.random().toString(36).slice(2, 6)}`,
      sourceId,
      sourceName,
      sourcePageIndex: i - 1,
      rotation: 0,
      thumbUrl:
        format === "png"
          ? canvas.toDataURL("image/png")
          : canvas.toDataURL("image/jpeg", quality),
      width: baseVp.width,
      height: baseVp.height,
    });
  }

  await loadingTask.destroy();

  return {
    source: {
      id: sourceId,
      name: sourceName,
      bytes: fileBytes,
      pageCount: items.length,
    },
    items,
  };
}

/** Renders a single PDF page at crisp high resolution for the live inspector preview. */
export async function renderSinglePdfPageHighRes(
  fileBytes: Uint8Array,
  pageIndex: number,
  targetWidth = 900
): Promise<string> {
  const workerCopy = fileBytes.slice();
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const loadingTask = pdfjs.getDocument({ data: workerCopy });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(pageIndex + 1);
  const baseVp = page.getViewport({ scale: 1 });
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const scale = Math.min(3.0, (targetWidth * dpr) / Math.max(baseVp.width, 1));
  const vp = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
  }
  await loadingTask.destroy();
  return canvas.toDataURL("image/png");
}

/** Assembles the final PDF from the ordered page list, rotations, and optional watermark. */
export async function buildOutputPdf(
  sources: Map<string, PdfSource>,
  pages: PdfPageItem[],
  watermark: WatermarkConfig
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  const loadedDocs = new Map<string, PDFDocument>();

  for (const item of pages) {
    let srcDoc = loadedDocs.get(item.sourceId);
    if (!srcDoc) {
      const src = sources.get(item.sourceId);
      if (!src) continue;
      srcDoc = await PDFDocument.load(src.bytes);
      loadedDocs.set(item.sourceId, srcDoc);
    }
    const [copied] = await outDoc.copyPages(srcDoc, [item.sourcePageIndex]);
    if (item.rotation !== 0) {
      const baseAngle = copied.getRotation().angle;
      copied.setRotation(degrees((baseAngle + item.rotation) % 360));
    }
    outDoc.addPage(copied);
  }

  if (watermark.enabled && watermark.text.trim()) {
    const font = await outDoc.embedFont(StandardFonts.HelveticaBold);
    const colorMap = {
      red: rgb(0.86, 0.15, 0.15),
      slate: rgb(0.28, 0.33, 0.41),
      blue: rgb(0.15, 0.39, 0.92),
      black: rgb(0.06, 0.09, 0.16),
    };
    const wmColor = colorMap[watermark.color];
    const txt = watermark.text.trim();

    for (const page of outDoc.getPages()) {
      const { width, height } = page.getSize();
      const size = Math.max(12, Math.min(72, watermark.fontSize));
      const textWidth = font.widthOfTextAtSize(txt, size);
      const rad = (watermark.angle * Math.PI) / 180;
      const x =
        watermark.position === "center"
          ? width / 2 - (textWidth / 2) * Math.cos(rad)
          : Math.max(24, (width - textWidth) / 2);
      const y =
        watermark.position === "top"
          ? height - size - 36
          : watermark.position === "bottom"
            ? 36
            : height / 2 - (textWidth / 2) * Math.sin(rad);

      page.drawText(txt, {
        x,
        y,
        size,
        font,
        color: wmColor,
        opacity: Math.max(0.05, Math.min(0.9, watermark.opacity)),
        rotate: degrees(watermark.position === "center" ? watermark.angle : 0),
      });
    }
  }

  return outDoc.save();
}

/** Generates a crisp 4-page sample avionics PDF locally in browser memory. */
export async function createSamplePdfBytes(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg = await doc.embedFont(StandardFonts.Helvetica);

  const specs = [
    {
      num: "PAGE 1 OF 4",
      title: "SOI-3 Verification Package",
      subtitle: "Flight Warning System · DAL-A Baseline v2.5",
      accent: rgb(0.15, 0.39, 0.92),
      bullets: [
        "Document ID: YENSEA-FWS-SOI3-2026",
        "Classification: Internal Engineering Review",
        "Prepared for: Safety & Certification Authority",
        "Zero external upload — processed locally in browser",
      ],
    },
    {
      num: "PAGE 2 OF 4",
      title: "System Architecture Overview",
      subtitle: "ARINC 653 Partitioned Core & Bus Interfaces",
      accent: rgb(0.03, 0.57, 0.7),
      bullets: [
        "Partition P1: Master Warning Logic (10 ms window)",
        "Partition P2: Aural Alert Synthesizer (15 ms window)",
        "Primary Bus: ARINC 429 High-Speed (100 kbps)",
        "Display Protocol: ARINC 661 Cockpit Display System",
      ],
    },
    {
      num: "PAGE 3 OF 4",
      title: "Audit Compliance Matrix",
      subtitle: "DO-178C Objectives Summary",
      accent: rgb(0.09, 0.64, 0.29),
      bullets: [
        "High-Level Requirements Review: 100% PASS",
        "Source Code Traceability: 100% PASS",
        "MC/DC Structural Coverage: 100% PASS",
        "Timing Margin Verification: 18.7% headroom",
      ],
    },
    {
      num: "PAGE 4 OF 4",
      title: "Release Sign-Off Sheet",
      subtitle: "Signing Authority Approval",
      accent: rgb(0.49, 0.23, 0.93),
      bullets: [
        "Technical Program Manager: ______________________",
        "Quality Assurance Lead: _________________________",
        "Certification Authority: ________________________",
        "Effective Release Date: 2026-12-20",
      ],
    },
  ];

  for (const s of specs) {
    const page = doc.addPage([595, 842]); // A4
    const { width, height } = page.getSize();

    // Header band
    page.drawRectangle({
      x: 0,
      y: height - 110,
      width,
      height: 110,
      color: s.accent,
    });
    page.drawText(s.num, {
      x: 48,
      y: height - 42,
      size: 10,
      font: bold,
      color: rgb(1, 1, 1),
    });
    page.drawText(s.title, {
      x: 48,
      y: height - 74,
      size: 24,
      font: bold,
      color: rgb(1, 1, 1),
    });
    page.drawText(s.subtitle, {
      x: 48,
      y: height - 96,
      size: 12,
      font: reg,
      color: rgb(0.92, 0.95, 1),
    });

    // Body card
    page.drawRectangle({
      x: 48,
      y: height - 410,
      width: width - 96,
      height: 250,
      borderColor: rgb(0.84, 0.87, 0.91),
      borderWidth: 1,
      color: rgb(0.98, 0.99, 1),
    });

    let y = height - 205;
    for (const b of s.bullets) {
      page.drawCircle({ x: 72, y: y + 4, size: 3.5, color: s.accent });
      page.drawText(b, {
        x: 86,
        y,
        size: 13,
        font: reg,
        color: rgb(0.12, 0.16, 0.23),
      });
      y -= 48;
    }

    // Footer
    page.drawLine({
      start: { x: 48, y: 68 },
      end: { x: width - 48, y: 68 },
      thickness: 0.75,
      color: rgb(0.84, 0.87, 0.91),
    });
    page.drawText("Yensea PDF Privacy Suite — Sample Document (Generated Locally)", {
      x: 48,
      y: 48,
      size: 9,
      font: reg,
      color: rgb(0.45, 0.5, 0.58),
    });
  }

  return doc.save();
}

export function parsePageRangeSelection(input: string, maxPage: number): Set<number> {
  const out = new Set<number>();
  const parts = input.split(",").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [a, b] = part.split("-").map((x) => Number(x.trim()));
      if (Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b >= a) {
        for (let i = a; i <= Math.min(b, maxPage); i++) out.add(i - 1);
      }
    } else {
      const p = Number(part);
      if (Number.isInteger(p) && p >= 1 && p <= maxPage) out.add(p - 1);
    }
  }
  return out;
}
