"use client";

import { useRef, useState } from "react";
import { Arinc429Studio } from "@/components/tools/Arinc429Studio";
import { CanFrameView } from "@/components/tools/bitscope/CanFrameView";
import { UdsDecoderView } from "@/components/tools/bitscope/UdsDecoderView";
import {
  CustomBitfieldView,
  type BitfieldHandoff,
} from "@/components/tools/bitscope/CustomBitfieldView";

type BitScopeTab = "arinc429" | "can" | "uds" | "custom";

export function BitScopeStudio() {
  const [tab, setTab] = useState<BitScopeTab>("arinc429");
  const [clearedToast, setClearedToast] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [handoff, setHandoff] = useState<BitfieldHandoff | null>(null);
  const handoffRevRef = useRef(1);

  const sendToBitfields = (hex: string, endian?: "big" | "little") => {
    setHandoff({ rev: handoffRevRef.current++, hex, endian });
    setTab("custom");
  };

  const clearLocalData = () => {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem("yensea.bitscope.schema.v1");
    window.localStorage.removeItem("yensea.bitscope.library.v1");
    setClearedToast(true);
    setTimeout(() => setClearedToast(false), 1500);
  };

  return (
    <div className="flex h-[calc(100vh-44px)] flex-col overflow-hidden bg-[var(--t-bg)]">
      {/* PRIMARY TOOLBAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs">
        <div className="inline-flex flex-wrap rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5">
          {(
            [
              { id: "arinc429", label: "ARINC 429" },
              { id: "can", label: "CAN / CAN FD" },
              { id: "uds", label: "UDS (ISO 14229)" },
              { id: "custom", label: "Bitfields & CRC" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded px-3 py-1 text-[11px] font-semibold transition-colors ${
                tab === item.id
                  ? "bg-[var(--t-surface)] text-[var(--t-text)] shadow-xs"
                  : "text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px]">
          <span
            title="Zero backend calls, zero uploads, zero telemetry. Open Browser DevTools → Network tab to verify zero outbound requests while decoding."
            className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-semibold text-emerald-700 sm:inline-flex dark:text-emerald-400"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Offline / Zero-Network Verified
          </span>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2 py-0.5 font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white"
          >
            ? Guide
          </button>
          <button
            type="button"
            onClick={clearLocalData}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface-2)] px-2 py-0.5 text-[var(--t-text-muted)] hover:border-[var(--t-accent)] hover:text-[var(--t-text)]"
          >
            {clearedToast ? "Cleared ✓" : "Clear Local Data"}
          </button>
        </div>
      </div>

      {/* PROTOCOL WORKSPACES — kept mounted so state persists across tabs */}
      <div className={tab === "arinc429" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <Arinc429Studio onSendToBitfields={(hex) => sendToBitfields(hex, "big")} />
      </div>
      <div className={tab === "can" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <CanFrameView onSendToBitfields={(hex) => sendToBitfields(hex, "big")} />
      </div>
      <div className={tab === "uds" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <UdsDecoderView onSendToBitfields={(hex) => sendToBitfields(hex, "big")} />
      </div>
      <div className={tab === "custom" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <CustomBitfieldView handoff={handoff} />
      </div>

      {/* HELP / GUIDE MODAL */}
      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-4 rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--t-border-subtle)] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[var(--t-text)]">
                  BitScope Guide — Which tab should I use?
                </h2>
                <p className="text-[11px] text-[var(--t-text-muted)]">
                  All decoding runs 100% locally in your browser RAM with zero uploads.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded border border-[var(--t-border)] px-2 py-0.5 font-mono text-xs text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              >
                ×
              </button>
            </div>

            <div className="overflow-auto rounded-lg border border-[var(--t-border-subtle)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[var(--t-surface-2)] font-mono text-[10px] uppercase text-[var(--t-text-muted)]">
                  <tr>
                    <th className="border-b border-[var(--t-border)] px-3 py-2">Tab</th>
                    <th className="border-b border-[var(--t-border)] px-3 py-2">Use It For</th>
                    <th className="border-b border-[var(--t-border)] px-3 py-2">Custom Definitions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--t-border-subtle)]">
                  <tr>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--t-accent)]">ARINC 429</td>
                    <td className="px-3 py-2 text-[var(--t-text)]">
                      Standard 32-bit avionics words (octal Label, SDI, SSM, Odd Parity, BNR/BCD/DISC) &amp; batch logs.
                    </td>
                    <td className="px-3 py-2 text-[var(--t-text-muted)]">
                      Import/export A429 ICD (<code>.json</code> / <code>.csv</code>) &amp; named discrete bits.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--t-accent)]">CAN / CAN FD</td>
                    <td className="px-3 py-2 text-[var(--t-text)]">
                      8-byte CAN 2.0 &amp; 64-byte CAN FD frames, Intel (LE) / Motorola (BE) signals, byte-by-bit matrix.
                    </td>
                    <td className="px-3 py-2 text-[var(--t-text-muted)]">
                      Import local <code>.dbc</code> files (<code>BO_</code>, <code>SG_</code>, <code>VAL_</code>).
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--t-accent)]">UDS (ISO 14229)</td>
                    <td className="px-3 py-2 text-[var(--t-text)]">
                      Diagnostic requests, positive (<code>+0x40</code>) &amp; negative (<code>0x7F</code> NRC) responses, DIDs &amp; 3-byte DTCs.
                    </td>
                    <td className="px-3 py-2 text-[var(--t-text-muted)]">
                      Built-in ISO 14229 SID / NRC / DID lookup tables + ISO-TP prefix strip.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono font-bold text-[var(--t-accent)]">Bitfields &amp; CRC</td>
                    <td className="px-3 py-2 text-[var(--t-text)]">
                      <strong>Anything custom / non-standard:</strong> FPGA/MCU registers, SPI/I2C/UART frames, telemetry packets, or repeating byte streams.
                    </td>
                    <td className="px-3 py-2 text-[var(--t-text-muted)]">
                      Visual Editor, protocol-agnostic <code>.json</code> schema, Saved ICD Library &amp; AI Prompt.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 py-2 font-mono text-[11px] text-[var(--t-text-muted)]">
              <strong className="text-[var(--t-text)]">Tip:</strong> Click{" "}
              <span className="text-[var(--t-accent)]">Send to Bitfields →</span> on any tab to
              inspect its raw bytes with a custom schema. Paste multiple frames (e.g. 2 × 8B = 16B)
              in <strong>Bitfields</strong> and switch to <strong>Repeating Stream</strong> to
              decode them all at once.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
