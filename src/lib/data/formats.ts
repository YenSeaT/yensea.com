// Pure client-side JSON / XML / CSV detection, validation, formatting, sorting, query & conversion.

export type DataFormat = "json" | "xml" | "csv";

export interface FormatErrorInfo {
  message: string;
  line?: number;
  column?: number;
}

export interface DataTableResult {
  headers: string[];
  rows: string[][];
  sourcePath?: string;
}

export interface DataTableSection {
  title: string;
  kind: "kv" | "grid";
  headers: string[];
  rows: string[][];
}

export interface ParsedDataResult {
  format: DataFormat;
  valid: boolean;
  error?: FormatErrorInfo;
  formatted: string;
  jsonValue?: unknown;
  table?: DataTableResult;
  tableSections?: DataTableSection[];
  stats: { lines: number; bytes: number; items?: number };
}

export function detectDataFormat(input: string): DataFormat {
  const trimmed = input.trim();
  if (!trimmed) return "json";
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return "json";
  if (trimmed.startsWith("<") && trimmed.includes(">")) return "xml";
  const firstLine = trimmed.split(/\r?\n/)[0] ?? "";
  if (firstLine.includes(",") || firstLine.includes("\t") || firstLine.includes(";")) {
    return "csv";
  }
  return "json";
}

function getLineColFromPos(text: string, pos: number): { line: number; column: number } {
  const slice = text.slice(0, Math.max(0, pos));
  const lines = slice.split("\n");
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

export function sortJsonKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeysDeep);
  }
  if (value !== null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortJsonKeysDeep(obj[key]);
    }
    return sorted;
  }
  return value;
}

export function parseCsv(input: string, delimiter?: string): { headers: string[]; rows: string[][] } {
  const text = input.replace(/^\uFEFF/, "").trim();
  if (!text) return { headers: [], rows: [] };

  const firstLine = text.split(/\r?\n/)[0] ?? "";
  const delim =
    delimiter ??
    (firstLine.includes("\t")
      ? "\t"
      : firstLine.split(";").length > firstLine.split(",").length
        ? ";"
        : ",");

  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(cell);
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell);
        records.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(cell);
        records.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell);
  if (row.length > 1 || row[0] !== "") {
    records.push(row);
  }

  if (records.length === 0) return { headers: [], rows: [] };
  const headers = records[0].map((h, idx) => h.trim() || `col_${idx + 1}`);
  const rows = records.slice(1).map((r) => headers.map((_, idx) => r[idx] ?? ""));
  return { headers, rows };
}

export function serializeCsv(headers: string[], rows: string[][], delimiter = ","): string {
  const esc = (val: string) => {
    if (val.includes('"') || val.includes(delimiter) || val.includes("\n") || val.includes("\r")) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };
  return [headers.map(esc).join(delimiter), ...rows.map((r) => r.map((c) => esc(c ?? "")).join(delimiter))].join(
    "\n",
  );
}

function buildObjectArrayTable(arr: Record<string, unknown>[], sourcePath?: string): DataTableResult {
  const headerSet = new Set<string>();
  for (const item of arr) {
    Object.keys(item).forEach((k) => headerSet.add(k));
  }
  const headers = Array.from(headerSet);
  const rows = arr.map((item) =>
    headers.map((h) => {
      const v = item[h];
      if (v === undefined || v === null) return "";
      return typeof v === "object" ? JSON.stringify(v) : String(v);
    }),
  );
  return sourcePath ? { headers, rows, sourcePath } : { headers, rows };
}

function isObjectArray(value: unknown): value is Record<string, unknown>[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => item !== null && typeof item === "object" && !Array.isArray(item))
  );
}

