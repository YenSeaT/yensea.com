"use client";

import { useEffect, useRef, useState } from "react";
import {
  DIAGRAM_PALETTE_SWATCHES,
  SHAPE_LABELS,
  autoLayoutGraph,
  sanitizeId,
  snapToGrid,
  type DiagramDirection,
  type DiagramEdge,
  type DiagramGraph,
  type DiagramNode,
  type DiagramShape,
  type EdgeArrow,
  type EdgeLineStyle,
  type TextAlign,
} from "@/lib/diagramStudio";

interface DiagramCanvasProps {
  graph: DiagramGraph;
  isDark: boolean;
  zoom: number;
  onChange: (next: DiagramGraph) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

type Selection = { kind: "node"; id: string } | { kind: "edge"; id: string } | null;

const SHAPES: DiagramShape[] = [
  "rect",
  "rounded",
  "diamond",
  "cylinder",
  "circle",
  "stadium",
  "hexagon",
  "subroutine",
];

function getAnchorPoint(
  node: DiagramNode,
  targetX: number,
  targetY: number
): { x: number; y: number } {
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  const dx = targetX - cx;
  const dy = targetY - cy;
  if (Math.abs(dx) * node.height > Math.abs(dy) * node.width) {
    return { x: dx >= 0 ? node.x + node.width : node.x, y: cy };
  }
  return { x: cx, y: dy >= 0 ? node.y + node.height : node.y };
}

function getEdgePath(from: DiagramNode, to: DiagramNode): {
  d: string;
  midX: number;
  midY: number;
} {
  const fc = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const tc = { x: to.x + to.width / 2, y: to.y + to.height / 2 };
  const p1 = getAnchorPoint(from, tc.x, tc.y);
  const p2 = getAnchorPoint(to, fc.x, fc.y);

  const horizontal = Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y);
  if (horizontal) {
    const dx = Math.max(40, Math.abs(p2.x - p1.x) * 0.45);
    const c1x = p2.x >= p1.x ? p1.x + dx : p1.x - dx;
    const c2x = p2.x >= p1.x ? p2.x - dx : p2.x + dx;
    return {
      d: `M ${p1.x} ${p1.y} C ${c1x} ${p1.y}, ${c2x} ${p2.y}, ${p2.x} ${p2.y}`,
      midX: (p1.x + p2.x) / 2,
      midY: (p1.y + p2.y) / 2,
    };
  }
  const dy = Math.max(40, Math.abs(p2.y - p1.y) * 0.45);
  const c1y = p2.y >= p1.y ? p1.y + dy : p1.y - dy;
  const c2y = p2.y >= p1.y ? p2.y - dy : p2.y + dy;
  return {
    d: `M ${p1.x} ${p1.y} C ${p1.x} ${c1y}, ${p2.x} ${c2y}, ${p2.x} ${p2.y}`,
    midX: (p1.x + p2.x) / 2,
    midY: (p1.y + p2.y) / 2,
  };
}

function renderNodeShape(
  node: DiagramNode,
  fill: string,
  stroke: string,
  strokeWidth: number,
  dashArray?: string
) {
  const { x, y, width: w, height: h } = node;
  const common = {
    fill,
    stroke,
    strokeWidth,
    strokeDasharray: dashArray,
  };

  switch (node.shape) {
    case "rounded":
      return <rect x={x} y={y} width={w} height={h} rx={10} ry={10} {...common} />;
    case "stadium":
      return <rect x={x} y={y} width={w} height={h} rx={h / 2} ry={h / 2} {...common} />;
    case "circle":
      return (
        <ellipse cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...common} />
      );
    case "diamond": {
      const pts = `${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`;
      return <polygon points={pts} {...common} />;
    }
    case "hexagon": {
      const inset = Math.min(20, w * 0.16);
      const pts = `${x + inset},${y} ${x + w - inset},${y} ${x + w},${y + h / 2} ${x + w - inset},${y + h} ${x + inset},${y + h} ${x},${y + h / 2}`;
      return <polygon points={pts} {...common} />;
    }
    case "cylinder": {
      const ry = Math.min(10, h * 0.18);
      return (
        <g>
          <path
            d={`M ${x} ${y + ry} L ${x} ${y + h - ry} A ${w / 2} ${ry} 0 0 0 ${x + w} ${y + h - ry} L ${x + w} ${y + ry} Z`}
            {...common}
          />
          <ellipse cx={x + w / 2} cy={y + ry} rx={w / 2} ry={ry} {...common} />
        </g>
      );
    }
    case "subroutine":
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} rx={2} {...common} />
          <line x1={x + 12} y1={y} x2={x + 12} y2={y + h} stroke={stroke} strokeWidth={strokeWidth} />
          <line x1={x + w - 12} y1={y} x2={x + w - 12} y2={y + h} stroke={stroke} strokeWidth={strokeWidth} />
        </g>
      );
    case "rect":
    default:
      return <rect x={x} y={y} width={w} height={h} rx={3} {...common} />;
  }
}

