"use client";

import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

const STORAGE_KEY = "yensea.mermaid.draft.v1";

const MERMAID_TEMPLATES: { id: string; label: string; code: string }[] = [
  {
    id: "avionics",
    label: "Avionics (AFDX / A653)",
    code: `flowchart LR
  Sensors["Air Data / IRS Sensors"] -->|"ARINC 429"| Concentrator["Data Concentrator"]
  Concentrator -->|"AFDX / A653"| FWS["Flight Warning System"]
  FWS -->|"ARINC 661"| CDS["Cockpit Display System"]`,
  },
  {
    id: "sequence",
    label: "UDS Diagnostic Sequence",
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
    label: "Flight Mode State Machine",
    code: `stateDiagram-v2
  [*] --> INIT
  INIT --> STANDBY : BIT Passed
  STANDBY --> ACTIVE : Engage Command
  ACTIVE --> DEGRADED : Single Channel Fault
  DEGRADED --> ACTIVE : Fault Cleared
  DEGRADED --> FAULT : Dual Fault
  FAULT --> [*]`,
  },
  {
    id: "architecture",
    label: "Client-Side Privacy Architecture",
    code: `flowchart TB
  User["Browser (Local RAM)"] --> Parser["In-Memory FileReader"]
  Parser --> Engine["Pure JS / WASM Engine"]
  Engine --> Output["Local Download / Preview"]
  note["Zero Uploads · connect-src 'self'"] -.-> Engine`,
  },
];

export function MermaidStudio() {
  const [code, setCode] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) return saved;
    }
    return MERMAID_TEMPLATES[0].code;
  });
  const [selectedTemplate, setSelectedTemplate] = useState<string>(MERMAID_TEMPLATES[0].id);
  const [svgOutput, setSvgOutput] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [pngScale, setPngScale] = useState<1 | 2 | 4>(2);
  const [transparentBg, setTransparentBg] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const renderIdRef = useRef(0);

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

  // Render Mermaid diagram whenever code or theme changes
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

  const copySvg = () => {
    if (!svgOutput || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(svgOutput);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 1200);
  };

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
      const canvas = document.createElement("canvas");
      const w = img.naturalWidth || img.width || 800;
      const h = img.naturalHeight || img.height || 500;
      canvas.width = w * pngScale;
      canvas.height = h * pngScale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        if (!transparentBg) {
          ctx.fillStyle = isDark ? "#12151c" : "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.scale(pngScale, pngScale);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = `yensea-diagram-${pngScale}x.png`;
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
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 font-mono text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Load Mermaid template"
            value={selectedTemplate}
            onChange={(e) => {
              const tpl = MERMAID_TEMPLATES.find((t) => t.id === e.target.value);
              if (tpl) {
                setSelectedTemplate(tpl.id);
                setCode(tpl.code);
              }
            }}
            className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[11px] text-[var(--t-text)]"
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

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[10px] text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
          >
            {fullscreen ? "Show Editor" : "Fullscreen Preview"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="PNG export scale"
            value={pngScale}
            onChange={(e) => setPngScale(Number(e.target.value) as 1 | 2 | 4)}
            className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 text-[10px] text-[var(--t-text)]"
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
            <span>Transparent PNG</span>
          </label>

          <button
            type="button"
            onClick={copySvg}
            disabled={!svgOutput}
            className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 text-[10px] font-semibold hover:border-[var(--t-accent)] disabled:opacity-40"
          >
            {copiedSvg ? "Copied ✓" : "Copy SVG"}
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            disabled={!svgOutput}
            className="h-7 rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2.5 text-[10px] font-semibold hover:border-[var(--t-accent)] disabled:opacity-40"
          >
            SVG ↓
          </button>
          <button
            type="button"
            onClick={downloadPng}
            disabled={!svgOutput}
            className="h-7 rounded bg-[var(--t-accent)] px-2.5 text-[10px] font-semibold text-white hover:bg-[var(--t-accent-hover)] disabled:opacity-40"
          >
            PNG ↓
          </button>
        </div>
      </div>

      {/* SPLIT EDITOR + LIVE PREVIEW */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!fullscreen && (
          <div className="flex w-[42%] min-w-[260px] flex-col border-r border-[var(--t-border)] bg-[var(--t-surface)]">
            <div className="flex h-7 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 font-mono text-[10px] text-[var(--t-text-muted)]">
              <span className="font-semibold uppercase text-[var(--t-text)]">Mermaid Source</span>
              <span>Auto-saved locally</span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const s = el.selectionStart;
                  const en = el.selectionEnd;
                  const next = el.value.slice(0, s) + "  " + el.value.slice(en);
                  setCode(next);
                  requestAnimationFrame(() => {
                    el.selectionStart = el.selectionEnd = s + 2;
                  });
                }
              }}
              spellCheck={false}
              className="min-h-0 flex-1 resize-none bg-[var(--t-surface)] p-3 font-mono text-xs leading-relaxed text-[var(--t-text)] focus:outline-none"
            />
            {error && (
              <div className="shrink-0 border-t border-red-500/30 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-500">
                {error}
              </div>
            )}
          </div>
        )}

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--t-bg)]">
          <div className="flex h-7 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 font-mono text-[10px] text-[var(--t-text-muted)]">
            <span className="font-semibold uppercase text-[var(--t-text)]">Live SVG Preview</span>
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
      </div>
    </div>
  );
}
