import JSZip from "jszip";
import type { DiffResult, WordSegment } from "@/lib/diffEngine";

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSegsHtml(segs: WordSegment[] | null, text: string | null, cls: string): string {
  if (text === null) return "";
  if (!segs) return escHtml(text);
  return segs
    .map((seg) => (seg.changed ? `<mark class="${cls}">${escHtml(seg.text)}</mark>` : escHtml(seg.text)))
    .join("");
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const REPORT_CSS = `
*{box-sizing:border-box}
body{margin:0;font:13px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f6f7f9;color:#111827}
header{padding:16px 20px;background:#fff;border-bottom:1px solid #d8dee6;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}
h1{margin:0;font-size:16px;font-weight:700}
.meta{font:12px ui-monospace,SFMono-Regular,Menlo,monospace;color:#526071}
.stats{display:flex;gap:10px;font:12px ui-monospace,SFMono-Regular,Menlo,monospace}
.add{color:#0f5132;background:#e6f6ec;padding:2px 8px;border-radius:4px}
.del{color:#842029;background:#fdecec;padding:2px 8px;border-radius:4px}
.mod{color:#6c4a00;background:#fff5db;padding:2px 8px;border-radius:4px}
.controls{padding:8px 20px;background:#f0f2f5;border-bottom:1px solid #d8dee6;display:flex;gap:10px;align-items:center}
.controls button{cursor:pointer;border:1px solid #cbd5e1;background:#fff;border-radius:6px;padding:4px 10px;font:12px ui-monospace,monospace}
.controls button.active{background:#2563eb;color:#fff;border-color:#2563eb}
.wrap{overflow:auto;padding:12px 20px 32px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d8dee6;font:12px/20px ui-monospace,SFMono-Regular,Menlo,monospace}
th{background:#f0f2f5;border:1px solid #d8dee6;padding:6px 8px;text-align:left;font-size:11px;color:#475569}
td{border-bottom:1px solid #e9edf2;border-right:1px solid #e9edf2;padding:1px 8px;vertical-align:top;white-space:pre-wrap;word-break:break-word}
td.ln{width:46px;text-align:right;color:#94a3b8;background:#f8fafc;user-select:none}
tr.eq{}
tr.r-add td.r{background:#e6f6ec;color:#0f5132}
tr.r-del td.l{background:#fdecec;color:#842029}
tr.r-mod td.l{background:#fff5db;color:#6c4a00}
tr.r-mod td.r{background:#e6f6ec;color:#0f5132}
td.filler{background:repeating-linear-gradient(-45deg,rgba(100,116,139,.08),rgba(100,116,139,.08) 4px,transparent 4px,transparent 8px)}
mark.hl-l{background:#f8c6c6;border-radius:2px;color:#7f1d1d}
mark.hl-r{background:#b7ebd0;border-radius:2px;color:#065f46}
body.diffs-only tr.eq{display:none}
a.back{color:#2563eb;text-decoration:none;font:12px ui-monospace,monospace}
a.back:hover{text-decoration:underline}
`;

export function buildTextDiffHtmlReport(
  leftName: string,
  rightName: string,
  diff: DiffResult,
  backLink?: string
): string {
  const rowsHtml = diff.rows
    .map((r) => {
      const isEq = r.hunkId === null;
      const trCls = isEq
        ? "eq"
        : r.leftKind === "mod"
          ? "r-mod"
          : r.leftKind === "del"
            ? "r-del"
            : "r-add";
      const lCls = r.leftKind === "filler" ? "filler" : "l";
      const rCls = r.rightKind === "filler" ? "filler" : "r";
      return `<tr class="${trCls}">
        <td class="ln">${r.leftNum ?? ""}</td>
        <td class="${lCls}">${renderSegsHtml(r.leftSegments, r.leftText, "hl-l")}</td>
        <td class="ln">${r.rightNum ?? ""}</td>
        <td class="${rCls}">${renderSegsHtml(r.rightSegments, r.rightText, "hl-r")}</td>
      </tr>`;
    })
    .join("\n");

  const backHtml = backLink ? `<a class="back" href="${escHtml(backLink)}">← Back to Folder Summary</a>` : "";
  const ts = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Diff Report: ${escHtml(leftName)} vs ${escHtml(rightName)}</title>
<style>${REPORT_CSS}</style>
</head>
<body>
<header>
  <div>
    ${backHtml}
    <h1>${escHtml(leftName)} &nbsp;vs&nbsp; ${escHtml(rightName)}</h1>
    <div class="meta">Generated offline by Yensea Diff Studio · ${ts}</div>
  </div>
  <div class="stats">
    <span class="add">+${diff.stats.added} added</span>
    <span class="del">-${diff.stats.removed} removed</span>
    <span class="mod">~${diff.stats.modified} modified</span>
    <span class="meta">${diff.stats.equal} equal</span>
  </div>
</header>
<div class="controls">
  <button id="btnAll" class="active" onclick="document.body.classList.remove('diffs-only');this.classList.add('active');document.getElementById('btnDiff').classList.remove('active')">All Lines</button>
  <button id="btnDiff" onclick="document.body.classList.add('diffs-only');this.classList.add('active');document.getElementById('btnAll').classList.remove('active')">Diffs Only</button>
</div>
<div class="wrap">
  <table>
    <thead>
      <tr>
        <th style="width:46px">#</th>
        <th style="width:46%">Left: ${escHtml(leftName)}</th>
        <th style="width:46px">#</th>
        <th style="width:46%">Right: ${escHtml(rightName)}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</div>
</body>
</html>`;
}

export interface ExcelReportRow {
  rowKind: "equal" | "mod" | "add" | "del";
  leftRowNum: number | null;
  rightRowNum: number | null;
  leftCells: string[];
  rightCells: string[];
  diffCols: boolean[];
}

export function buildExcelDiffHtmlReport(
  leftName: string,
  rightName: string,
  sheetName: string,
  colNames: string[],
  rows: ExcelReportRow[],
  changedRows: number,
  changedCells: number
): string {
  const ts = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
  const body = rows
    .filter((r) => r.rowKind !== "equal")
    .map((r) => {
      const cells = colNames
        .map((_, c) => {
          const isDiff = r.rowKind === "mod" && r.diffCols[c];
          if (r.rowKind === "add") {
            return `<td class="r" style="background:#e6f6ec;color:#0f5132">${escHtml(r.rightCells[c] ?? "")}</td>`;
          }
          if (r.rowKind === "del") {
            return `<td class="l" style="background:#fdecec;color:#842029">${escHtml(r.leftCells[c] ?? "")}</td>`;
          }
          if (isDiff) {
            return `<td style="background:#fff5db"><div style="color:#842029">L: ${escHtml(r.leftCells[c] ?? "")}</div><div style="color:#0f5132">R: ${escHtml(r.rightCells[c] ?? "")}</div></td>`;
          }
          return `<td>${escHtml(r.leftCells[c] ?? "")}</td>`;
        })
        .join("");
      return `<tr><td class="ln">${r.rowKind.toUpperCase()}</td><td class="ln">${r.leftRowNum ?? "—"} / ${r.rightRowNum ?? "—"}</td>${cells}</tr>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Excel Diff: ${escHtml(sheetName)}</title>
<style>${REPORT_CSS}</style>
</head>
<body>
<header>
  <div>
    <h1>${escHtml(leftName)} vs ${escHtml(rightName)} — Sheet: ${escHtml(sheetName)}</h1>
    <div class="meta">Generated offline by Yensea Diff Studio · ${ts}</div>
  </div>
  <div class="stats">
    <span class="mod">${changedRows} changed row(s)</span>
    <span class="meta">${changedCells} modified cell(s)</span>
  </div>
</header>
<div class="wrap">
  <table>
    <thead>
      <tr>
        <th style="width:60px">Status</th>
        <th style="width:74px">L / R</th>
        ${colNames.map((c) => `<th>${escHtml(c)}</th>`).join("")}
      </tr>
    </thead>
    <tbody>${body || `<tr><td colspan="${colNames.length + 2}">No differences found.</td></tr>`}</tbody>
  </table>
</div>
</body>
</html>`;
}

export interface FolderZipEntry {
  relPath: string;
  status: "same" | "modified" | "left-only" | "right-only";
  leftSize: number | null;
  rightSize: number | null;
  diff?: DiffResult;
}

export async function exportFolderReportZip(
  leftFolderName: string,
  rightFolderName: string,
  entries: FolderZipEntry[]
): Promise<Blob> {
  const zip = new JSZip();
  const ts = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";

  const rowsHtml = entries
    .map((e, idx) => {
      const reportFile = e.status === "modified" && e.diff ? `files/diff-${idx}.html` : null;
      if (reportFile && e.diff) {
        zip.file(
          reportFile,
          buildTextDiffHtmlReport(
            `${leftFolderName}/${e.relPath}`,
            `${rightFolderName}/${e.relPath}`,
            e.diff,
            "../index.html"
          )
        );
      }
      const badgeCls =
        e.status === "modified"
          ? "mod"
          : e.status === "right-only"
            ? "add"
            : e.status === "left-only"
              ? "del"
              : "meta";
      const link = reportFile
        ? `<a class="back" href="${reportFile}">View Diff →</a>`
        : "—";
      return `<tr>
        <td><span class="${badgeCls}">${e.status.toUpperCase()}</span></td>
        <td>${escHtml(e.relPath)}</td>
        <td class="ln">${e.leftSize !== null ? `${e.leftSize} B` : "—"}</td>
        <td class="ln">${e.rightSize !== null ? `${e.rightSize} B` : "—"}</td>
        <td>${link}</td>
      </tr>`;
    })
    .join("\n");

  const counts = {
    mod: entries.filter((e) => e.status === "modified").length,
    same: entries.filter((e) => e.status === "same").length,
    left: entries.filter((e) => e.status === "left-only").length,
    right: entries.filter((e) => e.status === "right-only").length,
  };

  const indexHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Folder Diff Report: ${escHtml(leftFolderName)} vs ${escHtml(rightFolderName)}</title>
<style>${REPORT_CSS}</style>
</head>
<body>
<header>
  <div>
    <h1>Folder Compare: ${escHtml(leftFolderName)} vs ${escHtml(rightFolderName)}</h1>
    <div class="meta">Generated offline by Yensea Diff Studio · ${ts}</div>
  </div>
  <div class="stats">
    <span class="mod">${counts.mod} modified</span>
    <span class="del">${counts.left} left-only</span>
    <span class="add">${counts.right} right-only</span>
    <span class="meta">${counts.same} identical</span>
  </div>
</header>
<div class="wrap">
  <table>
    <thead>
      <tr>
        <th style="width:110px">Status</th>
        <th>Relative Path</th>
        <th style="width:90px">Left Size</th>
        <th style="width:90px">Right Size</th>
        <th style="width:120px">Report</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</div>
</body>
</html>`;

  zip.file("index.html", indexHtml);
  return zip.generateAsync({ type: "blob" });
}
