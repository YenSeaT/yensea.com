export type ToolCategory = "Comparison" | "Documents" | "Aerospace";

export interface ToolCatalogItem {
  id: string;
  href: string;
  shortName: string;
  name: string;
  category: ToolCategory;
  summary: string;
  description: string;
  replaces: string;
  engine: string;
  privacy: string;
  status: "Flagship" | "Ready";
  tags: string[];
  accentColor: string;
  icon: "diff" | "pdf" | "aerospace";
  defaultPinned?: boolean;
}

export const TOOLS_CATALOG: ToolCatalogItem[] = [
  {
    id: "diff-studio",
    href: "/tools/diff",
    shortName: "Diff Studio",
    name: "Diff Studio (Text · Excel · HTML · Folders)",
    category: "Comparison",
    summary: "Beyond Compare-class local diff & merge with inline, split, vertical, and folder compare.",
    description:
      "Compare text, code, JSON, logs, Excel/CSV workbooks (with inline editing & arrow navigation), HTML (with safe visual diff preview), and entire folders—plus shareable offline HTML & ZIP reports.",
    replaces: "Beyond Compare / WinMerge",
    engine: "Myers + SheetJS + DOMParser + JSZip",
    privacy: "Zero Upload · Local RAM",
    status: "Flagship",
    tags: ["diff", "compare", "merge", "folder", "zip", "report", "excel", "xlsx", "csv", "html", "json", "xml", "logs", "patch"],
    accentColor: "#2563eb",
    icon: "diff",
    defaultPinned: true,
  },
  {
    id: "pdf-suite",
    href: "/tools/pdf",
    shortName: "PDF Suite",
    name: "PDF Privacy Suite",
    category: "Documents",
    summary: "Adobe-style visual PDF organizer: page grid, rotate, watermark live preview & preview before download.",
    description:
      "Visually organize confidential PDFs with rendered page thumbnails, multi-select, drag-to-reorder, rotate, duplicate, extract, live watermark preview, and real PDF preview before download—100% locally in memory.",
    replaces: "Adobe Acrobat / Smallpdf / iLovePDF",
    engine: "pdfjs-dist (Local Worker) + pdf-lib",
    privacy: "Zero Upload · Local RAM",
    status: "Ready",
    tags: ["pdf", "merge", "split", "extract", "reorder", "watermark", "confidential", "documents"],
    accentColor: "#dc2626",
    icon: "pdf",
  },
  {
    id: "aerospace-studio",
    href: "/tools/aerospace",
    shortName: "Aero & Diagrams",
    name: "Aerospace & Architecture Studio",
    category: "Aerospace",
    summary: "ARINC 429 & IEEE-754 word decoder plus local Mermaid SVG/PNG workbench.",
    description:
      "Decode 32-bit ARINC 429 labels (bit-reversed octal, SDI, SSM, parity) and IEEE-754 floats offline, and export Mermaid architecture diagrams without a cloud account.",
    replaces: "Lucidchart / Online Bit Decoders",
    engine: "Native Bitwise + Mermaid Strict",
    privacy: "Zero Upload · Offline Ready",
    status: "Ready",
    tags: ["arinc", "429", "avionics", "ieee754", "float", "hex", "binary", "mermaid", "diagram", "svg", "png"],
    accentColor: "#0891b2",
    icon: "aerospace",
  },
];

export const TOOL_CATEGORIES: ("All" | ToolCategory)[] = [
  "All",
  "Comparison",
  "Documents",
  "Aerospace",
];
