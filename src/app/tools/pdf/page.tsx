import type { Metadata } from "next";
import { PdfSuite } from "@/components/tools/PdfSuite";

export const metadata: Metadata = {
  title: "PDF Privacy Suite | Yensea Tools",
  description:
    "Adobe-style visual PDF organizer: thumbnail grid, drag reorder, rotate, duplicate, extract, live watermark preview, and preview before download—100% locally in your browser.",
  alternates: {
    canonical: "https://yensea.com/tools/pdf/",
  },
};

export default function PdfToolsPage() {
  return <PdfSuite />;
}
