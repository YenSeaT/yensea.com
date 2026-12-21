export type DiagramDirection = "LR" | "RL" | "TB" | "BT";

export type DiagramShape =
  | "rect"
  | "rounded"
  | "diamond"
  | "cylinder"
  | "circle"
  | "stadium"
  | "hexagon"
  | "subroutine";

export type TextAlign = "left" | "center" | "right";
export type StrokeStyle = "solid" | "dashed";
export type EdgeArrow = "arrow" | "open" | "bidirectional" | "circle";
export type EdgeLineStyle = "solid" | "dashed" | "thick";

export interface DiagramNode {
  id: string;
  label: string;
  shape: DiagramShape;
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: 1 | 2 | 3;
  strokeStyle?: StrokeStyle;
  textColor?: string;
  textAlign?: TextAlign;
  fontWeight?: "normal" | "bold";
  fontSize?: 11 | 12 | 14 | 16 | 18;
}

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  arrow: EdgeArrow;
  lineStyle: EdgeLineStyle;
  color?: string;
}

export interface DiagramGraph {
  direction: DiagramDirection;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

export const DIAGRAM_PALETTE_SWATCHES: { name: string; fill: string; stroke: string; text: string }[] = [
  { name: "Default", fill: "", stroke: "", text: "" },
  { name: "Sky", fill: "#e0f2fe", stroke: "#0284c7", text: "#0c4a6e" },
  { name: "Indigo", fill: "#e0e7ff", stroke: "#4f46e5", text: "#1e1b4b" },
  { name: "Emerald", fill: "#d1fae5", stroke: "#059669", text: "#064e3b" },
  { name: "Amber", fill: "#fef3c7", stroke: "#d97706", text: "#78350f" },
  { name: "Rose", fill: "#ffe4e6", stroke: "#e11d48", text: "#881337" },
  { name: "Slate", fill: "#f1f5f9", stroke: "#475569", text: "#0f172a" },
  { name: "Dark Navy", fill: "#1e293b", stroke: "#38bdf8", text: "#f8fafc" },
];

export const SHAPE_LABELS: Record<DiagramShape, string> = {
  rect: "Box",
  rounded: "Rounded",
  diamond: "Decision",
  cylinder: "Database",
  circle: "Circle",
  stadium: "Terminal",
  hexagon: "Prepare",
  subroutine: "Subroutine",
};

export function snapToGrid(value: number, grid = 20): number {
  return Math.round(value / grid) * grid;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_]/g, "_");
  if (!cleaned) return "node";
  return /^[0-9]/.test(cleaned) ? `n_${cleaned}` : cleaned;
}

