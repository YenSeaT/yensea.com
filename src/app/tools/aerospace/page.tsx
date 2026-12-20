import type { Metadata } from "next";
import { AerospaceStudio } from "@/components/tools/AerospaceStudio";

export const metadata: Metadata = {
  title: "Aerospace & Architecture Studio | Yensea Tools",
  description:
    "Interactive ARINC 429 encoder/decoder & batch analyzer, IEEE-754 float inspector, and local Mermaid diagram studio—100% offline.",
  alternates: {
    canonical: "https://yensea.com/tools/aerospace/",
  },
};

export default function AerospaceToolsPage() {
  return <AerospaceStudio />;
}
