"use client";

import { useRef, useState } from "react";
import { StructuredDataView } from "@/components/tools/data/StructuredDataView";
import { RegexLabView } from "@/components/tools/data/RegexLabView";
import { EncodeTokenView } from "@/components/tools/data/EncodeTokenView";
import { PipelineView } from "@/components/tools/data/PipelineView";
import { ToolGuideModal } from "@/components/tools/ToolGuideModal";

type DataTab = "structured" | "regex" | "encode" | "pipeline";

export function DataWorkbench() {
  const [tab, setTab] = useState<DataTab>("structured");
  const [showGuide, setShowGuide] = useState(false);
  const [pipelineHandoff, setPipelineHandoff] = useState<{ rev: number; text: string } | null>(null);
  const [dataHandoff, setDataHandoff] = useState<{ rev: number; text: string } | null>(null);
  const revRef = useRef(1);

  const sendToPipeline = (text: string) => {
    setPipelineHandoff({ rev: revRef.current++, text });
    setTab("pipeline");
  };

  const sendToData = (text: string) => {
    setDataHandoff({ rev: revRef.current++, text });
    setTab("structured");
  };

  return (
    <div className="flex h-[calc(100vh-44px)] flex-col overflow-hidden bg-[var(--t-bg)]">
      {/* PRIMARY TOOLBAR */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface)] px-3 py-1.5 text-xs">
        <div className="inline-flex flex-wrap rounded-md border border-[var(--t-border)] bg-[var(--t-surface-2)] p-0.5">
          {(
            [
              { id: "structured", label: "Structured Data" },
              { id: "regex", label: "Regex Lab" },
              { id: "encode", label: "Encode / JWT / Hash" },
              { id: "pipeline", label: "Pipeline" },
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
            title="Zero backend calls, zero uploads, zero telemetry. Open Browser DevTools → Network tab to verify zero outbound requests while working."
            className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-semibold text-emerald-700 sm:inline-flex dark:text-emerald-400"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Offline / Zero-Upload Verified
          </span>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="rounded border border-[var(--t-accent)] bg-[var(--t-accent-soft)] px-2 py-0.5 font-semibold text-[var(--t-accent)] hover:bg-[var(--t-accent)] hover:text-white"
          >
            ? Guide
          </button>
        </div>
      </div>

      {/* WORKSPACES — kept mounted so state persists across tab switches */}
      <div className={tab === "structured" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <StructuredDataView onSendToPipeline={sendToPipeline} incoming={dataHandoff} />
      </div>
      <div className={tab === "regex" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <RegexLabView />
      </div>
      <div className={tab === "encode" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <EncodeTokenView />
      </div>
      <div className={tab === "pipeline" ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "hidden"}>
        <PipelineView onSendToData={sendToData} incoming={pipelineHandoff} />
      </div>

      {/* GUIDE MODAL */}
      <ToolGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Data & Regex Workbench Guide"
        subtitle="100% client-side in browser RAM. Zero uploads, zero API calls, zero telemetry."
        overviewHeading="Workbench Tabs"
        overviewColumns={["Tab", "What It Does", "Key Highlights"]}
        overviewRows={[
          {
            label: "Structured Data",
            description: "Format, validate, sort keys, query & convert JSON, XML, and CSV/TSV files locally.",
            detail: "Code / Tree / Table views, $.path & XPath queries, .xlsx export.",
          },
          {
            label: "Regex Lab",
            description: "Offline regex101-style tester with live highlights, named groups, Replace & Extract.",
            detail: "1.5s Web Worker ReDoS guard, plain-English explainer & code snippets.",
          },
          {
            label: "Encode / JWT / Hash",
            description: "UTF-8 Base64/Base64URL, URL, Hex, Binary, HTML/JSON escapes, JWT Inspector, Timestamps & SHA.",
            detail: "Web Crypto HS256/384/512 verify & local file SHA-1/256/384/512.",
          },
          {
            label: "Pipeline",
            description: "Chain multiple transforms sequentially (e.g., URL Decode → Base64 → JSON Pretty).",
            detail: "Intermediate preview & error pinpointing at each step.",
          },
        ]}
        howToSteps={[
          "Paste confidential payloads or drop local files directly onto the editor — everything stays strictly inside your browser memory.",
          "In Structured Data, use Auto-Detect, Sort Keys (great before diffing), or type a query like $.channels[*].id (JSON) or //channel/@id (XML).",
          "In Regex Lab, pick an engineering preset or write a pattern with flags (g/i/m/s/u/d); switch tabs on the right to Replace, Extract, Explain, or copy JS/Python/PowerShell/ripgrep code.",
          "In Encode / JWT / Hash, inspect tokens offline with expiry badges and optional local HMAC verification using the browser's Web Crypto API.",
        ]}
        shortcuts={[{ keys: "Esc", action: "Close this guide dialog" }]}
        limitations={[
          "Regex Lab uses JavaScript's native RegExp engine (not PCRE or Python backtracking extensions).",
          "JWT signature verification runs locally for HMAC algorithms (HS256/HS384/HS512); asymmetric RS256/ES256 JWK verification is not included in v1.",
          "Match highlight spans in Regex Lab are capped at 300 spans to keep the DOM responsive on large logs (total match count stays accurate).",
          "All inputs exist only in active browser RAM and are never transmitted or persisted to any server.",
        ]}
        tip="Use → Pipeline in Structured Data and → Structured Data in Pipeline to round-trip encoded API payloads quickly without leaving the page."
      />
    </div>
  );
}
