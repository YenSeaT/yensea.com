export function sanitizeHexString(input: string): string {
  return input
    .trim()
    .replace(/0x/gi, "")
    .replace(/[\s,:\-_]+/g, "");
}

export function parseHexBytes(input: string): { bytes: number[]; error: string | null } {
  const trimmed = input.trim();
  if (!trimmed) return { bytes: [], error: null };
  const cleaned = sanitizeHexString(trimmed);
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    return { bytes: [], error: "Invalid hex character detected (use 0–9, A–F)." };
  }
  if (cleaned.length % 2 !== 0) {
    return { bytes: [], error: "Odd number of hex nibbles — enter pairs of hex digits." };
  }
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i += 2) {
    bytes.push(parseInt(cleaned.slice(i, i + 2), 16));
  }
  return { bytes, error: null };
}

export function formatHexBytes(bytes: number[], sep = " "): string {
  return bytes.map((b) => (b & 0xff).toString(16).toUpperCase().padStart(2, "0")).join(sep);
}

export function formatCArray(bytes: number[]): string {
  return `{ ${bytes.map((b) => `0x${(b & 0xff).toString(16).toUpperCase().padStart(2, "0")}`).join(", ")} }`;
}

export function formatBinaryBytes(bytes: number[], sep = " "): string {
  return bytes.map((b) => (b & 0xff).toString(2).padStart(8, "0")).join(sep);
}

export function formatAsciiPreview(bytes: number[]): string {
  return bytes
    .map((b) => {
      const v = b & 0xff;
      return v >= 0x20 && v <= 0x7e ? String.fromCharCode(v) : ".";
    })
    .join("");
}

export function toMarkdownTable(headers: string[], rows: string[][]): string {
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const head = `| ${headers.map(esc).join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.map(esc).join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}