export function jsonArrayToTable(value: unknown): DataTableResult | undefined {
  if (isObjectArray(value)) {
    return buildObjectArrayTable(value);
  }
  if (Array.isArray(value) && value.length > 0) {
    return {
      headers: ["index", "value"],
      rows: value.map((item, idx) => [
        String(idx),
        item === null || item === undefined
          ? ""
          : typeof item === "object"
            ? JSON.stringify(item)
            : String(item),
      ]),
    };
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return undefined;
    // If an object directly wraps an array of objects (e.g. { "channels": [...] }), surface it directly.
    for (const [k, v] of entries) {
      if (isObjectArray(v)) {
        return buildObjectArrayTable(v, `$.${k}`);
      }
    }
    // Otherwise render a clean Key | Value table for flat/nested objects.
    return {
      headers: ["key", "value"],
      rows: entries.map(([k, v]) => [
        k,
        v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v),
      ]),
      sourcePath: "$",
    };
  }
  return undefined;
}

function formatCellValue(v: unknown): string {
  if (v === null || v === undefined) return "";
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

/**
 * Builds combined table sections for mixed JSON containing both scalar properties and arrays.
 */
export function buildJsonTableSections(value: unknown): DataTableSection[] {
  const sections: DataTableSection[] = [];

  if (isObjectArray(value)) {
    const tbl = buildObjectArrayTable(value);
    sections.push({
      title: `$ (${tbl.rows.length} row${tbl.rows.length === 1 ? "" : "s"})`,
      kind: "grid",
      headers: tbl.headers,
      rows: tbl.rows,
    });
    return sections;
  }

  if (Array.isArray(value) && value.length > 0) {
    sections.push({
      title: `$ (${value.length} item${value.length === 1 ? "" : "s"})`,
      kind: "grid",
      headers: ["index", "value"],
      rows: value.map((item, idx) => [String(idx), formatCellValue(item)]),
    });
    return sections;
  }

  const visitObject = (obj: Record<string, unknown>, pathPrefix: string, depth: number) => {
    const kvRows: string[][] = [];
    const nestedArrays: [string, unknown[]][] = [];
    const nestedObjects: [string, Record<string, unknown>][] = [];

    for (const [k, v] of Object.entries(obj)) {
      if (Array.isArray(v)) {
        if (v.length === 0) {
          kvRows.push([k, "[]"]);
        } else {
          nestedArrays.push([k, v]);
        }
      } else if (v !== null && typeof v === "object" && depth < 2) {
        const sub = v as Record<string, unknown>;
        const hasInnerArray = Object.values(sub).some((sv) => Array.isArray(sv) && sv.length > 0);
        if (hasInnerArray) {
          nestedObjects.push([k, sub]);
        } else {
          kvRows.push([k, formatCellValue(v)]);
        }
      } else {
        kvRows.push([k, formatCellValue(v)]);
      }
    }

    if (kvRows.length > 0) {
      sections.push({
        title: `Properties (${pathPrefix})`,
        kind: "kv",
        headers: ["property", "value"],
        rows: kvRows,
      });
    }

    for (const [k, arr] of nestedArrays) {
      const fullPath = `${pathPrefix}.${k}`;
      if (isObjectArray(arr)) {
        const tbl = buildObjectArrayTable(arr);
        sections.push({
          title: `${fullPath} (${tbl.rows.length} row${tbl.rows.length === 1 ? "" : "s"})`,
          kind: "grid",
          headers: tbl.headers,
          rows: tbl.rows,
        });
      } else {
        sections.push({
          title: `${fullPath} (${arr.length} item${arr.length === 1 ? "" : "s"})`,
          kind: "grid",
          headers: ["index", "value"],
          rows: arr.map((item, idx) => [String(idx), formatCellValue(item)]),
        });
      }
    }

    for (const [k, sub] of nestedObjects) {
      visitObject(sub, `${pathPrefix}.${k}`, depth + 1);
    }
  };

  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    visitObject(value as Record<string, unknown>, "$", 0);
  }

  return sections;
}

/**
 * Builds combined table sections for XML containing attributes, scalar elements & repeated tags.
 */
