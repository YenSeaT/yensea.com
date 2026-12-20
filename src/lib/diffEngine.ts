import { createTwoFilesPatch, diffLines, diffWordsWithSpace } from "diff";

export interface WordSegment {
  text: string;
  changed: boolean;
}

export type RowKind = "equal" | "add" | "del" | "mod" | "filler";

export interface AlignedDiffRow {
  index: number;
  hunkId: number | null;
  isHunkStart: boolean;
  leftNum: number | null;
  rightNum: number | null;
  leftText: string | null;
  rightText: string | null;
  leftKind: RowKind;
  rightKind: RowKind;
  leftSegments: WordSegment[] | null;
  rightSegments: WordSegment[] | null;
}

export interface DiffHunk {
  id: number;
  firstRowIndex: number;
  leftStart: number; // 0-based line index
  leftCount: number;
  rightStart: number; // 0-based line index
  rightCount: number;
  kind: "add" | "del" | "mod";
}

export interface DiffOptions {
  ignoreWhitespace: boolean;
  ignoreCase: boolean;
  ignoreBlankLines: boolean;
  trimTrailing: boolean;
  autoFormatJson: boolean;
}

export interface DiffResult {
  rows: AlignedDiffRow[];
  hunks: DiffHunk[];
  stats: {
    added: number;
    removed: number;
    modified: number;
    equal: number;
    totalRows: number;
  };
  normalizedLeft: string;
  normalizedRight: string;
  fastMode?: boolean;
}

function splitLines(text: string): string[] {
  if (text === "") return [];
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  return normalized.endsWith("\n") ? normalized.slice(0, -1).split("\n") : normalized.split("\n");
}

function normalizeForCompare(line: string, opts: DiffOptions): string {
  let out = line;
  if (opts.trimTrailing) out = out.replace(/[ \t]+$/, "");
  if (opts.ignoreWhitespace) out = out.replace(/[ \t]+/g, " ").trim();
  if (opts.ignoreCase) out = out.toLowerCase();
  return out;
}

export function tryFormatJson(text: string): string {
  if (!text.trim()) return text;
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** Removes script tags and injects visual diff highlights into two rendered HTML documents (zero JS execution). */
export function buildHighlightedHtmlPair(
  leftHtml: string,
  rightHtml: string
): { leftSrcDoc: string; rightSrcDoc: string; changedBlocks: number } {
  if (typeof window === "undefined") {
    return { leftSrcDoc: leftHtml, rightSrcDoc: rightHtml, changedBlocks: 0 };
  }

  // Guard huge HTML files (> 350 KB) so DOM walking never freezes the tab
  if (leftHtml.length + rightHtml.length > 350_000) {
    const strip = (s: string) =>
      s.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
    return { leftSrcDoc: strip(leftHtml), rightSrcDoc: strip(rightHtml), changedBlocks: 0 };
  }

  const parseSafe = (html: string) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script").forEach((el) => el.remove());
    return doc;
  };

  const lDoc = parseSafe(leftHtml);
  const rDoc = parseSafe(rightHtml);

  const selector = "h1,h2,h3,h4,h5,h6,p,li,td,th,dt,dd,blockquote,pre,figcaption";
  const getLeafBlocks = (doc: Document) =>
    Array.from(doc.body?.querySelectorAll(selector) ?? []).filter(
      (el) => !el.querySelector(selector)
    );

  const lBlocks = getLeafBlocks(lDoc);
  const rBlocks = getLeafBlocks(rDoc);

  const norm = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();

  // Build exact-text count maps so unchanged blocks stay unhighlighted even if shifted
  const rCounts = new Map<string, number>();
  for (const el of rBlocks) {
    const t = norm(el);
    if (t) rCounts.set(t, (rCounts.get(t) ?? 0) + 1);
  }
  const lCounts = new Map<string, number>();
  for (const el of lBlocks) {
    const t = norm(el);
    if (t) lCounts.set(t, (lCounts.get(t) ?? 0) + 1);
  }

  const rMatchRemain = new Map(rCounts);
  let changedBlocks = 0;
  for (const el of lBlocks) {
    const t = norm(el);
    if (!t) continue;
    const rem = rMatchRemain.get(t) ?? 0;
    if (rem > 0) {
      rMatchRemain.set(t, rem - 1);
    } else {
      el.setAttribute("data-yensea-diff", "del");
      changedBlocks++;
    }
  }

  const lMatchRemain = new Map(lCounts);
  for (const el of rBlocks) {
    const t = norm(el);
    if (!t) continue;
    const rem = lMatchRemain.get(t) ?? 0;
    if (rem > 0) {
      lMatchRemain.set(t, rem - 1);
    } else {
      el.setAttribute("data-yensea-diff", "add");
      changedBlocks++;
    }
  }

  const diffCss = `
    [data-yensea-diff="del"] {
      background: rgba(239, 68, 68, 0.16) !important;
      outline: 1.5px solid rgba(220, 38, 38, 0.55) !important;
      border-radius: 3px;
    }
    [data-yensea-diff="add"] {
      background: rgba(34, 197, 94, 0.16) !important;
      outline: 1.5px solid rgba(22, 163, 74, 0.55) !important;
      border-radius: 3px;
    }
  `;

  const injectCss = (doc: Document) => {
    const style = doc.createElement("style");
    style.textContent = diffCss;
    (doc.head ?? doc.documentElement).appendChild(style);
    return `<!doctype html>\n${doc.documentElement.outerHTML}`;
  };

  return {
    leftSrcDoc: injectCss(lDoc),
    rightSrcDoc: injectCss(rDoc),
    changedBlocks,
  };
}

