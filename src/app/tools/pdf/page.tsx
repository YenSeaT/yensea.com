import type { Metadata } from "next";
import { PdfSuite } from "@/components/tools/PdfSuite";

export const metadata: Metadata = {
  title: "PDF Privacy Suite | Yensea Tools",
  description:
    "Merge, reorder, split, and watermark confidential PDFs 100% locally in your browser with zero file uploads.",
  alternates: {
    canonical: "https://yensea.com/tools/pdf/",
  },
};

export default function PdfToolsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight text-[var(--t-text)]">PDF Privacy Suite</h1>
        <p className="mt-0.5 text-xs text-[var(--t-text-muted)]">
          Merge, extract, and watermark PDFs entirely in browser memory—zero server uploads.
        </p>
      </div>
      <PdfSuite />
    </main>
  );
}
