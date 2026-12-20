import type { Metadata } from "next";
import { MermaidStudio } from "@/components/tools/MermaidStudio";

export const metadata: Metadata = {
  title: "Mermaid Diagram Studio | Yensea Tools",
  description:
    "Local offline Mermaid architecture diagram editor with live theme sync, zoom, aerospace templates, and crisp SVG/PNG export.",
  alternates: {
    canonical: "https://yensea.com/tools/mermaid/",
  },
};

export default function MermaidPage() {
  return <MermaidStudio />;
}