export function extractVisibleHtmlText(html: string): string {
  if (typeof window === "undefined" || !html.trim()) return html;
  // Guard huge HTML dumps (> 400 KB) using fast linear regex stripping
  if (html.length > 400_000) {
    return html
      .replace(/<(script|style|noscript|template|svg)\b[^<]*(?:(?!<\/\1>)<[^<]*)*<\/\1>/gi, "")
      .replace(/<[^>]+>/g, "\n")
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style, noscript, template, svg").forEach((el) => el.remove());

  const blockTags = new Set([
    "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "BR", "DD", "DETAILS",
    "DIALOG", "DIV", "DL", "DT", "FIELDSET", "FIGCAPTION", "FIGURE",
    "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER",
    "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "SUMMARY",
    "TABLE", "TD", "TH", "TR", "UL",
  ]);

  const chunks: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      if (txt) chunks.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const isBlock = blockTags.has(el.tagName);
    if (isBlock) chunks.push("\n");
    el.childNodes.forEach(walk);
    if (isBlock) chunks.push("\n");
  };

  if (doc.body) walk(doc.body);
  return chunks
    .join(" ")
    .replace(/ *\n */g, "\n")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export function prettyFormatHtml(html: string): string {
  if (!html.trim()) return html;
  // Guard huge HTML dumps (> 300 KB) to prevent main-thread regex freeze
  if (html.length > 300_000) return html;
  const tokens = html
    .replace(/\r\n/g, "\n")
    .replace(/>\s*</g, ">\n<")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const voidTags = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
  let indent = 0;
  const lines: string[] = [];

  for (const token of tokens) {
    if (/^<\//.test(token)) {
      indent = Math.max(0, indent - 1);
      lines.push(`${"  ".repeat(indent)}${token}`);
    } else if (/^<[^!?/][^>]*\/>$/.test(token) || /^<![^>]*>$/.test(token)) {
      lines.push(`${"  ".repeat(indent)}${token}`);
    } else if (/^<([a-zA-Z0-9-]+)[^>]*>/.test(token) && !/<\/[a-zA-Z0-9-]+>$/.test(token)) {
      const match = token.match(/^<([a-zA-Z0-9-]+)/);
      lines.push(`${"  ".repeat(indent)}${token}`);
      if (match && !voidTags.test(match[1])) {
        indent++;
      }
    } else {
      lines.push(`${"  ".repeat(indent)}${token}`);
    }
  }
  return lines.join("\n");
}

function buildWordSegments(leftLine: string, rightLine: string): {
  leftSegments: WordSegment[];
  rightSegments: WordSegment[];
} {
  // Guard huge single lines (e.g. minified bundles) so UI never stalls
  if (leftLine.length + rightLine.length > 2000) {
    return {
      leftSegments: [{ text: leftLine, changed: true }],
      rightSegments: [{ text: rightLine, changed: true }],
    };
  }
  const parts = diffWordsWithSpace(leftLine, rightLine);
  const leftSegments: WordSegment[] = [];
  const rightSegments: WordSegment[] = [];

  for (const p of parts) {
    if (p.added) {
      rightSegments.push({ text: p.value, changed: true });
    } else if (p.removed) {
      leftSegments.push({ text: p.value, changed: true });
    } else {
      leftSegments.push({ text: p.value, changed: false });
      rightSegments.push({ text: p.value, changed: false });
    }
  }
  return { leftSegments, rightSegments };
}

export function computeAlignedDiff(
  rawLeft: string,
  rawRight: string,
  opts: DiffOptions
): DiffResult {
  const prepLeft = opts.autoFormatJson ? tryFormatJson(rawLeft) : rawLeft;
  const prepRight = opts.autoFormatJson ? tryFormatJson(rawRight) : rawRight;

  const leftOrig = splitLines(prepLeft);
  const rightOrig = splitLines(prepRight);

  // Build comparison strings preserving line count alignment when ignoreBlankLines is false
  const leftComp = leftOrig.map((l) => normalizeForCompare(l, opts));
  const rightComp = rightOrig.map((l) => normalizeForCompare(l, opts));

  // Fast O(N) path for huge files (e.g. 3MB HTML dumps) so Myers diff never freezes the browser tab
  const isLarge =
    leftOrig.length + rightOrig.length > 8_000 || prepLeft.length + prepRight.length > 400_000;
  if (isLarge) {
    const rows: AlignedDiffRow[] = [];
    const hunks: DiffHunk[] = [];
    const maxLen = Math.max(leftOrig.length, rightOrig.length);
    const MAX_ROWS = 2000;
    let added = 0;
    let removed = 0;
    let modified = 0;
    let equal = 0;
    let inHunkId: number | null = null;

    for (let i = 0; i < Math.min(maxLen, MAX_ROWS); i++) {
      const hasL = i < leftOrig.length;
      const hasR = i < rightOrig.length;
      const lLine = hasL ? leftOrig[i] : null;
      const rLine = hasR ? rightOrig[i] : null;
      const eq = hasL && hasR && leftComp[i] === rightComp[i];
      if (eq) {
        equal++;
        inHunkId = null;
        rows.push({
          index: i,
          hunkId: null,
          isHunkStart: false,
          leftNum: i + 1,
          rightNum: i + 1,
          leftText: lLine,
          rightText: rLine,
          leftKind: "equal",
          rightKind: "equal",
          leftSegments: null,
          rightSegments: null,
        });
      } else {
        const isStart = inHunkId === null;
        if (isStart) {
          inHunkId = hunks.length;
          hunks.push({
            id: inHunkId,
            firstRowIndex: i,
            leftStart: i,
            leftCount: hasL ? 1 : 0,
            rightStart: i,
            rightCount: hasR ? 1 : 0,
            kind: hasL && hasR ? "mod" : hasR ? "add" : "del",
          });
        }
        if (hasL && hasR) modified++;
        else if (hasR) added++;
        else removed++;
        rows.push({
          index: i,
          hunkId: inHunkId,
          isHunkStart: isStart,
          leftNum: hasL ? i + 1 : null,
          rightNum: hasR ? i + 1 : null,
          leftText: lLine,
          rightText: rLine,
          leftKind: hasL ? (hasR ? "mod" : "del") : "filler",
          rightKind: hasR ? (hasL ? "mod" : "add") : "filler",
          leftSegments: null,
          rightSegments: null,
        });
      }
    }

    return {
      rows,
      hunks,
      stats: { added, removed, modified, equal, totalRows: maxLen },
      normalizedLeft: prepLeft,
      normalizedRight: prepRight,
      fastMode: true,
    };
  }

  const chunks = diffLines(
    leftComp.length ? leftComp.join("\n") + "\n" : "",
    rightComp.length ? rightComp.join("\n") + "\n" : "",
    { ignoreWhitespace: false }
  );

  const rows: AlignedDiffRow[] = [];
  const hunks: DiffHunk[] = [];
  let li = 0;
  let ri = 0;
  let added = 0;
  let removed = 0;
  let modified = 0;
  let equal = 0;

  let cIdx = 0;
  while (cIdx < chunks.length) {
    const cur = chunks[cIdx];
    const count = cur.count ?? splitLines(cur.value).length;

    if (!cur.added && !cur.removed) {
      for (let k = 0; k < count; k++) {
        const lText = leftOrig[li] ?? "";
        const rText = rightOrig[ri] ?? "";
        equal++;
        rows.push({
          index: rows.length,
          hunkId: null,
          isHunkStart: false,
          leftNum: li + 1,
          rightNum: ri + 1,
          leftText: lText,
          rightText: rText,
          leftKind: "equal",
          rightKind: "equal",
          leftSegments: null,
          rightSegments: null,
        });
        li++;
        ri++;
      }
      cIdx++;
      continue;
    }

    // Collect consecutive removed/added pair as a single hunk
    let delCount = 0;
    let addCount = 0;
    if (cur.removed) {
      delCount = count;
      cIdx++;
      if (cIdx < chunks.length && chunks[cIdx].added) {
        addCount = chunks[cIdx].count ?? splitLines(chunks[cIdx].value).length;
        cIdx++;
      }
    } else if (cur.added) {
      addCount = count;
      cIdx++;
    }

    const leftSlice = leftOrig.slice(li, li + delCount);
    const rightSlice = rightOrig.slice(ri, ri + addCount);

    // Optional ignoreBlankLines skip if both slices are purely whitespace
    if (
      opts.ignoreBlankLines &&
      leftSlice.every((l) => l.trim() === "") &&
      rightSlice.every((r) => r.trim() === "")
    ) {
      const pairLen = Math.max(delCount, addCount);
      for (let k = 0; k < pairLen; k++) {
        equal++;
        rows.push({
          index: rows.length,
          hunkId: null,
          isHunkStart: false,
          leftNum: k < delCount ? li + k + 1 : null,
          rightNum: k < addCount ? ri + k + 1 : null,
          leftText: k < delCount ? leftSlice[k] : "",
          rightText: k < addCount ? rightSlice[k] : "",
          leftKind: "equal",
          rightKind: "equal",
          leftSegments: null,
          rightSegments: null,
        });
      }
      li += delCount;
      ri += addCount;
      continue;
    }

    const hunkId = hunks.length;
    const firstRowIndex = rows.length;
    const kind: DiffHunk["kind"] = delCount > 0 && addCount > 0 ? "mod" : addCount > 0 ? "add" : "del";
    hunks.push({
      id: hunkId,
      firstRowIndex,
      leftStart: li,
      leftCount: delCount,
      rightStart: ri,
      rightCount: addCount,
      kind,
    });

    const pairLen = Math.max(delCount, addCount);
    for (let k = 0; k < pairLen; k++) {
      const hasL = k < delCount;
      const hasR = k < addCount;
      if (hasL && hasR) {
        modified++;
        const { leftSegments, rightSegments } = buildWordSegments(leftSlice[k], rightSlice[k]);
        rows.push({
          index: rows.length,
          hunkId,
          isHunkStart: k === 0,
          leftNum: li + k + 1,
          rightNum: ri + k + 1,
          leftText: leftSlice[k],
          rightText: rightSlice[k],
          leftKind: "mod",
          rightKind: "mod",
          leftSegments,
          rightSegments,
        });
      } else if (hasL) {
        removed++;
        rows.push({
          index: rows.length,
          hunkId,
          isHunkStart: k === 0,
          leftNum: li + k + 1,
          rightNum: null,
          leftText: leftSlice[k],
          rightText: null,
          leftKind: "del",
          rightKind: "filler",
          leftSegments: null,
          rightSegments: null,
        });
      } else {
        added++;
        rows.push({
          index: rows.length,
          hunkId,
          isHunkStart: k === 0,
          leftNum: null,
          rightNum: ri + k + 1,
          leftText: null,
          rightText: rightSlice[k],
          leftKind: "filler",
          rightKind: "add",
          leftSegments: null,
          rightSegments: null,
        });
      }
    }

    li += delCount;
    ri += addCount;
  }

  return {
    rows,
    hunks,
    stats: { added, removed, modified, equal, totalRows: rows.length },
    normalizedLeft: prepLeft,
    normalizedRight: prepRight,
  };
}

export function applyHunkCopy(
  sourceText: string,
  targetText: string,
  sourceStart: number,
  sourceCount: number,
  targetStart: number,
  targetCount: number
): string {
  const srcLines = splitLines(sourceText);
  const tgtLines = splitLines(targetText);
  const replacement = srcLines.slice(sourceStart, sourceStart + sourceCount);
  tgtLines.splice(targetStart, targetCount, ...replacement);
  return tgtLines.join("\n");
}

/** Copies or removes a single line inside a diff block (0-based line numbers from AlignedDiffRow). */
export function applySingleLineCopy(
  sourceText: string,
  targetText: string,
  sourceLineNum: number | null,
  targetLineNum: number | null,
  insertAfterLineNum?: number | null
): string {
  const srcLines = splitLines(sourceText);
  const tgtLines = splitLines(targetText);
  const srcLine = sourceLineNum !== null ? srcLines[sourceLineNum - 1] ?? "" : null;

  if (srcLine !== null && targetLineNum !== null) {
    // Modify single paired line
    tgtLines[targetLineNum - 1] = srcLine;
  } else if (srcLine === null && targetLineNum !== null) {
    // Delete extra line on target
    tgtLines.splice(targetLineNum - 1, 1);
  } else if (srcLine !== null && targetLineNum === null) {
    // Insert single line into target
    const idx = insertAfterLineNum && insertAfterLineNum > 0 ? insertAfterLineNum : tgtLines.length;
    tgtLines.splice(Math.min(idx, tgtLines.length), 0, srcLine);
  }
  return tgtLines.join("\n");
}

export function exportUnifiedPatch(
  leftName: string,
  rightName: string,
  leftText: string,
  rightText: string
): string {
  return createTwoFilesPatch(leftName, rightName, leftText, rightText);
}

export type DisplayEntry =
  | { kind: "row"; row: AlignedDiffRow }
  | { kind: "fold"; foldId: string; hiddenRows: AlignedDiffRow[] };

/** Groups unchanged stretches outside `contextLines` into expandable fold rows (GitHub PR style). */
export function buildFoldableEntries(
  rows: AlignedDiffRow[],
  contextLines: number,
  expandedFoldIds: Set<string>
): DisplayEntry[] {
  if (rows.length === 0) return [];
  const keep = new Uint8Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].hunkId !== null) {
      const start = Math.max(0, i - contextLines);
      const end = Math.min(rows.length - 1, i + contextLines);
      for (let j = start; j <= end; j++) keep[j] = 1;
    }
  }

  const out: DisplayEntry[] = [];
  let i = 0;
  while (i < rows.length) {
    if (keep[i]) {
      out.push({ kind: "row", row: rows[i] });
      i++;
      continue;
    }
    const start = i;
    while (i < rows.length && !keep[i]) i++;
    const hiddenRows = rows.slice(start, i);
    const foldId = `fold-${start}-${i}`;
    if (expandedFoldIds.has(foldId) || hiddenRows.length <= 2) {
      for (const hr of hiddenRows) out.push({ kind: "row", row: hr });
    } else {
      out.push({ kind: "fold", foldId, hiddenRows });
    }
  }
  return out;
}
