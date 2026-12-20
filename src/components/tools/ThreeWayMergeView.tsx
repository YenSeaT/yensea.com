"use client";

import { useEffect, useMemo, useState } from "react";
import { triggerDownload } from "@/lib/diffReport";

type ConflictResolution = "unresolved" | "left" | "base" | "right" | "both-lr" | "both-rl";

interface MergeBlock {
  id: string;
  kind: "equal" | "auto-left" | "auto-right" | "conflict";
  baseLines: string[];
  leftLines: string[];
  rightLines: string[];
}

const SAMPLE_BASE = `{
  "system": "FWS-Core",
  "partition": "ARINC-653-A",
  "heartbeatMs": 50,
  "dalLevel": "DAL-A",
  "timeoutMs": 1200,
  "auralChime": "enabled"
}`;

const SAMPLE_LEFT = `{
  "system": "FWS-Core",
  "partition": "ARINC-653-B",
  "heartbeatMs": 25,
  "dalLevel": "DAL-A",
  "timeoutMs": 800,
  "auralChime": "enabled"
}`;

const SAMPLE_RIGHT = `{
  "system": "FWS-Core",
  "partition": "ARINC-653-C",
  "heartbeatMs": 50,
  "dalLevel": "DAL-A",
  "timeoutMs": 1000,
  "auralChime": "enabled",
  "redundancyCheck": true
}`;

