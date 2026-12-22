// 100% client-side encoding, decoding, timestamp, hashing & pipeline helpers.
// Pure functions (Node & browser compatible; zero network calls).

export function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!cleaned) return new Uint8Array(0);
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned + "=".repeat(padLen);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded)) {
    throw new Error("Invalid Base64 character sequence.");
  }
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function encodeBase64(text: string, urlSafe = false): string {
  const b64 = bytesToBase64(utf8ToBytes(text));
  return urlSafe ? b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : b64;
}

export function decodeBase64(b64: string): string {
  return bytesToUtf8(base64ToBytes(b64));
}

export function encodeUrl(text: string, formPlus = false): string {
  const enc = encodeURIComponent(text);
  return formPlus ? enc.replace(/%20/g, "+") : enc;
}

export function decodeUrl(text: string, formPlus = false): string {
  const normalized = formPlus ? text.replace(/\+/g, "%20") : text;
  return decodeURIComponent(normalized);
}

export function textToHex(text: string, sep = " "): string {
  return Array.from(utf8ToBytes(text))
    .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
    .join(sep);
}

export function sanitizeHex(input: string): string {
  return input
    .trim()
    .replace(/0x/gi, "")
    .replace(/[\s,:\-_]+/g, "");
}

export function hexToBytesStrict(input: string): Uint8Array {
  const cleaned = sanitizeHex(input);
  if (!cleaned) return new Uint8Array(0);
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    throw new Error("Invalid hex character detected (expected 0–9, A–F).");
  }
  if (cleaned.length % 2 !== 0) {
    throw new Error("Odd number of hex digits — provide complete byte pairs.");
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < cleaned.length; i += 2) {
    out[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
  }
  return out;
}

export function hexToText(hex: string): string {
  return bytesToUtf8(hexToBytesStrict(hex));
}

export function textToBinary(text: string, sep = " "): string {
  return Array.from(utf8ToBytes(text))
    .map((b) => b.toString(2).padStart(8, "0"))
    .join(sep);
}

export function binaryToText(bin: string): string {
  const cleaned = bin.trim().replace(/[\s,_\-]+/g, "");
  if (!cleaned) return "";
  if (!/^[01]+$/.test(cleaned)) {
    throw new Error("Invalid binary input (expected 0 and 1 only).");
  }
  if (cleaned.length % 8 !== 0) {
    throw new Error("Binary length must be a multiple of 8 bits.");
  }
  const out = new Uint8Array(cleaned.length / 8);
  for (let i = 0; i < cleaned.length; i += 8) {
    out[i / 8] = parseInt(cleaned.slice(i, i + 8), 2);
  }
  return bytesToUtf8(out);
}

const HTML_ENCODE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function encodeHtmlEntities(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ENCODE_MAP[ch] ?? ch);
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, "\u00A0")
    .replace(/&amp;/g, "&");
}

export function escapeJsonString(text: string): string {
  return JSON.stringify(text).slice(1, -1);
}

export function unescapeJsonString(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return JSON.parse(trimmed) as string;
  }
  return JSON.parse(`"${text.replace(/(?<!\\)"/g, '\\"')}"`) as string;
}

export interface TimestampInfo {
  valid: boolean;
  error?: string;
  detectedUnit?: "seconds" | "milliseconds" | "microseconds" | "iso";
  epochSeconds?: number;
  epochMs?: number;
  isoUtc?: string;
  utcString?: string;
  relative?: string;
}

export function parseTimestampInput(input: string, nowMs = Date.now()): TimestampInfo {
  const raw = input.trim();
  if (!raw) return { valid: false, error: "Enter an epoch number or ISO-8601 date string." };

  let ms: number;
  let detectedUnit: TimestampInfo["detectedUnit"];

  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    const num = Number(raw);
    if (!Number.isFinite(num)) return { valid: false, error: "Timestamp number is out of range." };
    const abs = Math.abs(num);
    if (abs >= 1e14) {
      detectedUnit = "microseconds";
      ms = num / 1000;
    } else if (abs >= 1e11) {
      detectedUnit = "milliseconds";
      ms = num;
    } else {
      detectedUnit = "seconds";
      ms = num * 1000;
    }
  } else {
    const parsed = Date.parse(raw);
    if (Number.isNaN(parsed)) {
      return { valid: false, error: "Could not parse date. Try Unix epoch or YYYY-MM-DDTHH:mm:ssZ." };
    }
    detectedUnit = "iso";
    ms = parsed;
  }

  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    return { valid: false, error: "Timestamp is outside the valid JavaScript Date range." };
  }

  const diffSec = Math.round((ms - nowMs) / 1000);
  const absSec = Math.abs(diffSec);
  let relative: string;
  if (absSec < 5) relative = "just now";
  else if (absSec < 60) relative = `${absSec}s ${diffSec >= 0 ? "from now" : "ago"}`;
  else if (absSec < 3600) relative = `${Math.round(absSec / 60)}m ${diffSec >= 0 ? "from now" : "ago"}`;
  else if (absSec < 86400) relative = `${Math.round(absSec / 3600)}h ${diffSec >= 0 ? "from now" : "ago"}`;
  else relative = `${Math.round(absSec / 86400)}d ${diffSec >= 0 ? "from now" : "ago"}`;

  return {
    valid: true,
    detectedUnit,
    epochSeconds: Math.floor(ms / 1000),
    epochMs: Math.round(ms),
    isoUtc: date.toISOString(),
    utcString: date.toUTCString(),
    relative,
  };
}

