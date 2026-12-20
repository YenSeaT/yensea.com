"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import mermaid from "mermaid";

type AeroMode = "arinc429" | "mermaid";

const MERMAID_PRESET = `flowchart LR
  Sensors["Air Data / IRS Sensors"] -->|"ARINC 429"| Concentrator["Data Concentrator"]
  Concentrator -->|"AFDX / A653"| FWS["Flight Warning System"]
  FWS -->|"ARINC 661"| CDS["Cockpit Display System"]`;

function reverse8Bits(n: number): number {
  let res = 0;
  for (let i = 0; i < 8; i++) {
    res = (res << 1) | ((n >> i) & 1);
  }
  return res;
}

function decodeArinc429(rawInput: string) {
  const cleaned = rawInput.trim().replace(/^0x/i, "").replace(/\s+/g, "");
  if (!/^[0-9a-fA-F]{1,8}$/.test(cleaned)) {
    return null;
  }
  const word = parseInt(cleaned, 16) >>> 0;
  const binary32 = word.toString(2).padStart(32, "0");

  // ARINC 429 bit numbering: Bit 32 (MSB) down to Bit 1 (LSB)
  const parityBit = (word >>> 31) & 1;
  const ssm = (word >>> 29) & 0x3;
  const data19 = (word >>> 10) & 0x7ffff;
  const sdi = (word >>> 8) & 0x3;
  const rawLabel = word & 0xff;
  // ARINC 429 labels are transmitted LSB-first (bits 1..8), so octal label is bit-reversed
  const arincLabel = reverse8Bits(rawLabel);

  // Odd parity check across all 32 bits
  let ones = 0;
  for (let i = 0; i < 32; i++) {
    if ((word >>> i) & 1) ones++;
  }
  const oddParityValid = ones % 2 === 1;

  // IEEE-754 32-bit float interpretation
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setUint32(0, word, false);
  const floatVal = view.getFloat32(0, false);

  const ssmMeaning: Record<number, string> = {
    0: "00 — Failure Warning (BNR) / Plus, North, East (BCD)",
    1: "01 — No Computed Data (NCD)",
    2: "10 — Functional Test",
    3: "11 — Normal Operation (BNR) / Minus, South, West (BCD)",
  };

  return {
    hex: `0x${word.toString(16).toUpperCase().padStart(8, "0")}`,
    binary32,
    parityBit,
    oddParityValid,
    ssm,
    ssmDesc: ssmMeaning[ssm],
    data19,
    sdi,
    rawLabelOctal: rawLabel.toString(8).padStart(3, "0"),
    arincLabelOctal: arincLabel.toString(8).padStart(3, "0"),
    floatVal,
  };
}

