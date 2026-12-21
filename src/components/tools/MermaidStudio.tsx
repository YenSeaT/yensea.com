"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import mermaid from "mermaid";
import { DiagramCanvas } from "@/components/tools/DiagramCanvas";
import { ToolGuideModal } from "@/components/tools/ToolGuideModal";
import {
  autoLayoutGraph,
  exportToDrawIoXml,
  hasCustomLayout,
  parseMermaidFlowchart,
  parsePlantUml,
  serializeToMermaid,
  serializeToPlantUml,
  type DiagramGraph,
} from "@/lib/diagramStudio";

const STORAGE_KEY = "yensea.drawstudio.draft.v1";

type ViewMode = "split" | "visual" | "code";
type CodeSyntax = "mermaid" | "puml";

const MERMAID_TEMPLATES: { id: string; label: string; code: string }[] = [
  {
    id: "avionics",
    label: "Avionics (AFDX / A653)",
    code: `flowchart LR
  Sensors["Air Data / IRS Sensors"] -->|"ARINC 429"| Concentrator["Data Concentrator"]
  Concentrator -->|"AFDX / A653"| FWS["Flight Warning System"]
  FWS -->|"ARINC 661"| CDS["Cockpit Display System"]
  style Sensors fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
  style FWS fill:#fef3c7,stroke:#d97706,color:#78350f,font-weight:bold
  style CDS fill:#d1fae5,stroke:#059669,color:#064e3b`,
  },
  {
    id: "architecture",
    label: "Client-Side Privacy Architecture",
    code: `flowchart TB
  User["Browser (Local RAM)"] --> Parser["In-Memory FileReader"]
  Parser --> Engine["Pure JS / WASM Engine"]
  Engine --> Output["Local Download / Preview"]
  note["Zero Uploads · connect-src 'self'"] -.-> Engine
  style note fill:#d1fae5,stroke:#059669,stroke-dasharray:5 5,color:#064e3b`,
  },
  {
    id: "sequence",
    label: "UDS Diagnostic Sequence (Code)",
    code: `sequenceDiagram
  participant Tester as Diagnostic Tester
  participant ECU as Target ECU
  Tester->>ECU: 10 03 (Extended Session)
  ECU-->>Tester: 50 03 (Positive Response)
  Tester->>ECU: 22 F1 90 (Read VIN)
  ECU-->>Tester: 62 F1 90 57 42 41...`,
  },
  {
    id: "state",
    label: "Flight Mode State Machine (Code)",
    code: `stateDiagram-v2
  [*] --> INIT
  INIT --> STANDBY : BIT Passed
  STANDBY --> ACTIVE : Engage Command
  ACTIVE --> DEGRADED : Single Channel Fault
  DEGRADED --> ACTIVE : Fault Cleared
  DEGRADED --> FAULT : Dual Fault
  FAULT --> [*]`,
  },
];