function escapeMermaidLabel(label: string): string {
  return label.replace(/"/g, "#quot;").replace(/\r?\n/g, "<br/>");
}

function unescapeMermaidLabel(label: string): string {
  return label
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .replace(/#quot;/g, '"')
    .replace(/<br\s*\/?>/gi, "\n");
}

function formatMermaidNodeToken(node: DiagramNode): string {
  const label = `"${escapeMermaidLabel(node.label)}"`;
  switch (node.shape) {
    case "rounded":
      return `${node.id}(${label})`;
    case "diamond":
      return `${node.id}{${label}}`;
    case "cylinder":
      return `${node.id}[(${label})]`;
    case "circle":
      return `${node.id}((${label}))`;
    case "stadium":
      return `${node.id}([${label}])`;
    case "hexagon":
      return `${node.id}{{${label}}}`;
    case "subroutine":
      return `${node.id}[[${label}]]`;
    case "rect":
    default:
      return `${node.id}[${label}]`;
  }
}

function formatMermaidConnector(edge: DiagramEdge): string {
  const isDashed = edge.lineStyle === "dashed";
  const isThick = edge.lineStyle === "thick";
  const hasLabel = Boolean(edge.label && edge.label.trim());

  let arrowStr = "-->";
  if (edge.arrow === "open") {
    arrowStr = isDashed ? "-.-" : isThick ? "===" : "---";
  } else if (edge.arrow === "bidirectional") {
    arrowStr = isDashed ? "<-.->" : isThick ? "<==>" : "<-->";
  } else if (edge.arrow === "circle") {
    arrowStr = isDashed ? "-.-o" : isThick ? "==o" : "--o";
  } else {
    arrowStr = isDashed ? "-.->" : isThick ? "==>" : "-->";
  }

  if (!hasLabel) return arrowStr;
  return `${arrowStr}|"${escapeMermaidLabel(edge.label!.trim())}"|`;
}

export function hasCustomLayout(graph: DiagramGraph): boolean {
  if (graph.nodes.length === 0) return false;
  const auto = autoLayoutGraph(graph);
  const autoMap = new Map(auto.nodes.map((n) => [n.id, n]));
  return graph.nodes.some((n) => {
    const a = autoMap.get(n.id);
    if (!a) return false;
    return Math.abs(n.x - a.x) > 4 || Math.abs(n.y - a.y) > 4;
  });
}

/**
 * Serializes a DiagramGraph into clean, strict-mode-safe Mermaid flowchart syntax.
 * Colors, border widths, dash styles, bold, and font size emit standard `style` / `linkStyle`.
 * Text alignment is preserved via a safe `%% yensea-meta:` comment so round-trips stay exact
 * without injecting raw HTML that Mermaid `securityLevel: "strict"` would strip.
 */
export function serializeToMermaid(graph: DiagramGraph): string {
  const lines: string[] = [`flowchart ${graph.direction}`];
  const declared = new Set<string>();

  for (const edge of graph.edges) {
    const fromNode = graph.nodes.find((n) => n.id === edge.from);
    const toNode = graph.nodes.find((n) => n.id === edge.to);
    if (!fromNode || !toNode) continue;

    const fromToken = declared.has(fromNode.id) ? fromNode.id : formatMermaidNodeToken(fromNode);
    const toToken = declared.has(toNode.id) ? toNode.id : formatMermaidNodeToken(toNode);
    declared.add(fromNode.id);
    declared.add(toNode.id);

    lines.push(`  ${fromToken} ${formatMermaidConnector(edge)} ${toToken}`);
  }

  // Standalone nodes with no edges
  for (const node of graph.nodes) {
    if (!declared.has(node.id)) {
      lines.push(`  ${formatMermaidNodeToken(node)}`);
      declared.add(node.id);
    }
  }

  // Node styling (supported natively by Mermaid)
  for (const node of graph.nodes) {
    const props: string[] = [];
    if (node.fill) props.push(`fill:${node.fill}`);
    if (node.stroke) props.push(`stroke:${node.stroke}`);
    if (node.strokeWidth && node.strokeWidth !== 1) props.push(`stroke-width:${node.strokeWidth}px`);
    if (node.strokeStyle === "dashed") props.push(`stroke-dasharray:5 5`);
    if (node.textColor) props.push(`color:${node.textColor}`);
    if (node.fontWeight === "bold") props.push(`font-weight:bold`);
    if (node.fontSize && node.fontSize !== 12) props.push(`font-size:${node.fontSize}px`);
    if (props.length > 0) {
      lines.push(`  style ${node.id} ${props.join(",")}`);
    }
  }

  // Edge styling (supported natively by Mermaid)
  graph.edges.forEach((edge, idx) => {
    const props: string[] = [];
    if (edge.color) props.push(`stroke:${edge.color}`);
    if (edge.lineStyle === "thick") props.push(`stroke-width:3px`);
    if (props.length > 0) {
      lines.push(`  linkStyle ${idx} ${props.join(",")}`);
    }
  });

  // Preserve text alignment & manual positions safely in Mermaid comments
  const alignPairs = graph.nodes
    .filter((n) => n.textAlign && n.textAlign !== "center")
    .map((n) => `${n.id}=${n.textAlign}`);
  if (alignPairs.length > 0) {
    lines.push(`  %% yensea-align: ${alignPairs.join(", ")}`);
  }
  if (hasCustomLayout(graph)) {
    const posPairs = graph.nodes.map((n) => `${n.id}=${Math.round(n.x)},${Math.round(n.y)}`);
    lines.push(`  %% yensea-pos: ${posPairs.join("; ")}`);
  }

  return lines.join("\n");
}

function escapePlantUmlText(text: string): string {
  return text.replace(/"/g, "'").replace(/\r?\n/g, "\\n");
}

function formatPlantUmlKeyword(shape: DiagramShape): string {
  switch (shape) {
    case "cylinder":
      return "database";
    case "circle":
      return "usecase";
    case "diamond":
      return "hexagon";
    case "hexagon":
      return "hexagon";
    case "stadium":
      return "card";
    case "subroutine":
      return "component";
    case "rounded":
    case "rect":
    default:
      return "rectangle";
  }
}

/**
 * Serializes a DiagramGraph into clean offline-friendly PlantUML (.puml) syntax
 * including colors, stroke styles, bold, font size, and text alignment.
 */
export function serializeToPlantUml(graph: DiagramGraph): string {
  const lines: string[] = ["@startuml"];
  if (graph.direction === "LR" || graph.direction === "RL") {
    lines.push("left to right direction");
  } else {
    lines.push("top to bottom direction");
  }

  // Check if all nodes share a non-center default alignment
  const nonCenterAligns = graph.nodes
    .map((n) => n.textAlign)
    .filter((a): a is TextAlign => Boolean(a));
  if (nonCenterAligns.length > 0 && nonCenterAligns.every((a) => a === nonCenterAligns[0])) {
    lines.push(`skinparam defaultTextAlignment ${nonCenterAligns[0]}`);
  } else {
    lines.push("skinparam defaultTextAlignment center");
  }
  lines.push("skinparam shadowing false");
  lines.push("");

  for (const node of graph.nodes) {
    const kw = formatPlantUmlKeyword(node.shape);
    let label = escapePlantUmlText(node.label);
    if (node.fontSize && node.fontSize !== 12) {
      label = `<size:${node.fontSize}>${label}</size>`;
    }
    if (node.fontWeight === "bold") {
      label = `<b>${label}</b>`;
    }
    const stripHash = (hex: string) => hex.replace(/^#/, "");
    const styleTokens: string[] = [];
    if (node.fill) styleTokens.push(stripHash(node.fill));
    if (node.stroke) styleTokens.push(`line:${stripHash(node.stroke)}`);
    if (node.textColor) styleTokens.push(`text:${stripHash(node.textColor)}`);
    if (node.strokeStyle === "dashed") styleTokens.push("line.dashed");
    if (node.strokeWidth && node.strokeWidth > 1) {
      styleTokens.push("line.bold");
    }
    const styleSuffix = styleTokens.length > 0 ? ` #${styleTokens.join(";")}` : "";
    lines.push(`${kw} "${label}" as ${node.id}${styleSuffix}`);
  }

  if (graph.edges.length > 0) lines.push("");

  for (const edge of graph.edges) {
    const styleAttrs: string[] = [];
    if (edge.color) styleAttrs.push(edge.color);
    if (edge.lineStyle === "dashed") styleAttrs.push("dashed");
    if (edge.lineStyle === "thick") styleAttrs.push("bold");
    const attrStr = styleAttrs.length > 0 ? `[${styleAttrs.join(",")}]` : "";

    const body = edge.lineStyle === "dashed" ? "." : "-";
    let connector = `${body}${attrStr}${body}>`;
    if (edge.arrow === "open") connector = `${body}${attrStr}${body}`;
    else if (edge.arrow === "bidirectional") connector = `<${body}${attrStr}${body}>`;
    else if (edge.arrow === "circle") connector = `${body}${attrStr}${body}o`;

    const labelPart = edge.label?.trim() ? ` : ${escapePlantUmlText(edge.label.trim())}` : "";
    lines.push(`${edge.from} ${connector} ${edge.to}${labelPart}`);
  }

  if (hasCustomLayout(graph)) {
    const posPairs = graph.nodes.map((n) => `${n.id}=${Math.round(n.x)},${Math.round(n.y)}`);
    lines.push(`' yensea-pos: ${posPairs.join("; ")}`);
  }

  lines.push("@enduml");
  return lines.join("\n");
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function drawIoShapeStyle(node: DiagramNode): string {
  const parts: string[] = ["html=1", "whiteSpace=wrap"];
  switch (node.shape) {
    case "rounded":
      parts.push("rounded=1", "arcSize=18");
      break;
    case "diamond":
      parts.push("rhombus");
      break;
    case "cylinder":
      parts.push("shape=cylinder3", "boundedLbl=1", "backgroundOutline=1", "size=12");
      break;
    case "circle":
      parts.push("ellipse");
      break;
    case "stadium":
      parts.push("rounded=1", "arcSize=50");
      break;
    case "hexagon":
      parts.push("shape=hexagon", "perimeter=hexagonPerimeter2", "size=0.15");
      break;
    case "subroutine":
      parts.push("shape=process", "backgroundOutline=1", "size=0.1");
      break;
    case "rect":
    default:
      parts.push("rounded=0");
      break;
  }
  if (node.fill) parts.push(`fillColor=${node.fill}`);
  if (node.stroke) parts.push(`strokeColor=${node.stroke}`);
  if (node.strokeWidth) parts.push(`strokeWidth=${node.strokeWidth}`);
  if (node.strokeStyle === "dashed") parts.push("dashed=1");
  if (node.textColor) parts.push(`fontColor=${node.textColor}`);
  parts.push(`align=${node.textAlign ?? "center"}`);
  parts.push(`fontStyle=${node.fontWeight === "bold" ? 1 : 0}`);
  parts.push(`fontSize=${node.fontSize ?? 12}`);
  return `${parts.join(";")};`;
}

/**
 * Exports a DiagramGraph as a standards-compliant .drawio XML file
 * that opens directly in desktop draw.io / diagrams.net / VS Code.
 */
export function exportToDrawIoXml(graph: DiagramGraph): string {
  const cells: string[] = [
    `<mxCell id="0"/>`,
    `<mxCell id="1" parent="0"/>`,
  ];

  for (const node of graph.nodes) {
    const style = drawIoShapeStyle(node);
    const val = xmlEscape(node.label.replace(/\n/g, "<br/>"));
    cells.push(
      `<mxCell id="${xmlEscape(node.id)}" value="${val}" style="${xmlEscape(style)}" vertex="1" parent="1">` +
        `<mxGeometry x="${Math.round(node.x)}" y="${Math.round(node.y)}" width="${Math.round(node.width)}" height="${Math.round(node.height)}" as="geometry"/>` +
        `</mxCell>`
    );
  }

  for (const edge of graph.edges) {
    const parts = ["edgeStyle=orthogonalEdgeStyle", "rounded=1", "html=1"];
    if (edge.arrow === "open") parts.push("endArrow=none");
    else if (edge.arrow === "bidirectional") parts.push("startArrow=classic", "endArrow=classic");
    else if (edge.arrow === "circle") parts.push("endArrow=oval", "endFill=0");
    else parts.push("endArrow=classic");

    if (edge.lineStyle === "dashed") parts.push("dashed=1");
    if (edge.lineStyle === "thick") parts.push("strokeWidth=3");
    if (edge.color) parts.push(`strokeColor=${edge.color}`);
    const val = edge.label ? xmlEscape(edge.label) : "";
    cells.push(
      `<mxCell id="${xmlEscape(edge.id)}" value="${val}" style="${xmlEscape(parts.join(";") + ";")}" edge="1" source="${xmlEscape(edge.from)}" target="${xmlEscape(edge.to)}" parent="1">` +
        `<mxGeometry relative="1" as="geometry"/>` +
        `</mxCell>`
    );
  }

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<mxfile host="yensea.com" type="device">\n` +
    `  <diagram id="yensea-diagram" name="Diagram">\n` +
    `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="20" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1600" pageHeight="900">\n` +
    `      <root>\n        ${cells.join("\n        ")}\n      </root>\n` +
    `    </mxGraphModel>\n` +
    `  </diagram>\n` +
    `</mxfile>`
  );
}

/**
 * Computes a clean layered auto-layout based on graph direction and edge topology.
 */
export function autoLayoutGraph(graph: DiagramGraph): DiagramGraph {
  if (graph.nodes.length === 0) return graph;
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of graph.nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of graph.edges) {
    if (adj.has(e.from) && inDegree.has(e.to)) {
      adj.get(e.from)!.push(e.to);
      inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
    }
  }

  const level = new Map<string, number>();
  const queue: string[] = [];
  for (const n of graph.nodes) {
    if ((inDegree.get(n.id) ?? 0) === 0) {
      level.set(n.id, 0);
      queue.push(n.id);
    }
  }
  // Cycle fallback
  if (queue.length === 0) {
    level.set(graph.nodes[0].id, 0);
    queue.push(graph.nodes[0].id);
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curLvl = level.get(cur) ?? 0;
    for (const nxt of adj.get(cur) ?? []) {
      const nextLvl = Math.max(level.get(nxt) ?? 0, curLvl + 1);
      if (!level.has(nxt) || nextLvl > (level.get(nxt) ?? 0)) {
        if (nextLvl < graph.nodes.length) {
          level.set(nxt, nextLvl);
          queue.push(nxt);
        }
      }
    }
  }

  // Ensure any unvisited node gets placed
  for (const n of graph.nodes) {
    if (!level.has(n.id)) level.set(n.id, 0);
  }

  const layers = new Map<number, DiagramNode[]>();
  for (const n of graph.nodes) {
    const l = level.get(n.id) ?? 0;
    if (!layers.has(l)) layers.set(l, []);
    layers.get(l)!.push(n);
  }

  const maxLayer = Math.max(...Array.from(layers.keys()), 0);
  const horizontal = graph.direction === "LR" || graph.direction === "RL";
  const reverse = graph.direction === "RL" || graph.direction === "BT";

  const positioned = new Map<string, { x: number; y: number }>();
  for (const [lvl, list] of layers.entries()) {
    const effLvl = reverse ? maxLayer - lvl : lvl;
    list.forEach((node, idx) => {
      if (horizontal) {
        positioned.set(node.id, {
          x: snapToGrid(40 + effLvl * 260),
          y: snapToGrid(60 + idx * 120),
        });
      } else {
        positioned.set(node.id, {
          x: snapToGrid(40 + idx * 240),
          y: snapToGrid(60 + effLvl * 130),
        });
      }
    });
  }

  return {
    ...graph,
    nodes: graph.nodes.map((n) => {
      const pos = positioned.get(n.id);
      return pos ? { ...n, x: pos.x, y: pos.y } : n;
    }),
  };
}

function parseNodeToken(raw: string): { id: string; label?: string; shape?: DiagramShape } | null {
  const s = raw.trim();
  if (!s) return null;

  const patterns: { rx: RegExp; shape: DiagramShape }[] = [
    { rx: /^([A-Za-z0-9_]+)\s*\[\(([\s\S]*?)\)\]$/, shape: "cylinder" },
    { rx: /^([A-Za-z0-9_]+)\s*\(\(([\s\S]*?)\)\)$/, shape: "circle" },
    { rx: /^([A-Za-z0-9_]+)\s*\(\[([\s\S]*?)\]\)$/, shape: "stadium" },
    { rx: /^([A-Za-z0-9_]+)\s*\[\[([\s\S]*?)\]\]$/, shape: "subroutine" },
    { rx: /^([A-Za-z0-9_]+)\s*\{\{([\s\S]*?)\}\}$/, shape: "hexagon" },
    { rx: /^([A-Za-z0-9_]+)\s*\{([\s\S]*?)\}$/, shape: "diamond" },
    { rx: /^([A-Za-z0-9_]+)\s*\(([\s\S]*?)\)$/, shape: "rounded" },
    { rx: /^([A-Za-z0-9_]+)\s*\[([\s\S]*?)\]$/, shape: "rect" },
    { rx: /^([A-Za-z0-9_]+)$/, shape: "rect" },
  ];

  for (const { rx, shape } of patterns) {
    const m = s.match(rx);
    if (m) {
      if (m[2] !== undefined) {
        return { id: m[1], label: unescapeMermaidLabel(m[2]), shape };
      }
      return { id: m[1] };
    }
  }
  return null;
}

/**
 * Parses Mermaid flowchart / graph code into a DiagramGraph while preserving
 * existing node coordinates where IDs match. Returns null for non-flowchart
 * diagrams (e.g. sequenceDiagram, stateDiagram-v2) so callers can leave them untouched.
 */
export function parseMermaidFlowchart(
  code: string,
  prevGraph?: DiagramGraph | null
): DiagramGraph | null {
  const rawLines = code.split(/\r?\n/);
  let direction: DiagramDirection | null = null;

  const nodeMap = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];
  const styleMap = new Map<string, Partial<DiagramNode>>();
  const alignMap = new Map<string, TextAlign>();
  const posMap = new Map<string, { x: number; y: number }>();
  const edgeStyleMap = new Map<number, { color?: string; thick?: boolean }>();

  const prevNodes = new Map<string, DiagramNode>();
  prevGraph?.nodes.forEach((n) => prevNodes.set(n.id, n));

  const ensureNode = (token: { id: string; label?: string; shape?: DiagramShape }) => {
    const existing = nodeMap.get(token.id);
    if (existing) {
      if (token.label !== undefined) existing.label = token.label;
      if (token.shape !== undefined) existing.shape = token.shape;
      return existing;
    }
    const prev = prevNodes.get(token.id);
    const created: DiagramNode = {
      id: token.id,
      label: token.label ?? prev?.label ?? token.id,
      shape: token.shape ?? prev?.shape ?? "rect",
      x: prev?.x ?? 0,
      y: prev?.y ?? 0,
      width: prev?.width ?? (token.shape === "circle" ? 100 : 160),
      height: prev?.height ?? (token.shape === "diamond" ? 80 : 60),
    };
    nodeMap.set(token.id, created);
    return created;
  };

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Preserve alignment & manual position comment metadata
    const alignComment = line.match(/^%%\s*yensea-align:\s*(.+)$/i);
    if (alignComment) {
      for (const pair of alignComment[1].split(",")) {
        const [id, align] = pair.split("=").map((s) => s.trim());
        if (id && (align === "left" || align === "center" || align === "right")) {
          alignMap.set(id, align);
        }
      }
      continue;
    }
    const posComment = line.match(/^%%\s*yensea-pos:\s*(.+)$/i);
    if (posComment) {
      for (const pair of posComment[1].split(";")) {
        const [id, coords] = pair.split("=").map((s) => s.trim());
        if (!id || !coords) continue;
        const [xs, ys] = coords.split(",").map((s) => parseInt(s.trim(), 10));
        if (Number.isFinite(xs) && Number.isFinite(ys)) {
          posMap.set(id, { x: xs, y: ys });
        }
      }
      continue;
    }
    if (line.startsWith("%%")) continue;

    if (!direction) {
      const hdr = line.match(/^(?:flowchart|graph)\s+(LR|RL|TB|TD|BT)\b/i);
      if (hdr) {
        const d = hdr[1].toUpperCase();
        direction = d === "TD" ? "TB" : (d as DiagramDirection);
        continue;
      }
      // First non-comment line is not a flowchart/graph
      return null;
    }

    // Abort visual parsing if unsupported advanced Mermaid blocks appear
    if (/^(subgraph|end|click)\b/i.test(line)) {
      return null;
    }

    // Parse style <id> key:val,...
    const styleMatch = line.match(/^style\s+([A-Za-z0-9_]+)\s+(.+)$/i);
    if (styleMatch) {
      const id = styleMatch[1];
      const patch: Partial<DiagramNode> = styleMap.get(id) ?? {};
      for (const part of styleMatch[2].split(",")) {
        const idx = part.indexOf(":");
        if (idx < 0) continue;
        const k = part.slice(0, idx).trim().toLowerCase();
        const v = part.slice(idx + 1).trim();
        if (k === "fill") patch.fill = v;
        else if (k === "stroke") patch.stroke = v;
        else if (k === "color") patch.textColor = v;
        else if (k === "font-weight" && v === "bold") patch.fontWeight = "bold";
        else if (k === "stroke-dasharray") patch.strokeStyle = "dashed";
        else if (k === "stroke-width") {
          const n = parseInt(v, 10);
          if (n >= 3) patch.strokeWidth = 3;
          else if (n === 2) patch.strokeWidth = 2;
          else patch.strokeWidth = 1;
        } else if (k === "font-size") {
          const n = parseInt(v, 10);
          if ([11, 12, 14, 16, 18].includes(n)) patch.fontSize = n as 11 | 12 | 14 | 16 | 18;
        }
      }
      styleMap.set(id, patch);
      continue;
    }

    // Parse linkStyle <idx> ...
    const linkMatch = line.match(/^linkStyle\s+(\d+)\s+(.+)$/i);
    if (linkMatch) {
      const idx = parseInt(linkMatch[1], 10);
      const patch: { color?: string; thick?: boolean } = {};
      for (const part of linkMatch[2].split(",")) {
        const cIdx = part.indexOf(":");
        if (cIdx < 0) continue;
        const k = part.slice(0, cIdx).trim().toLowerCase();
        const v = part.slice(cIdx + 1).trim();
        if (k === "stroke") patch.color = v;
        else if (k === "stroke-width" && parseInt(v, 10) >= 3) patch.thick = true;
      }
      edgeStyleMap.set(idx, patch);
      continue;
    }

    // Parse edges with optional |label|
    const edgeMatch = line.match(
      /^(.+?)\s*(<-\.->|<==>|<-->|-\.->|==>|-->|-\.-o|==o|--o|-\.-|===|---)(?:\|([^|]*)\|)?\s*(.+)$/
    );
    if (edgeMatch) {
      const fromTok = parseNodeToken(edgeMatch[1]);
      const conn = edgeMatch[2];
      const lbl = edgeMatch[3] !== undefined ? unescapeMermaidLabel(edgeMatch[3]) : undefined;
      const toTok = parseNodeToken(edgeMatch[4]);
      if (fromTok && toTok) {
        const fromNode = ensureNode(fromTok);
        const toNode = ensureNode(toTok);
        const lineStyle: EdgeLineStyle = conn.includes(".")
          ? "dashed"
          : conn.includes("=")
            ? "thick"
            : "solid";
        const arrow: EdgeArrow = conn.startsWith("<")
          ? "bidirectional"
          : conn.endsWith("o")
            ? "circle"
            : conn.endsWith(">")
              ? "arrow"
              : "open";
        edges.push({
          id: `e_${edges.length + 1}_${fromNode.id}_${toNode.id}`,
          from: fromNode.id,
          to: toNode.id,
          label: lbl,
          arrow,
          lineStyle,
        });
        continue;
      }
    }

    // Standalone node declaration
    const solo = parseNodeToken(line);
    if (solo) {
      ensureNode(solo);
    }
  }

  if (!direction) return null;

  // Apply styles, alignment hints & saved manual positions
  for (const [id, node] of nodeMap.entries()) {
    const patch = styleMap.get(id);
    if (patch) Object.assign(node, patch);
    const align = alignMap.get(id);
    if (align) node.textAlign = align;
    const savedPos = posMap.get(id);
    if (savedPos) {
      node.x = savedPos.x;
      node.y = savedPos.y;
    }
  }
  edges.forEach((edge, idx) => {
    const st = edgeStyleMap.get(idx);
    if (st?.color) edge.color = st.color;
    if (st?.thick) edge.lineStyle = "thick";
  });

  const nodes = Array.from(nodeMap.values());
  const graph: DiagramGraph = { direction, nodes, edges };

  // Auto-layout if any node lacks coordinates (e.g., fresh load or new node typed in code)
  const needsLayout = nodes.some(
    (n) => !posMap.has(n.id) && (!prevNodes.has(n.id) || (n.x === 0 && n.y === 0))
  );
  return needsLayout ? autoLayoutGraph(graph) : graph;
}

function pumlKeywordToShape(kw: string): DiagramShape {
  switch (kw.toLowerCase()) {
    case "database":
      return "cylinder";
    case "usecase":
      return "circle";
    case "hexagon":
      return "hexagon";
    case "card":
      return "stadium";
    case "component":
      return "subroutine";
    default:
      return "rect";
  }
}

/**
 * Lightweight offline PlantUML parser supporting architecture/component graphs
 * emitted by serializeToPlantUml() so users can edit PlantUML code directly
 * with live 2-way visual canvas sync (zero external plantuml.com calls).
 */
export function parsePlantUml(
  pumlCode: string,
  prevGraph?: DiagramGraph | null
): DiagramGraph | null {
  const lines = pumlCode.split(/\r?\n/);
  let direction: DiagramDirection = prevGraph?.direction ?? "LR";
  let defaultAlign: TextAlign | undefined;

  const nodeMap = new Map<string, DiagramNode>();
  const posMap = new Map<string, { x: number; y: number }>();
  const edges: DiagramEdge[] = [];
  const prevNodes = new Map<string, DiagramNode>();
  prevGraph?.nodes.forEach((n) => prevNodes.set(n.id, n));

  const ensureNode = (id: string, label?: string, shape?: DiagramShape): DiagramNode => {
    const existing = nodeMap.get(id);
    if (existing) {
      if (label !== undefined) existing.label = label;
      if (shape !== undefined) existing.shape = shape;
      return existing;
    }
    const prev = prevNodes.get(id);
    const created: DiagramNode = {
      id,
      label: label ?? prev?.label ?? id,
      shape: shape ?? prev?.shape ?? "rect",
      x: prev?.x ?? 0,
      y: prev?.y ?? 0,
      width: prev?.width ?? (shape === "circle" ? 100 : 160),
      height: prev?.height ?? (shape === "diamond" ? 80 : 60),
      textAlign: prev?.textAlign ?? defaultAlign,
    };
    nodeMap.set(id, created);
    return created;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || /^@(startuml|enduml)\b/i.test(line)) continue;
    const posComment = line.match(/^'\s*yensea-pos:\s*(.+)$/i);
    if (posComment) {
      for (const pair of posComment[1].split(";")) {
        const [id, coords] = pair.split("=").map((s) => s.trim());
        if (!id || !coords) continue;
        const [xs, ys] = coords.split(",").map((s) => parseInt(s.trim(), 10));
        if (Number.isFinite(xs) && Number.isFinite(ys)) {
          posMap.set(id, { x: xs, y: ys });
        }
      }
      continue;
    }
    if (line.startsWith("'")) continue;

    if (/^left\s+to\s+right\s+direction/i.test(line)) {
      direction = "LR";
      continue;
    }
    if (/^top\s+to\s+bottom\s+direction/i.test(line)) {
      direction = "TB";
      continue;
    }
    const alignMatch = line.match(/^skinparam\s+defaultTextAlignment\s+(left|center|right)/i);
    if (alignMatch) {
      defaultAlign = alignMatch[1].toLowerCase() as TextAlign;
      continue;
    }
    if (/^skinparam\b/i.test(line)) continue;

    // Node declaration: rectangle "<b>Label</b>" as Id #fill;line:#stroke;line.dashed;line.bold
    const nodeMatch = line.match(
      /^(rectangle|database|usecase|hexagon|card|component|node|cloud|artifact)\s+"([^"]*)"\s+as\s+([A-Za-z0-9_]+)(?:\s+([^\s]+))?$/i
    );
    if (nodeMatch) {
      const shape = pumlKeywordToShape(nodeMatch[1]);
      let rawLabel = nodeMatch[2];
      const id = nodeMatch[3];
      const styleStr = nodeMatch[4] ?? "";

      let textColor: string | undefined;
      let fontWeight: "normal" | "bold" | undefined;
      let fontSize: 11 | 12 | 14 | 16 | 18 | undefined;

      const colorTag = rawLabel.match(/<color:(#[0-9a-fA-F]{3,8})>([\s\S]*?)<\/color>/i);
      if (colorTag) {
        textColor = colorTag[1];
        rawLabel = rawLabel.replace(colorTag[0], colorTag[2]);
      }
      if (/<b>([\s\S]*?)<\/b>/i.test(rawLabel)) {
        fontWeight = "bold";
        rawLabel = rawLabel.replace(/<\/?b>/gi, "");
      }
      const sizeTag = rawLabel.match(/<size:(\d+)>([\s\S]*?)<\/size>/i);
      if (sizeTag) {
        const n = parseInt(sizeTag[1], 10);
        if ([11, 12, 14, 16, 18].includes(n)) fontSize = n as 11 | 12 | 14 | 16 | 18;
        rawLabel = rawLabel.replace(sizeTag[0], sizeTag[2]);
      }

      const node = ensureNode(id, rawLabel.replace(/\\n/g, "\n"), shape);
      if (textColor) node.textColor = textColor;
      if (fontWeight) node.fontWeight = fontWeight;
      if (fontSize) node.fontSize = fontSize;
      if (defaultAlign && !prevNodes.get(id)?.textAlign) node.textAlign = defaultAlign;

      if (styleStr) {
        const cleaned = styleStr.replace(/^#/, "");
        for (const tok of cleaned.split(";")) {
          if (/^[0-9a-fA-F]{3,8}$/.test(tok)) node.fill = `#${tok}`;
          else if (/^#[0-9a-fA-F]{3,8}$/.test(tok)) node.fill = tok;
          else if (/^back:#?[0-9a-fA-F]{3,8}$/i.test(tok)) {
            node.fill = `#${tok.slice(5).replace(/^#/, "")}`;
          } else if (/^line:#?[0-9a-fA-F]{3,8}$/i.test(tok)) {
            node.stroke = `#${tok.slice(5).replace(/^#/, "")}`;
          } else if (/^text:#?[0-9a-fA-F]{3,8}$/i.test(tok)) {
            node.textColor = `#${tok.slice(5).replace(/^#/, "")}`;
          } else if (/^line\.dashed$/i.test(tok)) node.strokeStyle = "dashed";
          else if (/^line\.bold$/i.test(tok)) node.strokeWidth = 2;
        }
      }
      continue;
    }

    // Edge declaration: A --> B : label  |  A .[#hex,dashed,bold].> B : label
    const edgeMatch = line.match(
      /^([A-Za-z0-9_]+)\s+(<?[-.]+(?:\[([^\]]*)\])?[-.]+[>o]?)\s+([A-Za-z0-9_]+)(?:\s*:\s*(.+))?$/
    );
    if (edgeMatch) {
      const fromId = edgeMatch[1];
      const conn = edgeMatch[2];
      const attrs = edgeMatch[3] ?? "";
      const toId = edgeMatch[4];
      const lbl = edgeMatch[5]?.trim();
      ensureNode(fromId);
      ensureNode(toId);

      let color: string | undefined;
      let lineStyle: EdgeLineStyle = conn.includes(".") ? "dashed" : "solid";
      for (const part of attrs.split(",").map((s) => s.trim())) {
        if (/^#[0-9a-fA-F]{3,8}$/.test(part)) color = part;
        else if (/^dashed$/i.test(part)) lineStyle = "dashed";
        else if (/^bold$/i.test(part)) lineStyle = "thick";
      }
      const arrow: EdgeArrow = conn.startsWith("<")
        ? "bidirectional"
        : conn.endsWith("o")
          ? "circle"
          : conn.endsWith(">")
            ? "arrow"
            : "open";

      edges.push({
        id: `e_${edges.length + 1}_${fromId}_${toId}`,
        from: fromId,
        to: toId,
        label: lbl || undefined,
        arrow,
        lineStyle,
        color,
      });
    }
  }

  for (const [id, node] of nodeMap.entries()) {
    const savedPos = posMap.get(id);
    if (savedPos) {
      node.x = savedPos.x;
      node.y = savedPos.y;
    }
  }
  const nodes = Array.from(nodeMap.values());
  if (nodes.length === 0) return null;
  const graph: DiagramGraph = { direction, nodes, edges };
  const needsLayout = nodes.some(
    (n) => !posMap.has(n.id) && (!prevNodes.has(n.id) || (n.x === 0 && n.y === 0))
  );
  return needsLayout ? autoLayoutGraph(graph) : graph;
}
