"use client";

import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";
import { Arinc429Studio } from "@/components/tools/Arinc429Studio";

type AeroMode = "arinc429" | "mermaid";

const MERMAID_PRESET = `flowchart LR
  Sensors["Air Data / IRS Sensors"] -->|"ARINC 429"| Concentrator["Data Concentrator"]
  Concentrator -->|"AFDX / A653"| FWS["Flight Warning System"]
  FWS -->|"ARINC 661"| CDS["Cockpit Display System"]`;

export function AerospaceStudio() {
  const [mode, setMode] = useState<AeroMode>("arinc429");

  // Mermaid state (full upgrade coming in Batch 2)
  const [diagramCode, setDiagramCode] = useState(MERMAID_PRESET);
  const [svgOutput, setSvgOutput] = useState<string>("");
  const [mermaidError, setMermaidError] = useState<string | null>(null);
  const renderIdRef = useRef(0);

  useEffect(() => {
    if (mode !== "mermaid") return;
    let cancelled = false;
    const renderDiagram = async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: document.documentElement.classList.contains("dark") ? "dark" : "default",
          securityLevel: "strict",
        });
        const id = `yensea-mermaid-${++renderIdRef.current}`;
        const { svg } = await mermaid.render(id, diagramCode);
        if (!cancelled) {
          setSvgOutput(svg);
          setMermaidError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setMermaidError(err instanceof Error ? err.message : "Invalid Mermaid syntax");
        }
      }
    };
    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [diagramCode, mode]);

  const downloadSvg = () => {
    if (!svgOutput) return;
    const blob = new Blob([svgOutput], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "yensea-diagram.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadPng = () => {
    if (!svgOutput) return;
    const svgBlob = new Blob([svgOutput], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = (img.width || 800) * scale;
      canvas.height = (img.height || 500) * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = "yensea-diagram.png";
          a.click();
          setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
        }, "image/png");
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="flex h-[calc(100vh-44px)] flex-col overflow-hidden bg-[var(--t-bg)]">
      {/* PRIMARY TOOLBAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs">
        <div className="inline-flex rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5">
          {(
            [
              { id: "arinc429", label: "ARINC 429" },
              { id: "mermaid", label: "Mermaid Studio" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded px-3 py-1 text-[11px] font-semibold transition-colors ${
                mode === tab.id
                  ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                  : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-[10px] text-[var(--t-text-faint)]">
          100% offline · zero uploads
        </span>
      </div>

      {/* ARINC 429 STUDIO (kept mounted so edits persist) */}
      <div className={mode === "arinc429" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <Arinc429Studio />
      </div>

      {/* MERMAID STUDIO */}
      <div
        className={
          mode === "mermaid"
            ? "grid min-h-0 flex-1 gap-4 overflow-auto p-4 lg:grid-cols-12"
            : "hidden"
        }
      >
        <div className="flex flex-col space-y-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-[var(--t-text)]">
              Mermaid Source
            </span>
            <button
              type="button"
              onClick={() => setDiagramCode(MERMAID_PRESET)}
              className="font-mono text-[11px] text-[var(--t-accent)] hover:underline"
            >
              Reset Example
            </button>
          </div>
          <textarea
            value={diagramCode}
            onChange={(e) => setDiagramCode(e.target.value)}
            rows={14}
            className="min-h-[260px] flex-1 resize-none rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] p-3 font-mono text-xs text-[var(--t-text)] focus:border-[var(--t-accent)] focus:outline-none"
          />
          {mermaidError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 font-mono text-xs text-red-500">
              {mermaidError}
            </div>
          )}
        </div>

        <div className="flex flex-col space-y-3 rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)] p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--t-text)]">
              Local Live Preview
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={downloadSvg}
                disabled={!svgOutput}
                className="rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1 font-mono text-xs font-semibold text-[var(--t-text)] hover:border-[var(--t-accent)] disabled:opacity-40"
              >
                Export SVG
              </button>
              <button
                type="button"
                onClick={downloadPng}
                disabled={!svgOutput}
                className="rounded-md bg-[var(--t-accent)] px-3 py-1 font-mono text-xs font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-40"
              >
                Export PNG
              </button>
            </div>
          </div>

          <div
            className="flex min-h-[340px] flex-1 items-center justify-center overflow-auto rounded-lg border border-[var(--t-border)] bg-[var(--t-surface-2)] p-4"
            dangerouslySetInnerHTML={{ __html: svgOutput }}
          />
        </div>
      </div>
    </div>
  );
}
