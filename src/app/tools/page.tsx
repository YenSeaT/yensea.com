import type { Metadata } from "next";
import { ToolsLauncher } from "@/components/tools/ToolsLauncher";

export const metadata: Metadata = {
  title: "Yensea Tools | Zero-Upload Client-Side Engineering Workbench",
  description:
    "Lightweight, 100% client-side engineering tools: Beyond Compare-class Diff Studio (Text, Excel, HTML), PDF Privacy Suite, and ARINC 429 / Mermaid studio.",
  alternates: {
    canonical: "https://yensea.com/tools/",
  },
  openGraph: {
    type: "website",
    url: "https://yensea.com/tools/",
    title: "Yensea Tools | Zero-Upload Client-Side Engineering Workbench",
    description:
      "Fast, native browser tools for confidential enterprise work. Zero uploads, zero popups.",
  },
};

export default function ToolsHubPage() {
  return <ToolsLauncher />;
}