export function DiagramCanvas({ graph, isDark, zoom, onChange, svgRef }: DiagramCanvasProps) {
  const internalSvgRef = useRef<SVGSVGElement | null>(null);
  const activeSvgRef = svgRef ?? internalSvgRef;

  const [selection, setSelection] = useState<Selection>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [gridSnap, setGridSnap] = useState(true);
  const [editing, setEditing] = useState<{ kind: "node" | "edge"; id: string; text: string } | null>(null);

  // Dragging node
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Drawing edge from port
  const [connectState, setConnectState] = useState<{
    fromId: string;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  const selectedNode =
    selection?.kind === "node" ? graph.nodes.find((n) => n.id === selection.id) ?? null : null;
  const selectedEdge =
    selection?.kind === "edge" ? graph.edges.find((e) => e.id === selection.id) ?? null : null;

  // Delete key removes selected node or edge
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editing) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.key === "Delete" || e.key === "Backspace") && selection) {
        e.preventDefault();
        if (selection.kind === "node") {
          onChange({
            ...graph,
            nodes: graph.nodes.filter((n) => n.id !== selection.id),
            edges: graph.edges.filter((ed) => ed.from !== selection.id && ed.to !== selection.id),
          });
        } else {
          onChange({
            ...graph,
            edges: graph.edges.filter((ed) => ed.id !== selection.id),
          });
        }
        setSelection(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editing, graph, onChange, selection]);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = activeSvgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scale = zoom / 100;
    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale,
    };
  };

  const addShape = (shape: DiagramShape) => {
    let idx = graph.nodes.length + 1;
    let id = sanitizeId(`node${idx}`);
    while (graph.nodes.some((n) => n.id === id)) {
      idx++;
      id = sanitizeId(`node${idx}`);
    }
    const baseOffset = (graph.nodes.length % 5) * 30;
    const node: DiagramNode = {
      id,
      label: SHAPE_LABELS[shape],
      shape,
      x: snapToGrid(100 + baseOffset),
      y: snapToGrid(100 + baseOffset),
      width: shape === "circle" ? 100 : 160,
      height: shape === "diamond" ? 80 : 60,
      textAlign: "center",
    };
    onChange({ ...graph, nodes: [...graph.nodes, node] });
    setSelection({ kind: "node", id });
  };

  const updateNode = (id: string, patch: Partial<DiagramNode>) => {
    onChange({
      ...graph,
      nodes: graph.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    });
  };

  const updateEdge = (id: string, patch: Partial<DiagramEdge>) => {
    onChange({
      ...graph,
      edges: graph.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const commitInlineEdit = () => {
    if (!editing) return;
    if (editing.kind === "node") {
      updateNode(editing.id, { label: editing.text.trim() || "Node" });
    } else {
      updateEdge(editing.id, { label: editing.text.trim() || undefined });
    }
    setEditing(null);
  };

  // Compute dynamic SVG canvas size so scrolled diagrams never clip
  const maxX = Math.max(960, ...graph.nodes.map((n) => n.x + n.width + 140));
  const maxY = Math.max(540, ...graph.nodes.map((n) => n.y + n.height + 140));

  const defaultFill = isDark ? "#1e293b" : "#f8fafc";
  const defaultStroke = isDark ? "#64748b" : "#334155";
  const defaultText = isDark ? "#f1f5f9" : "#0f172a";
  const defaultEdge = isDark ? "#94a3b8" : "#475569";

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-[var(--t-bg)]">
      {/* LEFT SHAPE PALETTE */}
      <aside className="flex w-28 shrink-0 flex-col gap-1.5 overflow-y-auto border-r border-[var(--t-border)] bg-[var(--t-surface)] p-2 font-mono text-[10px]">
        <div className="px-1 font-bold uppercase tracking-wider text-[var(--t-text-muted)]">
          Shapes
        </div>
        {SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            onClick={() => addShape(shape)}
            title={`Add ${SHAPE_LABELS[shape]} node`}
            className="flex flex-col items-center gap-1 rounded-md border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-1.5 py-2 text-[var(--t-text)] transition-colors hover:border-[var(--t-accent)] hover:bg-[var(--t-accent-soft)]"
          >
            <svg width="44" height="24" viewBox="0 0 44 24" className="stroke-current">
              {shape === "rect" && <rect x="4" y="4" width="36" height="16" rx="1" fill="none" strokeWidth="1.5" />}
              {shape === "rounded" && <rect x="4" y="4" width="36" height="16" rx="5" fill="none" strokeWidth="1.5" />}
              {shape === "stadium" && <rect x="4" y="4" width="36" height="16" rx="8" fill="none" strokeWidth="1.5" />}
              {shape === "circle" && <ellipse cx="22" cy="12" rx="13" ry="9" fill="none" strokeWidth="1.5" />}
              {shape === "diamond" && <polygon points="22,2 40,12 22,22 4,12" fill="none" strokeWidth="1.5" />}
              {shape === "hexagon" && <polygon points="10,3 34,3 41,12 34,21 10,21 3,12" fill="none" strokeWidth="1.5" />}
              {shape === "cylinder" && (
                <>
                  <ellipse cx="22" cy="6" rx="14" ry="3.5" fill="none" strokeWidth="1.5" />
                  <path d="M8 6 v12 a14 3.5 0 0 0 28 0 v-12" fill="none" strokeWidth="1.5" />
                </>
              )}
              {shape === "subroutine" && (
                <>
                  <rect x="4" y="4" width="36" height="16" rx="1" fill="none" strokeWidth="1.5" />
                  <line x1="9" y1="4" x2="9" y2="20" strokeWidth="1.5" />
                  <line x1="35" y1="4" x2="35" y2="20" strokeWidth="1.5" />
                </>
              )}
            </svg>
            <span className="truncate">{SHAPE_LABELS[shape]}</span>
          </button>
        ))}

        <div className="mt-2 border-t border-[var(--t-border-subtle)] pt-2">
          <div className="mb-1 px-1 font-bold uppercase tracking-wider text-[var(--t-text-muted)]">
            Layout
          </div>
          <select
            aria-label="Flow direction"
            value={graph.direction}
            onChange={(e) => {
              const dir = e.target.value as DiagramDirection;
              onChange(autoLayoutGraph({ ...graph, direction: dir }));
            }}
            className="mb-1.5 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5 py-1 text-[10px] text-[var(--t-text)]"
          >
            <option value="LR">LR (→)</option>
            <option value="TB">TB (↓)</option>
            <option value="RL">RL (←)</option>
            <option value="BT">BT (↑)</option>
          </select>
          <button
            type="button"
            onClick={() => onChange(autoLayoutGraph(graph))}
            className="mb-1.5 w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-1.5 py-1 text-[10px] font-semibold hover:border-[var(--t-accent)]"
          >
            Auto Layout
          </button>
          <label className="flex cursor-pointer items-center gap-1 px-1 text-[10px] text-[var(--t-text-muted)]">
            <input
              type="checkbox"
              checked={gridSnap}
              onChange={(e) => setGridSnap(e.target.checked)}
              className="accent-[var(--t-accent)]"
            />
            <span>Snap Grid</span>
          </label>
        </div>
      </aside>

      {/* CENTER SVG CANVAS */}
      <div className="relative min-h-0 flex-1 overflow-auto">
        <svg
          ref={activeSvgRef}
          width={maxX}
          height={maxY}
          viewBox={`0 0 ${maxX} ${maxY}`}
          xmlns="http://www.w3.org/2000/svg"
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: "0 0",
          }}
          className="block select-none"
          onPointerMove={(e) => {
            if (dragRef.current) {
              const pt = toSvgCoords(e.clientX, e.clientY);
              const nx = dragRef.current.origX + (pt.x - dragRef.current.startX);
              const ny = dragRef.current.origY + (pt.y - dragRef.current.startY);
              updateNode(dragRef.current.id, {
                x: Math.max(10, gridSnap ? snapToGrid(nx) : nx),
                y: Math.max(10, gridSnap ? snapToGrid(ny) : ny),
              });
            } else if (connectState) {
              const pt = toSvgCoords(e.clientX, e.clientY);
              setConnectState((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
            }
          }}
          onPointerUp={(e) => {
            if (dragRef.current) {
              dragRef.current = null;
            }
            if (connectState) {
              const pt = toSvgCoords(e.clientX, e.clientY);
              const target = graph.nodes.find(
                (n) =>
                  n.id !== connectState.fromId &&
                  pt.x >= n.x &&
                  pt.x <= n.x + n.width &&
                  pt.y >= n.y &&
                  pt.y <= n.y + n.height
              );
              if (target) {
                const newEdge: DiagramEdge = {
                  id: `e_${Date.now()}`,
                  from: connectState.fromId,
                  to: target.id,
                  arrow: "arrow",
                  lineStyle: "solid",
                };
                onChange({ ...graph, edges: [...graph.edges, newEdge] });
                setSelection({ kind: "edge", id: newEdge.id });
              }
              setConnectState(null);
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget || (e.target as Element).getAttribute("data-bg") === "1") {
              setSelection(null);
              if (editing) commitInlineEdit();
            }
          }}
        >
          <defs>
            <pattern id="ys-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.9" fill={isDark ? "#334155" : "#cbd5e1"} />
            </pattern>
            <marker
              id="ys-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="context-stroke" />
            </marker>
            <marker
              id="ys-circle"
              viewBox="0 0 10 10"
              refX="5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <circle cx="5" cy="5" r="3.5" fill={isDark ? "#0f172a" : "#ffffff"} stroke="context-stroke" strokeWidth="1.5" />
            </marker>
          </defs>

          <rect width={maxX} height={maxY} fill="url(#ys-grid)" data-bg="1" />

          {/* EDGES */}
          {graph.edges.map((edge) => {
            const fromNode = graph.nodes.find((n) => n.id === edge.from);
            const toNode = graph.nodes.find((n) => n.id === edge.to);
            if (!fromNode || !toNode) return null;
            const { d, midX, midY } = getEdgePath(fromNode, toNode);
            const isSel = selection?.kind === "edge" && selection.id === edge.id;
            const stroke = isSel ? "#2563eb" : edge.color || defaultEdge;
            const sw = edge.lineStyle === "thick" ? 3 : isSel ? 2.5 : 1.75;
            const dash = edge.lineStyle === "dashed" ? "6 4" : undefined;

            return (
              <g
                key={edge.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelection({ kind: "edge", id: edge.id });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditing({ kind: "edge", id: edge.id, text: edge.label ?? "" });
                }}
              >
                {/* Hit area */}
                <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={sw}
                  strokeDasharray={dash}
                  markerEnd={
                    edge.arrow === "arrow" || edge.arrow === "bidirectional"
                      ? "url(#ys-arrow)"
                      : edge.arrow === "circle"
                        ? "url(#ys-circle)"
                        : undefined
                  }
                  markerStart={edge.arrow === "bidirectional" ? "url(#ys-arrow)" : undefined}
                />
                {edge.label && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-Math.max(24, edge.label.length * 3.6 + 8)}
                      y={-10}
                      width={Math.max(48, edge.label.length * 7.2 + 16)}
                      height={20}
                      rx={4}
                      fill={isDark ? "#0f172a" : "#ffffff"}
                      stroke={isSel ? "#2563eb" : isDark ? "#334155" : "#cbd5e1"}
                      strokeWidth={1}
                    />
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      fontSize={11}
                      fontFamily="ui-sans-serif, system-ui, sans-serif"
                      fill={edge.color || defaultText}
                    >
                      {edge.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* RUBBER-BAND EDGE WHILE CONNECTING */}
          {connectState && (
            <line
              x1={connectState.startX}
              y1={connectState.startY}
              x2={connectState.curX}
              y2={connectState.curY}
              stroke="#2563eb"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          )}

          {/* NODES */}
          {graph.nodes.map((node) => {
            const isSel = selection?.kind === "node" && selection.id === node.id;
            const isHov = hoveredNodeId === node.id;
            const fill = node.fill || defaultFill;
            const stroke = isSel ? "#2563eb" : node.stroke || defaultStroke;
            const sw = isSel ? Math.max(2, node.strokeWidth ?? 1.5) : (node.strokeWidth ?? 1.5);
            const dash = node.strokeStyle === "dashed" ? "6 4" : undefined;
            const textColor = node.textColor || defaultText;
            const fontSize = node.fontSize ?? 12;
            const fontWeight = node.fontWeight === "bold" ? 700 : 500;
            const align: TextAlign = node.textAlign ?? "center";

            const lines = node.label.split(/\r?\n/);
            const lineHeight = fontSize * 1.3;
            const startY =
              node.y + node.height / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize * 0.35;
            const padX = node.shape === "subroutine" ? 18 : node.shape === "diamond" ? 26 : 12;
            const textX =
              align === "left"
                ? node.x + padX
                : align === "right"
                  ? node.x + node.width - padX
                  : node.x + node.width / 2;
            const anchor = align === "left" ? "start" : align === "right" ? "end" : "middle";

            const ports = [
              { x: node.x + node.width / 2, y: node.y },
              { x: node.x + node.width, y: node.y + node.height / 2 },
              { x: node.x + node.width / 2, y: node.y + node.height },
              { x: node.x, y: node.y + node.height / 2 },
            ];

            return (
              <g
                key={node.id}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId((cur) => (cur === node.id ? null : cur))}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const pt = toSvgCoords(e.clientX, e.clientY);
                  dragRef.current = {
                    id: node.id,
                    startX: pt.x,
                    startY: pt.y,
                    origX: node.x,
                    origY: node.y,
                  };
                  setSelection({ kind: "node", id: node.id });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditing({ kind: "node", id: node.id, text: node.label });
                }}
                className="cursor-move"
              >
                {renderNodeShape(node, fill, stroke, sw, dash)}
                <text
                  fontSize={fontSize}
                  fontWeight={fontWeight}
                  fill={textColor}
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                  textAnchor={anchor}
                  className="pointer-events-none"
                >
                  {lines.map((ln, idx) => (
                    <tspan key={idx} x={textX} y={startY + idx * lineHeight}>
                      {ln}
                    </tspan>
                  ))}
                </text>

                {/* Connection ports on hover / selection */}
                {(isSel || isHov || connectState?.fromId === node.id) &&
                  ports.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={p.x}
                      cy={p.y}
                      r={5}
                      fill="#2563eb"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      className="cursor-crosshair"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setConnectState({
                          fromId: node.id,
                          startX: p.x,
                          startY: p.y,
                          curX: p.x,
                          curY: p.y,
                        });
                      }}
                    />
                  ))}
              </g>
            );
          })}
        </svg>

        {/* INLINE LABEL EDIT POPOVER */}
        {editing && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4">
            <div className="w-full max-w-xs space-y-2 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-3 shadow-2xl">
              <div className="font-mono text-[10px] font-bold uppercase text-[var(--t-text-muted)]">
                Edit {editing.kind === "node" ? "Node" : "Edge"} Label
              </div>
              <textarea
                autoFocus
                rows={3}
                value={editing.text}
                onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditing(null);
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    commitInlineEdit();
                  }
                }}
                className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-2 font-mono text-xs text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
              />
              <div className="flex justify-end gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded border border-[var(--t-border)] px-2.5 py-1 text-[var(--t-text-muted)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={commitInlineEdit}
                  className="rounded bg-[var(--t-accent)] px-2.5 py-1 font-semibold text-white"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBTLE BOTTOM HINT */}
        <div className="pointer-events-none sticky bottom-2 left-2 ml-2 inline-block rounded-full border border-[var(--t-border-subtle)] bg-[var(--t-surface)]/90 px-2.5 py-1 font-mono text-[10px] text-[var(--t-text-muted)] backdrop-blur-xs">
          Drag shapes to move · Drag blue dot to connect · Double-click to edit text · Del removes
        </div>
      </div>

      {/* RIGHT STYLE INSPECTOR */}
      {(selectedNode || selectedEdge) && (
        <aside className="flex w-56 shrink-0 flex-col gap-3 overflow-y-auto border-l border-[var(--t-border)] bg-[var(--t-surface)] p-3 font-mono text-[11px]">
          <div className="flex items-center justify-between border-b border-[var(--t-border-subtle)] pb-1.5">
            <span className="font-bold uppercase text-[var(--t-text)]">
              {selectedNode ? "Node Style" : "Edge Style"}
            </span>
            <button
              type="button"
              onClick={() => setSelection(null)}
              className="text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
            >
              ×
            </button>
          </div>

          {selectedNode && (
            <>
              <label className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">Label</span>
                <textarea
                  rows={2}
                  value={selectedNode.label}
                  onChange={(e) => updateNode(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-xs text-[var(--t-text)]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">Shape</span>
                <select
                  value={selectedNode.shape}
                  onChange={(e) =>
                    updateNode(selectedNode.id, { shape: e.target.value as DiagramShape })
                  }
                  className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px] text-[var(--t-text)]"
                >
                  {SHAPES.map((s) => (
                    <option key={s} value={s}>
                      {SHAPE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>

              {/* Preset Color Swatches */}
              <div className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">Color Theme</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {DIAGRAM_PALETTE_SWATCHES.map((sw) => (
                    <button
                      key={sw.name}
                      type="button"
                      title={sw.name}
                      onClick={() =>
                        updateNode(selectedNode.id, {
                          fill: sw.fill || undefined,
                          stroke: sw.stroke || undefined,
                          textColor: sw.text || undefined,
                        })
                      }
                      style={{
                        backgroundColor: sw.fill || (isDark ? "#1e293b" : "#f8fafc"),
                        borderColor: sw.stroke || (isDark ? "#64748b" : "#334155"),
                      }}
                      className="h-6 rounded border-2 transition-transform hover:scale-105"
                    />
                  ))}
                </div>
              </div>

              {/* Custom Colors */}
              <div className="grid grid-cols-3 gap-1.5 text-[9px] text-[var(--t-text-muted)]">
                <label className="flex flex-col items-center gap-0.5">
                  <span>Fill</span>
                  <input
                    type="color"
                    value={selectedNode.fill || defaultFill}
                    onChange={(e) => updateNode(selectedNode.id, { fill: e.target.value })}
                    className="h-6 w-full cursor-pointer rounded border border-[var(--t-border)] bg-transparent p-0"
                  />
                </label>
                <label className="flex flex-col items-center gap-0.5">
                  <span>Border</span>
                  <input
                    type="color"
                    value={selectedNode.stroke || defaultStroke}
                    onChange={(e) => updateNode(selectedNode.id, { stroke: e.target.value })}
                    className="h-6 w-full cursor-pointer rounded border border-[var(--t-border)] bg-transparent p-0"
                  />
                </label>
                <label className="flex flex-col items-center gap-0.5">
                  <span>Text</span>
                  <input
                    type="color"
                    value={selectedNode.textColor || defaultText}
                    onChange={(e) => updateNode(selectedNode.id, { textColor: e.target.value })}
                    className="h-6 w-full cursor-pointer rounded border border-[var(--t-border)] bg-transparent p-0"
                  />
                </label>
              </div>

              {/* Text Alignment */}
              <div className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">
                  Text Alignment
                </span>
                <div className="grid grid-cols-3 gap-1 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5">
                  {(["left", "center", "right"] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => updateNode(selectedNode.id, { textAlign: a })}
                      className={`rounded py-1 text-[10px] capitalize ${
                        (selectedNode.textAlign ?? "center") === a
                          ? "bg-[var(--t-accent)] font-semibold text-white"
                          : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Weight & Size */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateNode(selectedNode.id, {
                      fontWeight: selectedNode.fontWeight === "bold" ? "normal" : "bold",
                    })
                  }
                  className={`rounded border px-2.5 py-1 text-[11px] font-bold ${
                    selectedNode.fontWeight === "bold"
                      ? "border-[var(--t-accent)] bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                      : "border-[var(--t-border)] bg-[var(--t-surface-2)] text-[var(--t-text-muted)]"
                  }`}
                >
                  B
                </button>
                <select
                  aria-label="Font size"
                  value={selectedNode.fontSize ?? 12}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      fontSize: Number(e.target.value) as 11 | 12 | 14 | 16 | 18,
                    })
                  }
                  className="flex-1 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px] text-[var(--t-text)]"
                >
                  {[11, 12, 14, 16, 18].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz} px
                    </option>
                  ))}
                </select>
              </div>

              {/* Stroke Width & Style */}
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Border width"
                  value={selectedNode.strokeWidth ?? 1}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      strokeWidth: Number(e.target.value) as 1 | 2 | 3,
                    })
                  }
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] text-[var(--t-text)]"
                >
                  <option value={1}>1px</option>
                  <option value={2}>2px</option>
                  <option value={3}>3px</option>
                </select>
                <select
                  aria-label="Border style"
                  value={selectedNode.strokeStyle ?? "solid"}
                  onChange={(e) =>
                    updateNode(selectedNode.id, {
                      strokeStyle: e.target.value as "solid" | "dashed",
                    })
                  }
                  className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] text-[var(--t-text)]"
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...graph,
                    nodes: graph.nodes.filter((n) => n.id !== selectedNode.id),
                    edges: graph.edges.filter(
                      (e) => e.from !== selectedNode.id && e.to !== selectedNode.id
                    ),
                  });
                  setSelection(null);
                }}
                className="mt-1 rounded border border-red-500/40 bg-red-500/10 py-1.5 text-[10px] font-semibold text-red-500 hover:bg-red-500/20"
              >
                Delete Node
              </button>
            </>
          )}

          {selectedEdge && (
            <>
              <label className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">Label</span>
                <input
                  type="text"
                  value={selectedEdge.label ?? ""}
                  onChange={(e) =>
                    updateEdge(selectedEdge.id, { label: e.target.value || undefined })
                  }
                  placeholder="Optional edge text"
                  className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-xs text-[var(--t-text)]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">Arrow</span>
                <select
                  value={selectedEdge.arrow}
                  onChange={(e) =>
                    updateEdge(selectedEdge.id, { arrow: e.target.value as EdgeArrow })
                  }
                  className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px] text-[var(--t-text)]"
                >
                  <option value="arrow">→ Arrow</option>
                  <option value="open">— Line</option>
                  <option value="bidirectional">↔ Both</option>
                  <option value="circle">○ Circle</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">Line Style</span>
                <select
                  value={selectedEdge.lineStyle}
                  onChange={(e) =>
                    updateEdge(selectedEdge.id, { lineStyle: e.target.value as EdgeLineStyle })
                  }
                  className="w-full rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px] text-[var(--t-text)]"
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                  <option value="thick">Thick</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10px] uppercase text-[var(--t-text-muted)]">Color</span>
                <input
                  type="color"
                  value={selectedEdge.color || defaultEdge}
                  onChange={(e) => updateEdge(selectedEdge.id, { color: e.target.value })}
                  className="h-7 w-full cursor-pointer rounded border border-[var(--t-border)] bg-transparent p-0"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...graph,
                    edges: graph.edges.filter((e) => e.id !== selectedEdge.id),
                  });
                  setSelection(null);
                }}
                className="mt-1 rounded border border-red-500/40 bg-red-500/10 py-1.5 text-[10px] font-semibold text-red-500 hover:bg-red-500/20"
              >
                Delete Edge
              </button>
            </>
          )}
        </aside>
      )}
    </div>
  );
}