export function buildXmlTableSections(xml: string): DataTableSection[] {
  if (typeof DOMParser === "undefined") return [];
  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror") || !doc.documentElement) return [];

  const root = doc.documentElement;
  const sections: DataTableSection[] = [];
  const kvRows: string[][] = [];

  for (const attr of Array.from(root.attributes)) {
    kvRows.push([`@${attr.name}`, attr.value]);
  }

  const groups = new Map<string, Element[]>();
  for (const child of Array.from(root.children)) {
    const list = groups.get(child.tagName) ?? [];
    list.push(child);
    groups.set(child.tagName, list);
  }

  const repeated: [string, Element[]][] = [];
  for (const [tag, els] of groups.entries()) {
    if (els.length === 1 && els[0].children.length === 0 && els[0].attributes.length === 0) {
      kvRows.push([tag, (els[0].textContent ?? "").trim()]);
    } else {
      repeated.push([tag, els]);
    }
  }

  if (kvRows.length > 0) {
    sections.push({
      title: `Properties (<${root.tagName}>)`,
      kind: "kv",
      headers: ["element / @attr", "value"],
      rows: kvRows,
    });
  }

  for (const [tag, els] of repeated) {
    const recordMaps: Record<string, string>[] = els.map((el) => {
      const rec: Record<string, string> = {};
      for (const attr of Array.from(el.attributes)) {
        rec[`@${attr.name}`] = attr.value;
      }
      if (el.children.length === 0) {
        const text = (el.textContent ?? "").trim();
        if (text || Object.keys(rec).length === 0) {
          rec["#text"] = text;
        }
      } else {
        for (const sub of Array.from(el.children)) {
          const val = (sub.textContent ?? "").trim();
          const key = rec[sub.tagName] !== undefined ? `${sub.tagName}[]` : sub.tagName;
          rec[key] = rec[key] ? `${rec[key]}, ${val}` : val;
        }
      }
      return rec;
    });

    const headerSet = new Set<string>();
    for (const rec of recordMaps) {
      Object.keys(rec).forEach((k) => headerSet.add(k));
    }
    const headers = Array.from(headerSet);
    const rows = recordMaps.map((rec) => headers.map((h) => rec[h] ?? ""));

    sections.push({
      title: `<${tag}> (${els.length} item${els.length === 1 ? "" : "s"})`,
      kind: "grid",
      headers,
      rows,
    });
  }

  return sections;
}

export function formatXmlString(xml: string, indent = "  "): string {
  const normalized = xml.replace(/>\s+</g, "><").trim();
  const tokens = normalized.split(/(<[^>]+>)/g).filter((t) => t.length > 0);
  const lines: string[] = [];
  let depth = 0;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.startsWith("<?") || tok.startsWith("<!")) {
      lines.push(indent.repeat(depth) + tok);
    } else if (tok.startsWith("</")) {
      depth = Math.max(0, depth - 1);
      lines.push(indent.repeat(depth) + tok);
    } else if (tok.startsWith("<") && tok.endsWith("/>")) {
      lines.push(indent.repeat(depth) + tok);
    } else if (tok.startsWith("<")) {
      const next = tokens[i + 1];
      const next2 = tokens[i + 2];
      if (next && !next.startsWith("<") && next2 && next2.startsWith("</")) {
        lines.push(indent.repeat(depth) + tok + next.trim() + next2);
        i += 2;
      } else {
        lines.push(indent.repeat(depth) + tok);
        depth++;
      }
    } else {
      const trimmed = tok.trim();
      if (trimmed) lines.push(indent.repeat(depth) + trimmed);
    }
  }
  return lines.join("\n");
}

function escapeXmlText(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeTagName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9_.\-:]/g, "_");
  return /^[A-Za-z_]/.test(cleaned) ? cleaned : `n_${cleaned}`;
}

