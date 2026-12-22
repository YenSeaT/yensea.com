export type ToolCategory = "Comparison" | "Documents" | "Aerospace" | "Diagrams" | "Data";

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
  icon: "diff" | "pdf" | "bitscope" | "mermaid" | "data";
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
    shortName: "Draw Studio",
    name: "Draw Studio (Visual · Mermaid · PUML)",
    category: "Diagrams",
    summary: "Offline draw.io-style visual editor synced with Mermaid, PlantUML (.puml), colors, text alignment & .drawio export.",
    description:
      "Draw flowcharts and architectures graphically with colors, text alignment, bold, and dashed lines—or write Mermaid / PlantUML code. Export .drawio, .puml, .mmd, SVG, or 1×/2×/4× PNG locally.",
    replaces: "draw.io / Lucidchart / mermaid.live",
    engine: "Local SVG Canvas + Mermaid Strict + PUML",
    privacy: "Zero Upload · Offline Ready",
    status: "Flagship",
    tags: ["draw", "drawio", "mermaid", "plantuml", "puml", "diagram", "flowchart", "sequence", "state", "architecture", "svg", "png"],
    accentColor: "#7c3aed",
    icon: "mermaid",
  },
  {
    id: "data-workbench",
    href: "/tools/data",
    shortName: "Data & Regex",
    name: "Data & Regex Workbench (JSON · XML · CSV · JWT)",
    category: "Data",
    summary: "Offline JSON/XML/CSV formatter & query, regex101-style lab, JWT/Base64/Hex/Hash & transform pipeline.",
    description:
      "Validate, sort, and query JSON/XML/CSV locally; test regex with a 1.5s Web Worker ReDoS guard, named groups, Replace & snippets; decode Base64/URL/Hex/JWT (HS256 verify), SHA hashes, and chain transforms in RAM.",
    replaces: "regex101 / jwt.io / CyberChef",
    engine: "Native RegExp Worker + Web Crypto + SheetJS",
    privacy: "Zero Upload · Local RAM",
    status: "Flagship",
    tags: ["json", "xml", "csv", "regex", "jwt", "base64", "url", "hex", "hash", "sha256", "timestamp", "pipeline", "formatter", "query"],
    accentColor: "#059669",
    icon: "data",
    defaultPinned: true,
  },
];

export const TOOL_CATEGORIES: ("All" | ToolCategory)[] = [
  "All",
  "Comparison",
  "Documents",
  "Aerospace",
  "Diagrams",
  "Data",
];