function downloadBlob(content: string | Blob, filename: string, mime = "text/plain;charset=utf-8") {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MermaidStudio() {
  const [code, setCode] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) return saved;
    }
    return MERMAID_TEMPLATES[0].code;
  });

  const [graph, setGraph] = useState<DiagramGraph | null>(() =>
    parseMermaidFlowchart(
      typeof window !== "undefined"
        ? (window.localStorage.getItem(STORAGE_KEY) ?? MERMAID_TEMPLATES[0].code)
        : MERMAID_TEMPLATES[0].code
    )
  );

  const [history, setHistory] = useState<DiagramGraph[]>([]);
  const [future, setFuture] = useState<DiagramGraph[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>(() => (graph ? "split" : "code"));
  const [codeSyntax, setCodeSyntax] = useState<CodeSyntax>("mermaid");
  const [pumlDraft, setPumlDraft] = useState<string>("");
  const [svgOutput, setSvgOutput] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [zoom, setZoom] = useState(85);
  const [pngScale, setPngScale] = useState<1 | 2 | 4>(2);
  const [transparentBg, setTransparentBg] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const renderIdRef = useRef(0);
  const canvasSvgRef = useRef<SVGSVGElement | null>(null);

  const selectedTemplate = MERMAID_TEMPLATES.find((t) => t.code === code)?.id ?? "";
  const isVisualSupported = graph !== null;
  const effectiveView: ViewMode = isVisualSupported ? viewMode : "code";
  const layoutDiverged = graph ? hasCustomLayout(graph) : false;

  // Persist draft locally
  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = setTimeout(() => {
      window.localStorage.setItem(STORAGE_KEY, code);
    }, 500);
    return () => clearTimeout(t);
  }, [code]);

  // Live Light/Dark theme observer
  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => setIsDark(document.documentElement.classList.contains("dark"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  // Render Mermaid SVG whenever code or theme changes (for Code mode)
  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? "dark" : "default",
          securityLevel: "strict",
        });
        const id = `yensea-mermaid-${++renderIdRef.current}`;
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) {
          setSvgOutput(svg);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Invalid Mermaid syntax");
        }
      }
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [code, isDark]);

  // Code -> Graph sync (preserving existing node positions, zero extra effect render)
  const applyCodeChange = useCallback(
    (nextCode: string) => {
      setCode(nextCode);
      setGraph((prev) => parseMermaidFlowchart(nextCode, prev));
    },
    []
  );

  // Graph -> Code sync with undo history
  const updateGraph = useCallback((next: DiagramGraph) => {
    setGraph((prev) => {
      if (prev) setHistory((h) => [...h.slice(-29), prev]);
      return next;
    });
    setFuture([]);
    setCode(serializeToMermaid(next));
    setPumlDraft(serializeToPlantUml(next));
  }, []);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      if (graph) setFuture((f) => [graph, ...f.slice(0, 29)]);
      setGraph(previous);
      setCode(serializeToMermaid(previous));
      setPumlDraft(serializeToPlantUml(previous));
      return h.slice(0, -1);
    });
  }, [graph]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      if (graph) setHistory((h) => [...h.slice(-29), graph]);
      setGraph(next);
      setCode(serializeToMermaid(next));
      setPumlDraft(serializeToPlantUml(next));
      return f.slice(1);
    });
  }, [graph]);

  // Keyboard shortcuts for Undo / Redo on Visual / Split canvas
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (history.length > 0) {
          e.preventDefault();
          undo();
        }
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))
      ) {
        if (future.length > 0) {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [future.length, history.length, redo, undo]);

  const getActiveSvgMarkup = (): string => {
    if (effectiveView !== "code" && canvasSvgRef.current) {
      const clone = canvasSvgRef.current.cloneNode(true) as SVGSVGElement;
      clone.style.transform = "";
      // Strip connection port dots and subtle background grid on transparent exports
      if (transparentBg) {
        const bg = clone.querySelector('[data-bg="1"]');
        if (bg) bg.remove();
      }
      clone.querySelectorAll("circle.cursor-crosshair").forEach((el) => el.remove());
      return new XMLSerializer().serializeToString(clone);
    }
    return svgOutput;
  };

  const displayedCode =
    codeSyntax === "puml" ? pumlDraft : code;

  const copySvg = () => {
    const markup = getActiveSvgMarkup();
    if (!markup || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(markup);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 1200);
  };

  const copyCode = () => {
    if (!displayedCode || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(displayedCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1200);
  };

  const downloadSvg = () => {
    const markup = getActiveSvgMarkup();
    if (!markup) return;
    downloadBlob(markup, "draw-studio-diagram.svg", "image/svg+xml;charset=utf-8");
  };

  const downloadPng = () => {
    const markup = getActiveSvgMarkup();
    if (!markup) return;
    const svgBlob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const w = img.naturalWidth || img.width || 960;
      const h = img.naturalHeight || img.height || 540;
      canvas.width = w * pngScale;
      canvas.height = h * pngScale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        if (!transparentBg) {
          ctx.fillStyle = isDark ? "#0f172a" : "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.scale(pngScale, pngScale);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          downloadBlob(pngBlob, `draw-studio-${pngScale}x.png`, "image/png");
        }, "image/png");
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const downloadDrawIo = () => {
    if (!graph) return;
    downloadBlob(exportToDrawIoXml(graph), "draw-studio-diagram.drawio", "application/xml;charset=utf-8");
  };

  const downloadCodeFile = () => {
    const ext = codeSyntax === "puml" ? "puml" : "mmd";
    downloadBlob(displayedCode, `draw-studio-diagram.${ext}`, "text/plain;charset=utf-8");
  };

  return (
    <div className="flex h-[calc(100vh-44px)] flex-col overflow-hidden bg-[var(--t-bg)]">
      {/* PRIMARY TOOLBAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 font-mono text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switch */}
          <div className="inline-flex rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 text-[10px]">
            {(
              [
                { id: "visual", label: "Visual" },
                { id: "split", label: "Split" },
                { id: "code", label: "Code + Preview" },
              ] as const
            ).map((m) => {
              const disabled = m.id !== "code" && !isVisualSupported;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={disabled}
                  title={
                    disabled
                      ? "Visual canvas supports flowcharts/architecture diagrams. Use Code + Preview for sequence/state diagrams."
                      : undefined
                  }
                  onClick={() => setViewMode(m.id)}
                  className={`rounded px-2.5 py-1 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                    effectiveView === m.id
                      ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                      : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Template Picker */}
          <select
            aria-label="Load Draw Studio template"
            value={selectedTemplate}
            onChange={(e) => {
              const tpl = MERMAID_TEMPLATES.find((t) => t.id === e.target.value);
              if (tpl) {
                setCode(tpl.code);
                const parsed = parseMermaidFlowchart(tpl.code);
                setGraph(parsed);
                setHistory([]);
                setFuture([]);
                setViewMode(parsed ? "split" : "code");
              }
            }}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[11px] text-[var(--t-text)]"
          >
            <option value="" disabled>
              Templates…
            </option>
            {MERMAID_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>

          {/* Undo / Redo */}
          {isVisualSupported && (
            <div className="inline-flex items-center rounded border border-[var(--t-border)] bg-[var(--t-surface-2)]">
              <button
                type="button"
                disabled={history.length === 0}
                onClick={undo}
                title="Undo (Ctrl+Z)"
                className="px-2 py-1 text-[10px] hover:text-[var(--t-accent)] disabled:opacity-35"
              >
                ↶
              </button>
              <button
                type="button"
                disabled={future.length === 0}
                onClick={redo}
                title="Redo (Ctrl+Y)"
                className="border-l border-[var(--t-border)] px-2 py-1 text-[10px] hover:text-[var(--t-accent)] disabled:opacity-35"
              >
                ↷
              </button>
            </div>
          )}

          {/* Zoom */}
          <div className="inline-flex items-center rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(40, z - 15))}
              className="rounded px-2 py-0.5 hover:bg-[var(--t-surface)]"
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              className="rounded px-2 py-0.5 font-semibold text-[var(--t-text)]"
              title="Reset zoom"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(250, z + 15))}
              className="rounded px-2 py-0.5 hover:bg-[var(--t-surface)]"
              title="Zoom in"
            >
              +
            </button>
          </div>
        </div>

        {/* Right Export Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {graph && (
            <button
              type="button"
              onClick={downloadDrawIo}
              title="Export .drawio XML for desktop draw.io or VS Code"
              className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] font-semibold hover:border-[var(--t-accent)]"
            >
              .drawio ↓
            </button>
          )}

          <select
            aria-label="PNG export scale"
            value={pngScale}
            onChange={(e) => setPngScale(Number(e.target.value) as 1 | 2 | 4)}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] text-[var(--t-text)]"
          >
            <option value={1}>PNG 1×</option>
            <option value={2}>PNG 2×</option>
            <option value={4}>PNG 4×</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-[var(--t-text-muted)]">
            <input
              type="checkbox"
              checked={transparentBg}
              onChange={(e) => setTransparentBg(e.target.checked)}
              className="accent-[var(--t-accent)]"
            />
            <span>Transparent</span>
          </label>

          <button
            type="button"
            onClick={copySvg}
            disabled={!svgOutput && !graph}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] font-semibold hover:border-[var(--t-accent)] disabled:opacity-40"
          >
            {copiedSvg ? "Copied ✓" : "Copy SVG"}
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            disabled={!svgOutput && !graph}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-1 text-[10px] font-semibold hover:border-[var(--t-accent)] disabled:opacity-40"
          >
            SVG ↓
          </button>
          <button
            type="button"
            onClick={downloadPng}
            disabled={!svgOutput && !graph}
            className="rounded bg-[var(--t-accent)] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-40"
          >
            PNG ↓
          </button>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white"
          >
            ? Guide
          </button>
        </div>
      </div>

      {/* MAIN WORKSPACE */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* CODE PANE (Split or Code mode) */}
        {(effectiveView === "split" || effectiveView === "code") && (
          <div
            className={`flex min-w-[230px] flex-col border-r border-[var(--t-border)] bg-[var(--t-surface)] ${
              effectiveView === "code" ? "w-[42%]" : "w-[28%]"
            }`}
          >
            <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[10px]">
              <div className="inline-flex rounded border border-[var(--t-border)] bg-[var(--t-surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setCodeSyntax("mermaid")}
                  className={`rounded px-2 py-0.5 font-semibold ${
                    codeSyntax === "mermaid"
                      ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                      : "text-[var(--t-text-muted)]"
                  }`}
                >
                  Mermaid
                </button>
                <button
                  type="button"
                  disabled={!graph}
                  title={
                    !graph
                      ? "PlantUML live editing is available for flowchart/architecture diagrams"
                      : "Edit synchronized PlantUML (.puml) code"
                  }
                  onClick={() => {
                    if (graph) setPumlDraft(serializeToPlantUml(graph));
                    setCodeSyntax("puml");
                  }}
                  className={`rounded px-2 py-0.5 font-semibold disabled:opacity-35 ${
                    codeSyntax === "puml"
                      ? "bg-[var(--t-accent-soft)] text-[var(--t-accent)]"
                      : "text-[var(--t-text-muted)]"
                  }`}
                >
                  PlantUML
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={copyCode}
                  className="rounded border border-[var(--t-border)] px-1.5 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
                >
                  {copiedCode ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={downloadCodeFile}
                  className="rounded border border-[var(--t-border)] px-1.5 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
                >
                  .{codeSyntax === "puml" ? "puml" : "mmd"} ↓
                </button>
              </div>
            </div>

            <textarea
              value={displayedCode}
              onChange={(e) => {
                const val = e.target.value;
                if (codeSyntax === "mermaid") {
                  applyCodeChange(val);
                } else {
                  setPumlDraft(val);
                  const parsed = parsePlantUml(val, graph);
                  if (parsed) {
                    setGraph(parsed);
                    setCode(serializeToMermaid(parsed));
                  }
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const s = el.selectionStart;
                  const en = el.selectionEnd;
                  const next = el.value.slice(0, s) + "  " + el.value.slice(en);
                  if (codeSyntax === "mermaid") {
                    applyCodeChange(next);
                  } else {
                    setPumlDraft(next);
                    const parsed = parsePlantUml(next, graph);
                    if (parsed) {
                      setGraph(parsed);
                      setCode(serializeToMermaid(parsed));
                    }
                  }
                  requestAnimationFrame(() => {
                    el.selectionStart = el.selectionEnd = s + 2;
                  });
                }
              }}
              spellCheck={false}
              className="min-h-0 flex-1 resize-none bg-[var(--t-surface)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)] focus:outline-none"
            />
            {codeSyntax === "puml" && (
              <div className="shrink-0 border-t border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 py-1.5 font-mono text-[10px] text-[var(--t-text-muted)]">
                PlantUML editor — changes sync live with the visual canvas &amp; Mermaid code.
              </div>
            )}
            {codeSyntax === "mermaid" && error && (
              <div className="shrink-0 border-t border-red-500/30 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-500">
                {error}
              </div>
            )}

            {/* AUTO-SHOWN ACTUAL CODE OUTPUT PANE (LEFT BOTTOM IN SPLIT MODE) */}
            {effectiveView === "split" && (
              <div className="flex h-[40%] min-h-[160px] shrink-0 flex-col border-t border-[var(--t-border)] bg-[var(--t-bg)]">
                <div className="flex h-7 shrink-0 items-center justify-between gap-2 border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[10px]">
                  <span className="truncate font-semibold uppercase text-[var(--t-text)]">
                    Actual Code Output
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {layoutDiverged ? (
                      <>
                        <span
                          title="Custom dragged positions export to .drawio, .svg, and .png only. External Mermaid / PlantUML auto-layout."
                          className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600 dark:text-amber-400"
                        >
                          Auto-layout differs
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (graph) updateGraph(autoLayoutGraph(graph));
                          }}
                          className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-1.5 py-0.5 text-[9px] text-[var(--t-text)] hover:border-[var(--t-accent)]"
                        >
                          Snap to Auto
                        </button>
                      </>
                    ) : (
                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400">
                        Matches code
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-2.5">
                  <div
                    className="max-w-full [&_svg]:max-h-full [&_svg]:max-w-full [&_svg]:h-auto"
                    dangerouslySetInnerHTML={{ __html: svgOutput }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* VISUAL DRAW.IO-STYLE CANVAS */}
        {(effectiveView === "visual" || effectiveView === "split") && graph && (
          <DiagramCanvas
            graph={graph}
            isDark={isDark}
            zoom={zoom}
            onChange={updateGraph}
            svgRef={canvasSvgRef}
          />
        )}

        {/* CODE + MERMAID SVG PREVIEW (for sequence / state / advanced diagrams) */}
        {effectiveView === "code" && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--t-bg)]">
            <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 font-mono text-[10px] text-[var(--t-text-muted)]">
              <span className="font-semibold uppercase text-[var(--t-text)]">
                Live Mermaid SVG Preview
              </span>
              <span>Theme synced: {isDark ? "Dark" : "Light"}</span>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
              <div
                style={{ transform: `scale(${zoom / 100})`, transformOrigin: "center center" }}
                className="transition-transform"
                dangerouslySetInnerHTML={{ __html: svgOutput }}
              />
            </div>
          </div>
        )}
      </div>

      {/* STATUS BAR */}
      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 font-mono text-[10px] text-[var(--t-text-muted)]">
        <div className="flex items-center gap-3">
          <span>
            {graph
              ? `${graph.nodes.length} node(s) · ${graph.edges.length} edge(s)`
              : "Code + Mermaid Preview"}
          </span>
          <span>·</span>
          <span>Auto-saved locally</span>
        </div>
        <div className="hidden sm:block">
          {isVisualSupported
            ? "Drag shapes · Click to style (colors, alignment, bold) · Export .drawio / .puml / .mmd / SVG / PNG"
            : "Sequence & State diagrams render via local Mermaid engine · 100% offline"}
        </div>
      </footer>

      <ToolGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Draw Studio Guide (Visual · Mermaid · PlantUML)"
        subtitle="Offline draw.io-style visual diagramming synced with Mermaid, PlantUML (.puml), and .drawio XML."
        overviewColumns={["Feature", "What it does", "Notes"]}
        overviewRows={[
          {
            label: "Visual / Split / Code",
            description:
              "Draw visually with 8 engineering shapes, edit live code side-by-side, or switch to Code + Mermaid SVG preview.",
            detail: "Sequence & State diagrams use Code + Preview automatically.",
          },
          {
            label: "Colors & Styling",
            description:
              "Click any node to set preset color themes, custom Fill/Border/Text hex colors, border width (1–3px), solid/dashed strokes, bold, and font size.",
            detail: "Emits native Mermaid style/linkStyle & PlantUML inline colors.",
          },
          {
            label: "Text Alignment",
            description: "Align node labels Left, Center, or Right with multi-line support.",
            detail: "Exported accurately in Canvas SVG/PNG, .drawio XML, and PlantUML.",
          },
          {
            label: "PlantUML (.puml)",
            description:
              "Toggle the code pane to PlantUML for instant offline .puml generation with colors, bold, font size, dashed lines, and alignment.",
            detail: "Zero server calls — no external plantuml.com requests.",
          },
          {
            label: ".drawio / SVG / PNG",
            description:
              "Export standards-compliant .drawio XML for desktop draw.io / VS Code, lossless SVG, or high-DPI PNG (1×/2×/4×).",
            detail: "Supports optional Transparent background.",
          },
        ]}
        comparisonTable={{
          heading: "Industry-Tool Format Correlation Matrix",
          description:
            "Exact fidelity comparison when opening Draw Studio exports in desktop draw.io, GitHub / mermaid.live, and plantuml.com.",
          columns: [
            "Feature",
            "Canvas / SVG / PNG",
            ".drawio XML",
            "Mermaid (.mmd)",
            "PlantUML (.puml)",
          ],
          rows: [
            [
              "Nodes, shapes & labels",
              "✅ Exact (8 shapes)",
              "✅ Exact (native shapes)",
              "✅ Exact",
              "✅ Mapped (rectangle, database, usecase, hexagon, card, component)",
            ],
            [
              "Arrows & edge labels",
              "✅ Exact",
              "✅ Exact",
              "✅ Exact",
              "✅ Exact",
            ],
            [
              "Fill, border & text colors",
              "✅ Exact",
              "✅ Exact",
              "✅ Exact (style / linkStyle)",
              "✅ Exact (#fill;line:HEX;text:HEX)",
            ],
            [
              "Dashed border & arrows",
              "✅ Exact",
              "✅ Exact (dashed=1)",
              "✅ Exact (stroke-dasharray, -.->)",
              "✅ Exact (line.dashed, .[dashed].>)",
            ],
            [
              "Border width (1–3px)",
              "✅ Exact",
              "✅ Exact (strokeWidth=)",
              "✅ Exact (stroke-width)",
              "⚠️ >1px maps to line.bold (2px)",
            ],
            [
              "Bold text & font size",
              "✅ Exact",
              "✅ Exact (fontStyle=1, fontSize=)",
              "✅ Exact (font-weight, font-size)",
              "✅ Exact (<b>, <size:N>)",
            ],
            [
              "Direction (LR/TB/RL/BT)",
              "✅ Exact",
              "✅ Exact",
              "✅ Exact",
              "⚠️ LR / TB only (RL/BT map to LR/TB)",
            ],
            [
              "Per-node text align (L/C/R)",
              "✅ Exact",
              "✅ Exact (align=)",
              "⚠️ Saved in %% yensea-align: only (strict mode strips HTML)",
              "⚠️ Global skinparam defaultTextAlignment only",
            ],
            [
              "Manual (x, y) positions",
              "✅ Exact",
              "✅ Exact (mxGeometry)",
              "❌ Auto-layout externally (%% yensea-pos: restores here only)",
              "❌ Auto-layout externally (' yensea-pos: restores here only)",
            ],
            [
              "Sequence / State / Gantt",
              "Code + Preview (Mermaid)",
              "N/A (flowchart export)",
              "✅ Full native Mermaid engine",
              "❌ Flowchart/component subset only (no offline Java/Graphviz)",
            ],
          ],
        }}
        howToSteps={[
          "Start in Split mode with a flowchart template, or click any shape in the left palette to add it to the canvas.",
          "Drag shapes to reposition (grid snap keeps things crisp); hover a shape and drag a blue dot onto another shape to connect an arrow.",
          "Click any node or edge to open the right Style Inspector and customize Fill, Border, Text color, Left/Center/Right alignment, Bold, Font Size, and Arrow style.",
          "Switch the code header between Mermaid and PlantUML to copy or download .mmd / .puml, or click .drawio ↓ to open the diagram in desktop draw.io.",
        ]}
        shortcuts={[
          { keys: "Ctrl+Z / Ctrl+Y", action: "Undo / Redo visual diagram changes" },
          { keys: "Del / Backspace", action: "Delete selected node or edge" },
          { keys: "Double-Click", action: "Edit node or edge label inline" },
          { keys: "Tab", action: "Insert 2 spaces in Mermaid code editor" },
          { keys: "Esc", action: "Cancel inline edit or close guide" },
        ]}
        limitations={[
          "The visual canvas supports flowchart/architecture graphs. Sequence diagrams, state machines, Gantt charts, and Mermaid subgraphs automatically use Code + Preview so existing syntax is never overwritten.",
          "PlantUML output is generated 100% locally (no Java JVM or remote plantuml.com server). Complex macros (!include, Salt wireframes, C4 stdlib) are not executed offline.",
          "Mermaid securityLevel: \"strict\" sanitizes raw HTML inside labels, so per-node text alignment is preserved via a safe `%% yensea-align:` comment in .mmd and rendered pixel-accurately in the Visual Canvas, .drawio, and PlantUML.",
          "Drafts are saved only in browser localStorage and never uploaded anywhere.",
        ]}
        tip="When exporting from Visual or Split mode, PNG and SVG exports include your exact text alignment, colors, dashed borders, and node positions."
      />
    </div>
  );
}
