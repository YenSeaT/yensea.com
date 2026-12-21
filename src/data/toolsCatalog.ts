export type ToolCategory = "Comparison" | "Documents" | "Aerospace" | "Diagrams";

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
  icon: "diff" | "pdf" | "bitscope" | "mermaid";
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
    id: "bitscope",
    href: "/tools/bitscope",
    shortName: "BitScope",
    name: "BitScope — Protocol & Bitfield Decoder",
    category: "Aerospace",
    summary: "100% offline ARINC 429, CAN / CAN FD (+ .dbc), UDS (ISO 14229), custom bitfields & CRC-8/16/32.",
    description:
      "Decode and encode 32-bit ARINC 429 words, Classical CAN & CAN FD frames with local .dbc import, ISO 14229 UDS requests/responses/DTCs, and custom BigInt bitfield schemas with live CRC utilities.",
    replaces: "CANalyzer Quick View / Online Decoders",
    engine: "Native BigInt + Local .dbc Parser",
    privacy: "Zero Upload · Offline Verified",
    status: "Flagship",
    tags: ["bitscope", "arinc", "429", "can", "canfd", "dbc", "uds", "iso14229", "dtc", "bitfield", "crc", "hex", "avionics", "automotive"],
    accentColor: "#0891b2",
    icon: "bitscope",
    defaultPinned: true,
  },
  {
    id: "mermaid-studio",
    href: "/tools/mermaid",
    shortName: "Mermaid Studio",
    name: "Mermaid Diagram Studio",
    category: "Diagrams",
    summary: "Standalone local Mermaid editor with aerospace templates, live theme sync, zoom & crisp SVG/PNG export.",
    description:
      "Draft flowcharts, UDS sequence diagrams, flight-mode state machines, and system architectures completely offline—with auto-save, zoom, fullscreen preview, and 1×/2×/4× PNG export.",
    replaces: "Lucidchart / mermaid.live",
    engine: "Mermaid Strict (100% Local)",
    privacy: "Zero Upload · Offline Ready",
    status: "Ready",
    tags: ["mermaid", "diagram", "flowchart", "sequence", "state", "architecture", "svg", "png"],
    accentColor: "#7c3aed",
    icon: "mermaid",
  },
];

export const TOOL_CATEGORIES: ("All" | ToolCategory)[] = [
  "All",
  "Comparison",
  "Documents",
  "Aerospace",
  "Diagrams",
];