export type HashAlgorithm = "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

export async function computeHashHex(
  data: Uint8Array | string,
  algorithm: HashAlgorithm,
): Promise<string> {
  const bytes = typeof data === "string" ? utf8ToBytes(data) : data;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await globalThis.crypto.subtle.digest(algorithm, copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export type PipelineOpId =
  | "trim"
  | "lowercase"
  | "uppercase"
  | "url_decode"
  | "url_encode"
  | "b64_decode"
  | "b64_encode"
  | "b64url_encode"
  | "hex_decode"
  | "hex_encode"
  | "html_decode"
  | "html_encode"
  | "json_unescape"
  | "json_escape"
  | "json_pretty"
  | "json_minify"
  | "sort_lines"
  | "dedupe_lines"
  | "reverse";

export interface PipelineOpMeta {
  id: PipelineOpId;
  label: string;
  group: "Clean" | "Encode / Decode" | "JSON" | "Lines";
}

export const PIPELINE_OPS: PipelineOpMeta[] = [
  { id: "trim", label: "Trim Whitespace", group: "Clean" },
  { id: "lowercase", label: "Lowercase", group: "Clean" },
  { id: "uppercase", label: "Uppercase", group: "Clean" },
  { id: "reverse", label: "Reverse Text", group: "Clean" },
  { id: "url_decode", label: "URL Decode", group: "Encode / Decode" },
  { id: "url_encode", label: "URL Encode", group: "Encode / Decode" },
  { id: "b64_decode", label: "Base64 / URL Decode", group: "Encode / Decode" },
  { id: "b64_encode", label: "Base64 Encode", group: "Encode / Decode" },
  { id: "b64url_encode", label: "Base64URL Encode", group: "Encode / Decode" },
  { id: "hex_decode", label: "Hex → UTF-8", group: "Encode / Decode" },
  { id: "hex_encode", label: "UTF-8 → Hex", group: "Encode / Decode" },
  { id: "html_decode", label: "HTML Entities Decode", group: "Encode / Decode" },
  { id: "html_encode", label: "HTML Entities Encode", group: "Encode / Decode" },
  { id: "json_unescape", label: "JSON Unescape", group: "JSON" },
  { id: "json_escape", label: "JSON Escape", group: "JSON" },
  { id: "json_pretty", label: "JSON Pretty (2-sp)", group: "JSON" },
  { id: "json_minify", label: "JSON Minify", group: "JSON" },
  { id: "sort_lines", label: "Sort Lines (A–Z)", group: "Lines" },
  { id: "dedupe_lines", label: "Deduplicate Lines", group: "Lines" },
];

export interface PipelineStepResult {
  op: PipelineOpId;
  label: string;
  output: string;
  error: string | null;
}

export function applyPipelineOp(input: string, op: PipelineOpId): string {
  switch (op) {
    case "trim":
      return input.trim();
    case "lowercase":
      return input.toLowerCase();
    case "uppercase":
      return input.toUpperCase();
    case "reverse":
      return Array.from(input).reverse().join("");
    case "url_decode":
      return decodeUrl(input, false);
    case "url_encode":
      return encodeUrl(input, false);
    case "b64_decode":
      return decodeBase64(input);
    case "b64_encode":
      return encodeBase64(input, false);
    case "b64url_encode":
      return encodeBase64(input, true);
    case "hex_decode":
      return hexToText(input);
    case "hex_encode":
      return textToHex(input, " ");
    case "html_decode":
      return decodeHtmlEntities(input);
    case "html_encode":
      return encodeHtmlEntities(input);
    case "json_unescape":
      return unescapeJsonString(input);
    case "json_escape":
      return escapeJsonString(input);
    case "json_pretty":
      return JSON.stringify(JSON.parse(input), null, 2);
    case "json_minify":
      return JSON.stringify(JSON.parse(input));
    case "sort_lines":
      return input.split(/\r?\n/).sort((a, b) => a.localeCompare(b)).join("\n");
    case "dedupe_lines":
      return Array.from(new Set(input.split(/\r?\n/))).join("\n");
  }
}

export function runPipeline(
  input: string,
  ops: PipelineOpId[],
): { steps: PipelineStepResult[]; finalOutput: string; failedAt: number | null } {
  const steps: PipelineStepResult[] = [];
  let current = input;
  let failedAt: number | null = null;

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const meta = PIPELINE_OPS.find((m) => m.id === op);
    const label = meta?.label ?? op;
    if (failedAt !== null) {
      steps.push({ op, label, output: "", error: "Skipped due to earlier error." });
      continue;
    }
    try {
      const next = applyPipelineOp(current, op);
      steps.push({ op, label, output: next, error: null });
      current = next;
    } catch (err) {
      failedAt = i;
      steps.push({
        op,
        label,
        output: "",
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { steps, finalOutput: current, failedAt };
}
