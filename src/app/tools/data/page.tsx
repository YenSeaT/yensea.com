import type { Metadata } from "next";
import { DataWorkbench } from "@/components/tools/data/DataWorkbench";

export const metadata: Metadata = {
  title: "Data & Regex Workbench — JSON · XML · CSV · Regex · JWT | Yensea Tools",
  description:
    "100% offline client-side data & regex workbench: format/query JSON, XML, CSV, test regex with ReDoS guard, decode Base64/URL/Hex/JWT, verify HS256, hash SHA-256, and chain transforms.",
  alternates: {
    canonical: "https://yensea.com/tools/data/",
  },
};

export default function DataWorkbenchPage() {
  return <DataWorkbench />;
}