export function jsonToXml(value: unknown, rootName = "root", indent = "  "): string {
  const render = (node: unknown, tag: string, depth: number): string => {
    const pad = indent.repeat(depth);
    const safeTag = sanitizeTagName(tag);
    if (node === null || node === undefined) {
      return `${pad}<${safeTag} />`;
    }
    if (Array.isArray(node)) {
      if (node.length === 0) return `${pad}<${safeTag} />`;
      return node.map((item) => render(item, tag, depth)).join("\n");
    }
    if (typeof node === "object") {
      const entries = Object.entries(node as Record<string, unknown>);
      if (entries.length === 0) return `${pad}<${safeTag} />`;
      const inner = entries.map(([k, v]) => render(v, k, depth + 1)).join("\n");
      return `${pad}<${safeTag}>\n${inner}\n${pad}</${safeTag}>`;
    }
    return `${pad}<${safeTag}>${escapeXmlText(String(node))}</${safeTag}>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>\n${render(value, rootName, 0)}`;
}

export function validateAndParseData(
  input: string,
  format: DataFormat,
  indent: string | number = 2,
  sortKeys = false,
): ParsedDataResult {
  const bytes = new TextEncoder().encode(input).byteLength;
  const lines = input ? input.split(/\r?\n/).length : 0;

  if (!input.trim()) {
    return { format, valid: true, formatted: "", stats: { lines: 0, bytes: 0 } };
  }

  if (format === "json") {
    try {
      const rawValue = JSON.parse(input) as unknown;
      const value = sortKeys ? sortJsonKeysDeep(rawValue) : rawValue;
      const formatted = JSON.stringify(value, null, indent);
      const table = jsonArrayToTable(value);
      const tableSections = buildJsonTableSections(value);
      const items = Array.isArray(value)
        ? value.length
        : value && typeof value === "object"
          ? Object.keys(value as Record<string, unknown>).length
          : undefined;
      return {
        format,
        valid: true,
        formatted,
        jsonValue: value,
        table,
        tableSections,
        stats: { lines: formatted.split("\n").length, bytes, items },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const posMatch = msg.match(/position\s+(\d+)/i);
      const lineColMatch = msg.match(/line\s+(\d+)\s+column\s+(\d+)/i);
      let line: number | undefined;
      let column: number | undefined;
      if (lineColMatch) {
        line = Number(lineColMatch[1]);
        column = Number(lineColMatch[2]);
      } else if (posMatch) {
        const lc = getLineColFromPos(input, Number(posMatch[1]));
        line = lc.line;
        column = lc.column;
      }
      return {
        format,
        valid: false,
        error: { message: msg, line, column },
        formatted: input,
        stats: { lines, bytes },
      };
    }
  }

  if (format === "xml") {
    if (typeof DOMParser !== "undefined") {
      const parser = new DOMParser();
      const doc = parser.parseFromString(input, "application/xml");
      const errNode = doc.querySelector("parsererror");
      if (errNode) {
        return {
          format,
          valid: false,
          error: { message: (errNode.textContent ?? "Invalid XML syntax.").trim().slice(0, 260) },
          formatted: input,
          stats: { lines, bytes },
        };
      }
    }
    const indentStr = typeof indent === "number" ? " ".repeat(indent) : indent;
    const formatted = formatXmlString(input, indentStr);
    const tableSections = buildXmlTableSections(input);
    const primaryGrid = tableSections.find((s) => s.kind === "grid") ?? tableSections[0];
    return {
      format,
      valid: true,
      formatted,
      table: primaryGrid
        ? { headers: primaryGrid.headers, rows: primaryGrid.rows, sourcePath: primaryGrid.title }
        : undefined,
      tableSections,
      stats: { lines: formatted.split("\n").length, bytes },
    };
  }

  // CSV
  const table = parseCsv(input);
  const jsonValue = table.rows.map((r) => {
    const obj: Record<string, string> = {};
    table.headers.forEach((h, i) => {
      obj[h] = r[i] ?? "";
    });
    return obj;
  });
  return {
    format: "csv",
    valid: true,
    formatted: serializeCsv(table.headers, table.rows),
    jsonValue,
    table,
    stats: { lines, bytes, items: table.rows.length },
  };
}

/**
 * Lightweight offline JSON path query supporting:
 *   $, $.a.b, $.items[0].name, $.items[*].id, items.0.id
 */
export function queryJsonPath(value: unknown, query: string): { result: unknown; error: string | null } {
  const q = query.trim();
  if (!q || q === "$") return { result: value, error: null };

  const normalized = q.replace(/^\$\.?/, "");
  if (!normalized) return { result: value, error: null };

  const segments: (string | number | "*")[] = [];
  const tokenRegex = /\[(\*|\d+|"([^"]*)"|'([^']*)')\]|([^.\[\]]+)/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(normalized)) !== null) {
    if (m[1] === "*") {
      segments.push("*");
    } else if (m[1] !== undefined && /^\d+$/.test(m[1])) {
      segments.push(Number(m[1]));
    } else if (m[2] !== undefined) {
      segments.push(m[2]);
    } else if (m[3] !== undefined) {
      segments.push(m[3]);
    } else if (m[4] !== undefined) {
      segments.push(m[4]);
    }
  }

  if (segments.length === 0) {
    return { result: undefined, error: "Invalid query syntax. Try $.items[0].id or $.items[*].name" };
  }

  let current: unknown[] = [value];
  let wildcardUsed = false;

  for (const seg of segments) {
    const next: unknown[] = [];
    for (const node of current) {
      if (seg === "*") {
        wildcardUsed = true;
        if (Array.isArray(node)) next.push(...node);
        else if (node && typeof node === "object") next.push(...Object.values(node as Record<string, unknown>));
      } else if (typeof seg === "number") {
        if (Array.isArray(node) && seg >= 0 && seg < node.length) {
          next.push(node[seg]);
        }
      } else {
        if (node && typeof node === "object" && !Array.isArray(node)) {
          const obj = node as Record<string, unknown>;
          if (Object.prototype.hasOwnProperty.call(obj, seg)) {
            next.push(obj[seg]);
          }
        } else if (Array.isArray(node) && /^\d+$/.test(seg)) {
          const idx = Number(seg);
          if (idx >= 0 && idx < node.length) next.push(node[idx]);
        }
      }
    }
    current = next;
  }

  if (wildcardUsed) return { result: current, error: null };
  return { result: current.length === 0 ? undefined : current[0], error: null };
}

export function queryXmlXPath(xml: string, xpath: string): { results: string[]; error: string | null } {
  if (typeof DOMParser === "undefined" || typeof XPathResult === "undefined") {
    return { results: [], error: "XPath evaluation requires a browser DOM environment." };
  }
  const q = xpath.trim();
  if (!q) return { results: [], error: null };

  const parser = new DOMParser();
  const doc = parser.parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) {
    return { results: [], error: "Fix XML syntax errors before running XPath." };
  }

  try {
    const evalRes = doc.evaluate(q, doc, null, XPathResult.ANY_TYPE, null);
    const out: string[] = [];
    if (evalRes.resultType === XPathResult.STRING_TYPE) {
      out.push(evalRes.stringValue);
    } else if (evalRes.resultType === XPathResult.NUMBER_TYPE) {
      out.push(String(evalRes.numberValue));
    } else if (evalRes.resultType === XPathResult.BOOLEAN_TYPE) {
      out.push(String(evalRes.booleanValue));
    } else {
      let node = evalRes.iterateNext();
      let count = 0;
      while (node && count < 500) {
        out.push(node.textContent ?? "");
        node = evalRes.iterateNext();
        count++;
      }
    }
    return { results: out, error: null };
  } catch (err) {
    return { results: [], error: err instanceof Error ? err.message : String(err) };
  }
}

export const SAMPLE_JSON = `{
  "service": "fwc-telemetry-gateway",
  "version": "2.4.1",
  "offlineOnly": true,
  "channels": [
    { "id": "CH-01", "bus": "ARINC-429", "rateHz": 20, "status": "OK" },
    { "id": "CH-02", "bus": "CAN-FD", "rateHz": 500, "status": "WARN" },
    { "id": "CH-03", "bus": "UDS-ISO14229", "rateHz": 10, "status": "OK" }
  ]
}`;

export const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<flightWarningConfig env="HIL">
  <channel id="CH-01" bus="ARINC-429">
    <rateHz>20</rateHz>
    <status>OK</status>
  </channel>
  <channel id="CH-02" bus="CAN-FD">
    <rateHz>500</rateHz>
    <status>WARN</status>
  </channel>
</flightWarningConfig>`;

export const SAMPLE_CSV = `id,bus,rateHz,status,owner
CH-01,ARINC-429,20,OK,Avionics
CH-02,CAN-FD,500,WARN,HIL-Lab
CH-03,UDS-ISO14229,10,OK,Diagnostics
CH-04,ARINC-653,40,OK,RTOS`;
