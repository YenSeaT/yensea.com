import type { Metadata } from "next";
import { DiffStudio } from "@/components/tools/DiffStudio";

export const metadata: Metadata = {
  title: "Diff Studio (Text, Excel & HTML) | Yensea Tools",
  description:
    "Beyond Compare-class zero-upload diff studio in your browser: inline, split, and vertical layouts, word-level highlights, hunk merge, Excel cell diff with tolerance, and HTML comparison.",
  alternates: {
    canonical: "https://yensea.com/tools/diff/",
  },
};

export default function DiffToolsPage() {
  return <DiffStudio />;
}
