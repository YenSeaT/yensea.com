import type { Metadata } from "next";
import { AerospaceStudio } from "@/components/tools/AerospaceStudio";

export const metadata: Metadata = {
  title: "Aerospace & Architecture Studio | Yensea Tools",
  description:
    "Decode 32-bit ARINC 429 words & IEEE-754 floats offline, and render/export Mermaid architecture diagrams to SVG/PNG locally.",
  alternates: {
    canonical: "https://yensea.com/tools/aerospace/",
  },
};

export default function AerospaceToolsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight text-[var(--t-text)]">
          Aerospace &amp; Architecture Studio
        </h1>
        <p className="mt-0.5 text-xs text-[var(--t-text-muted)]">
          ARINC 429 / IEEE-754 word decoder and local Mermaid diagram studio—zero cloud storage.
        </p>
      </div>
      <AerospaceStudio />
    </main>
  );
}
