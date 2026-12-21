"use client";

import { useRef, useState } from "react";
import { Arinc429Studio } from "@/components/tools/Arinc429Studio";
import { CanFrameView } from "@/components/tools/bitscope/CanFrameView";
import { UdsDecoderView } from "@/components/tools/bitscope/UdsDecoderView";
import {
  CustomBitfieldView,
  type BitfieldHandoff,
} from "@/components/tools/bitscope/CustomBitfieldView";
import { ToolGuideModal } from "@/components/tools/ToolGuideModal";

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
      <ToolGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="BitScope Guide — Which tab should I use?"
        subtitle="All decoding runs 100% locally in your browser RAM with zero uploads or telemetry."
        overviewHeading="Protocol Modules"
        overviewColumns={["Tab", "Use It For", "Custom Definitions"]}
        overviewRows={[
          {
            label: "ARINC 429",
            description:
              "Standard 32-bit avionics words (octal Label, SDI, SSM, Odd Parity, BNR/BCD/DISC/MIXED) & batch logs.",
            detail: "Import/export A429 ICD (.json / .csv), full-word 32→1 field builder & named enums.",
          },
          {
            label: "CAN / CAN FD",
            description:
              "8-byte CAN 2.0 & 64-byte CAN FD frames, Intel (LE) / Motorola (BE) signals, byte-by-bit matrix.",
            detail: "Import local .dbc files (BO_, SG_, VAL_) and live CRC strip.",
          },
          {
            label: "UDS (ISO 14229)",
            description:
              "Diagnostic requests, positive (+0x40) & negative (0x7F NRC) responses, DIDs & 3-byte DTCs.",
            detail: "Built-in ISO 14229 SID / NRC / DID lookup tables + ISO-TP prefix strip.",
          },
          {
            label: "Bitfields & CRC",
            description:
              "Anything custom / non-standard: FPGA/MCU registers, SPI/I2C/UART frames, telemetry packets, or repeating byte streams.",
            detail: "Visual Editor, protocol-agnostic .json schema, Saved ICD Library & AI Prompt.",
          },
        ]}
        howToSteps={[
          "Pick the matching protocol tab (ARINC 429, CAN / CAN FD, UDS, or Bitfields & CRC) and load a preset or paste raw hex/binary bytes (prefixes like 0x, spaces, commas, and colons are stripped automatically).",
          "Click individual bits on the 32-bit ruler (ARINC 429) or Byte-by-Bit matrix (CAN / Bitfields) to toggle faults and watch engineering values, hex, and parity/CRC update live.",
          "For ARINC 429, open Label Dictionary to edit field MSB/length/resolution/offset, add custom labels, import/export .json or .csv ICDs, or click + Define in ICD on any unknown label.",
          "Use Send to Bitfields → from ARINC, CAN, or UDS to inspect raw payload bytes under a custom JSON schema or repeating multi-frame stream.",
        ]}
        shortcuts={[
          { keys: "Esc", action: "Close this guide dialog" },
          { keys: "Enter", action: "Apply edited ARINC octal label" },
        ]}
        limitations={[
          "100% offline / client-side only: cannot connect to live CAN/USB hardware adapters, SSH, or serial buses.",
          "Local .dbc import supports standard BO_, SG_, and VAL_ definitions; multiplexed signals, extended attributes (BA_), and value descriptions beyond VAL_ are not parsed.",
          "Custom schemas, ICD overrides, and presets are saved in browser localStorage only — clearing browser site data (or clicking Clear Local Data) permanently removes them.",
          "Large batch captures should be kept under a few thousand frames to maintain snappy browser memory performance.",
        ]}
        tip="Click Send to Bitfields → on any tab to inspect its raw bytes with a custom schema. Paste multiple frames (e.g. 2 × 8B = 16B) in Bitfields and switch to Repeating Stream to decode them all at once."
      />
    </div>
  );
}
