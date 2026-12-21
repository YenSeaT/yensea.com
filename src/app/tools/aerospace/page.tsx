import type { Metadata } from "next";
import { AerospaceStudio } from "@/components/tools/AerospaceStudio";

export const metadata: Metadata = {
  title: "Aerospace & Architecture Studio (Moved) | Yensea Tools",
  description:
    "The Aerospace & Architecture Studio is now split into BitScope (/tools/bitscope/) and Mermaid Studio (/tools/mermaid/).",
  alternates: {
    canonical: "https://yensea.com/tools/aerospace/",
  },
};

export default function AerospaceToolsPage() {
  return <AerospaceStudio />;
}