export function AerospaceStudio() {
  const [mode, setMode] = useState<AeroMode>("arinc429");

  // ARINC 429 state
  const [hexInput, setHexInput] = useState("0x804A12C5");
  const decoded = useMemo(() => decodeArinc429(hexInput), [hexInput]);

  // Mermaid state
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
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "arinc429", label: "ARINC 429 & IEEE-754 Decoder" },
            { id: "mermaid", label: "Mermaid Diagram Studio (SVG / PNG)" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={`rounded-lg border px-4 py-2 font-mono text-xs font-semibold transition-colors ${
              mode === tab.id
                ? "border-[var(--accent)] bg-[var(--accent)] text-white dark:text-[#0b0f17]"
                : "border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ARINC 429 DECODER */}
      {mode === "arinc429" && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-6 space-y-6">
          <div>
            <label className="mb-2 block text-sm font-semibold">
              32-Bit Word (Hexadecimal, e.g. <code>0x804A12C5</code>)
            </label>
            <input
              type="text"
              value={hexInput}
              onChange={(e) => setHexInput(e.target.value)}
              placeholder="0x804A12C5"
              className="w-full max-w-sm rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-4 py-2.5 font-mono text-base font-bold text-[var(--accent)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {!decoded ? (
            <div className="text-sm text-red-500">Enter up to 8 hexadecimal digits (0–9, A–F).</div>
          ) : (
            <div className="space-y-5">
              {/* Bit-field visual */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4 font-mono text-xs">
                <div className="mb-2 text-[var(--text-secondary)]">
                  32-bit Binary ({decoded.hex}):
                </div>
                <div className="flex flex-wrap gap-2 text-sm font-bold">
                  <span className="rounded bg-purple-500/15 px-2 py-1 text-purple-500" title="Bit 32: Parity">
                    P:{decoded.binary32.slice(0, 1)}
                  </span>
                  <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-500" title="Bits 31-30: SSM">
                    SSM:{decoded.binary32.slice(1, 3)}
                  </span>
                  <span className="rounded bg-sky-500/15 px-2 py-1 text-sky-500" title="Bits 29-11: 19-bit Data">
                    DATA:{decoded.binary32.slice(3, 22)}
                  </span>
                  <span className="rounded bg-emerald-500/15 px-2 py-1 text-emerald-500" title="Bits 10-9: SDI">
                    SDI:{decoded.binary32.slice(22, 24)}
                  </span>
                  <span className="rounded bg-rose-500/15 px-2 py-1 text-rose-500" title="Bits 8-1: Label">
                    LBL:{decoded.binary32.slice(24, 32)}
                  </span>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 font-mono text-xs">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4">
                  <div className="text-[var(--text-secondary)]">ARINC LABEL (BITS 1–8)</div>
                  <div className="mt-1 text-xl font-bold text-[var(--accent)]">
                    Octal {decoded.arincLabelOctal}
                  </div>
                  <div className="mt-1 text-[var(--text-secondary)]">
                    Raw byte octal: {decoded.rawLabelOctal}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4">
                  <div className="text-[var(--text-secondary)]">SDI (BITS 9–10)</div>
                  <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                    {decoded.sdi} ({decoded.sdi.toString(2).padStart(2, "0")})
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4">
                  <div className="text-[var(--text-secondary)]">PARITY (BIT 32)</div>
                  <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                    Bit = {decoded.parityBit}{" "}
                    <span
                      className={`text-xs ${
                        decoded.oddParityValid ? "text-emerald-500" : "text-amber-500"
                      }`}
                    >
                      ({decoded.oddParityValid ? "Valid Odd Parity" : "Even Parity"})
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4 sm:col-span-2">
                  <div className="text-[var(--text-secondary)]">SSM (BITS 30–31)</div>
                  <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {decoded.ssmDesc}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4">
                  <div className="text-[var(--text-secondary)]">19-BIT DATA (BITS 11–29)</div>
                  <div className="mt-1 text-base font-bold text-[var(--text-primary)]">
                    {decoded.data19} (0x{decoded.data19.toString(16).toUpperCase()})
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4 sm:col-span-2 lg:col-span-3">
                  <div className="text-[var(--text-secondary)]">IEEE-754 32-BIT FLOAT INTERPRETATION</div>
                  <div className="mt-1 text-base font-bold text-[var(--accent)]">
                    {Number.isFinite(decoded.floatVal)
                      ? decoded.floatVal.toPrecision(7)
                      : String(decoded.floatVal)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MERMAID STUDIO */}
      {mode === "mermaid" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold">Mermaid Source</span>
              <button
                type="button"
                onClick={() => setDiagramCode(MERMAID_PRESET)}
                className="font-mono text-[11px] text-[var(--accent)] hover:underline"
              >
                Reset Example
              </button>
            </div>
            <textarea
              value={diagramCode}
              onChange={(e) => setDiagramCode(e.target.value)}
              rows={14}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] p-3 font-mono text-xs focus:border-[var(--accent)] focus:outline-none"
            />
            {mermaidError && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 font-mono text-xs text-red-500">
                {mermaidError}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-secondary)] p-5 lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold">Local Live Preview</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={downloadSvg}
                  disabled={!svgOutput}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono text-xs font-semibold hover:border-[var(--accent)] disabled:opacity-40"
                >
                  Export SVG
                </button>
                <button
                  type="button"
                  onClick={downloadPng}
                  disabled={!svgOutput}
                  className="rounded-lg bg-[var(--accent)] px-3 py-1.5 font-mono text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 dark:text-[#0b0f17]"
                >
                  Export PNG
                </button>
              </div>
            </div>

            <div
              className="flex min-h-[340px] items-center justify-center overflow-auto rounded-xl border border-[var(--border)] bg-[var(--bg-primary)] p-4"
              dangerouslySetInnerHTML={{ __html: svgOutput }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