function splitLines(text: string): string[] {
  if (!text) return [];
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

/** Line-aligned 3-way merge separating unchanged, clean auto-merges, and true conflicts. */
function computeThreeWayBlocks(baseText: string, leftText: string, rightText: string): MergeBlock[] {
  const b = splitLines(baseText);
  const l = splitLines(leftText);
  const r = splitLines(rightText);
  const maxLen = Math.max(b.length, l.length, r.length);
  const blocks: MergeBlock[] = [];

  for (let i = 0; i < maxLen; i++) {
    const bl = b[i] ?? "";
    const ll = l[i] ?? "";
    const rl = r[i] ?? "";

    const hasB = i < b.length;
    const hasL = i < l.length;
    const hasR = i < r.length;

    const sameBL = hasB === hasL && bl === ll;
    const sameBR = hasB === hasR && bl === rl;
    const sameLR = hasL === hasR && ll === rl;

    let kind: MergeBlock["kind"];
    if (sameBL && sameBR) kind = "equal";
    else if (sameLR) kind = "auto-left"; // both sides made the exact same change
    else if (sameBR && !sameBL) kind = "auto-left";
    else if (sameBL && !sameBR) kind = "auto-right";
    else kind = "conflict";

    const prev = blocks[blocks.length - 1];
    if (prev && prev.kind === kind) {
      if (hasB) prev.baseLines.push(bl);
      if (hasL) prev.leftLines.push(ll);
      if (hasR) prev.rightLines.push(rl);
    } else {
      blocks.push({
        id: `blk-${i}`,
        kind,
        baseLines: hasB ? [bl] : [],
        leftLines: hasL ? [ll] : [],
        rightLines: hasR ? [rl] : [],
      });
    }
  }
  return blocks;
}

function resolveBlockLines(block: MergeBlock, choice: ConflictResolution): string[] {
  if (block.kind === "equal") return block.baseLines;
  if (block.kind === "auto-left") return block.leftLines;
  if (block.kind === "auto-right") return block.rightLines;
  switch (choice) {
    case "left":
      return block.leftLines;
    case "base":
      return block.baseLines;
    case "right":
      return block.rightLines;
    case "both-lr":
      return [...block.leftLines, ...block.rightLines];
    case "both-rl":
      return [...block.rightLines, ...block.leftLines];
    default:
      return [
        "<<<<<<< LEFT (Ours)",
        ...block.leftLines,
        "||||||| BASE",
        ...block.baseLines,
        "=======",
        ...block.rightLines,
        ">>>>>>> RIGHT (Theirs)",
      ];
  }
}

export function ThreeWayMergeView({
  externalDrop,
}: {
  externalDrop?: { rev: number; files: File[] } | null;
}) {
  const [baseName, setBaseName] = useState("config-base.json");
  const [leftName, setLeftName] = useState("config-ours.json");
  const [rightName, setRightName] = useState("config-theirs.json");
  const [baseText, setBaseText] = useState(SAMPLE_BASE);
  const [leftText, setLeftText] = useState(SAMPLE_LEFT);
  const [rightText, setRightText] = useState(SAMPLE_RIGHT);
  const [resolutions, setResolutions] = useState<Record<string, ConflictResolution>>({});
  const [copied, setCopied] = useState(false);

  const blocks = useMemo(
    () => computeThreeWayBlocks(baseText, leftText, rightText),
    [baseText, leftText, rightText]
  );

  const conflicts = useMemo(() => blocks.filter((b) => b.kind === "conflict"), [blocks]);
  const unresolvedCount = conflicts.filter(
    (c) => !resolutions[c.id] || resolutions[c.id] === "unresolved"
  ).length;

  const autoMergedCount = useMemo(
    () => blocks.filter((b) => b.kind === "auto-left" || b.kind === "auto-right").length,
    [blocks]
  );

  const mergedText = useMemo(
    () => blocks.flatMap((b) => resolveBlockLines(b, resolutions[b.id] ?? "unresolved")).join("\n"),
    [blocks, resolutions]
  );

  const loadFile = async (file: File | undefined, side: "base" | "left" | "right") => {
    if (!file) return;
    const text = await file.text();
    setResolutions({});
    if (side === "base") {
      setBaseName(file.name);
      setBaseText(text);
    } else if (side === "left") {
      setLeftName(file.name);
      setLeftText(text);
    } else {
      setRightName(file.name);
      setRightText(text);
    }
  };

  useEffect(() => {
    if (!externalDrop?.files?.length) return;
    const [f0, f1, f2] = externalDrop.files;
    queueMicrotask(() => {
      if (f0) void loadFile(f0, "left");
      if (f1) void loadFile(f1, "base");
      if (f2) void loadFile(f2, "right");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDrop?.rev]);

  const loadSample = () => {
    setBaseName("config-base.json");
    setLeftName("config-ours.json");
    setRightName("config-theirs.json");
    setBaseText(SAMPLE_BASE);
    setLeftText(SAMPLE_LEFT);
    setRightText(SAMPLE_RIGHT);
    setResolutions({});
  };

  const copyMerged = () => {
    void navigator.clipboard?.writeText(mergedText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const resolveAll = (choice: ConflictResolution) => {
    const next: Record<string, ConflictResolution> = {};
    for (const c of conflicts) next[c.id] = choice;
    setResolutions(next);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--t-bg)]">
      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--t-border)] bg-[var(--t-surface-2)] px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 font-mono">
          <span
            className={`rounded px-2 py-0.5 font-semibold ${
              unresolvedCount > 0
                ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {unresolvedCount > 0
              ? `${unresolvedCount} conflict(s) remaining`
              : conflicts.length > 0
                ? "All conflicts resolved ✓"
                : "Clean auto-merge ✓"}
          </span>
          <span className="text-[var(--t-text-muted)]">
            {autoMergedCount} auto-merged hunk(s)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono">
          <button
            type="button"
            onClick={loadSample}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 hover:border-[var(--t-accent)]"
          >
            Sample
          </button>
          {conflicts.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => resolveAll("left")}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 hover:border-[var(--t-accent)]"
              >
                All Left
              </button>
              <button
                type="button"
                onClick={() => resolveAll("right")}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 hover:border-[var(--t-accent)]"
              >
                All Right
              </button>
              <button
                type="button"
                onClick={() => setResolutions({})}
                className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2 py-0.5 text-[var(--t-text-muted)] hover:text-[var(--t-text)]"
              >
                Reset
              </button>
            </>
          )}
          <button
            type="button"
            onClick={copyMerged}
            className="rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-2.5 py-0.5 hover:border-[var(--t-accent)]"
          >
            {copied ? "Copied ✓" : "Copy Merged"}
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                new Blob([mergedText], { type: "text/plain;charset=utf-8" }),
                `merged-${leftName}`
              )
            }
            className="rounded bg-[var(--t-accent)] px-2.5 py-0.5 font-semibold text-white hover:bg-[var(--t-accent-hover)]"
          >
            Save Merged
          </button>
        </div>
      </div>

      {/* Top 3 Editable Input Panes: Left (Ours) | Base | Right (Theirs) */}
      <div className="grid min-h-[210px] max-h-[38%] shrink-0 grid-cols-1 divide-y border-b-2 border-[var(--t-border)] md:grid-cols-3 md:divide-x md:divide-y-0">
        {(
          [
            { side: "left", label: "LEFT (OURS)", name: leftName, value: leftText, set: setLeftText },
            { side: "base", label: "BASE (COMMON)", name: baseName, value: baseText, set: setBaseText },
            { side: "right", label: "RIGHT (THEIRS)", name: rightName, value: rightText, set: setRightText },
          ] as const
        ).map((pane) => (
          <div key={pane.side} className="flex min-h-0 flex-col overflow-hidden bg-[var(--t-surface)]">
            <div className="flex h-7 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-2.5 font-mono text-[10px]">
              <span className="truncate font-semibold text-[var(--t-text)]">
                <span className="mr-1.5 text-[var(--t-text-faint)]">{pane.label}</span>
                {pane.name}
              </span>
              <label className="cursor-pointer rounded border border-[var(--t-border)] bg-[var(--t-surface)] px-1.5 py-0.5 text-[var(--t-accent)] hover:border-[var(--t-accent)]">
                Open
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => void loadFile(e.target.files?.[0], pane.side)}
                />
              </label>
            </div>
            <textarea
              value={pane.value}
              onChange={(e) => {
                pane.set(e.target.value);
                setResolutions({});
              }}
              spellCheck={false}
              className="min-h-0 flex-1 resize-none bg-[var(--t-surface)] p-2.5 font-mono text-xs leading-[18px] text-[var(--t-text)] focus:outline-none"
            />
          </div>
        ))}
      </div>

      {/* Bottom: Interactive Merged Output with Per-Conflict Action Pills */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--t-surface)]">
        <div className="flex h-7 shrink-0 items-center justify-between border-b border-[var(--t-border-subtle)] bg-[var(--t-surface-2)] px-3 font-mono text-[10px] text-[var(--t-text-muted)]">
          <span className="font-semibold text-[var(--t-text)]">MERGED OUTPUT</span>
          <span>Click resolution buttons on each amber conflict block</span>
        </div>

        <div className="min-h-0 flex-1 overflow-auto font-mono text-xs">
          {blocks.map((block) => {
            const choice = resolutions[block.id] ?? "unresolved";
            if (block.kind === "equal") {
              return block.baseLines.map((line, i) => (
                <div
                  key={`${block.id}-${i}`}
                  className="whitespace-pre px-3 py-0.5 leading-[20px] text-[var(--t-text)]"
                >
                  {line || "\u00A0"}
                </div>
              ));
            }
            if (block.kind === "auto-left" || block.kind === "auto-right") {
              const lines = block.kind === "auto-left" ? block.leftLines : block.rightLines;
              return (
                <div
                  key={block.id}
                  className="border-l-2 border-emerald-500 bg-[var(--diff-add-bg)]"
                >
                  <div className="px-3 pt-0.5 text-[9px] font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                    Auto-merged from {block.kind === "auto-left" ? "Left" : "Right"}
                  </div>
                  {lines.map((line, i) => (
                    <div
                      key={i}
                      className="whitespace-pre px-3 py-0.5 leading-[20px] text-[var(--diff-add-text)]"
                    >
                      {line || "\u00A0"}
                    </div>
                  ))}
                </div>
              );
            }

            // Conflict block with 1-click resolution buttons
            const resolved = choice !== "unresolved";
            const outLines = resolveBlockLines(block, choice);
            return (
              <div
                key={block.id}
                className={`border-y border-l-4 ${
                  resolved
                    ? "border-y-[var(--t-border-subtle)] border-l-[var(--t-accent)] bg-[var(--t-accent-soft)]"
                    : "border-y-amber-500/40 border-l-amber-500 bg-[var(--diff-mod-bg)]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 text-[10px]">
                  <span className="font-bold uppercase">
                    {resolved ? `Resolved (${choice})` : "Conflict"}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: "left", label: "Use Left" },
                        { id: "base", label: "Use Base" },
                        { id: "right", label: "Use Right" },
                        { id: "both-lr", label: "Both (L+R)" },
                        { id: "both-rl", label: "Both (R+L)" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setResolutions((prev) => ({ ...prev, [block.id]: opt.id }))
                        }
                        className={`rounded border px-2 py-0.5 font-mono font-semibold ${
                          choice === opt.id
                            ? "border-[var(--t-accent)] bg-[var(--t-accent)] text-white"
                            : "border-[var(--t-border)] bg-[var(--t-surface)] text-[var(--t-text)] hover:border-[var(--t-accent)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                {outLines.map((line, i) => (
                  <div key={i} className="whitespace-pre px-3 py-0.5 leading-[20px]">
                    {line || "\u00A0"}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
