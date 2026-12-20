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
    </div>
  );
}
