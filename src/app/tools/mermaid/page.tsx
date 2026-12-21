import type { Metadata } from "next";
import { MermaidStudio } from "@/components/tools/MermaidStudio";

export const metadata: Metadata = {
  title: "Draw Studio (Visual · Mermaid · PlantUML) | Yensea Tools",
  description:
    "Offline draw.io-style visual diagram studio with colors, text alignment, live Mermaid & PlantUML (.puml) sync, and .drawio / SVG / PNG export.",
  alternates: {
    canonical: "https://yensea.com/tools/mermaid/",
  },
};

export default function MermaidPage() {
  return <MermaidStudio />;
}
