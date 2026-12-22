// Pure client-side Regex engine helpers: presets, plain-English explainer, snippet export & safe matching.

export interface RegexGroupEntry {
  key: string;
  value: string | undefined;
  start?: number;
  end?: number;
}

export interface RegexMatchEntry {
  index: number;
  start: number;
  end: number;
  match: string;
  groups: RegexGroupEntry[];
}

export interface RegexRunResult {
  valid: boolean;
  error?: string;
  matches: RegexMatchEntry[];
  totalMatches: number;
  truncated: boolean;
  replaced?: string;
  extracted: string[];
  elapsedMs: number;
}

export interface RegexPreset {
  id: string;
  label: string;
  pattern: string;
  flags: string;
  replacement: string;
  sample: string;
}

export const REGEX_PRESETS: RegexPreset[] = [
  {
    id: "iso-log",
    label: "Log Lines (Timestamp + Level + Msg)",
    pattern: "^(?<ts>\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z)\\s+\\[(?<level>INFO|WARN|ERROR)\\]\\s+(?<msg>.+)$",
    flags: "gm",
    replacement: "$<level> @ $<ts>: $<msg>",
    sample: [
      "2026-12-22T07:10:01Z [INFO] Boot sequence initialized",
      "2026-12-22T07:10:04Z [WARN] CAN-FD frame timeout on ID 0x240",
      "2026-12-22T07:10:07Z [ERROR] ARINC 429 parity mismatch on label 203",
      "2026-12-22T07:10:09Z [INFO] Failover partition active",
    ].join("\n"),
  },
  {
    id: "hex-bytes",
    label: "Hex Bytes / Addresses (0x..)",
    pattern: "\\b0x[0-9A-Fa-f]{2,8}\\b",
    flags: "g",
    replacement: "[$&]",
    sample: "Frame ID=0x240 Data=[0xA5, 0x0F, 0xDEADBEEF] Status=0x00 invalid=0xZZ",
  },
  {
    id: "kv-pairs",
    label: "Key=Value Telemetry Pairs",
    pattern: "(?<key>[A-Za-z_][A-Za-z0-9_]*)=(?<val>\"[^\"]*\"|\\S+)",
    flags: "g",
    replacement: "$<key>: $<val>",
    sample: 'req_id=8821 bus="ARINC 429" latency_ms=14.2 status=PASS retry=0',
  },
  {
    id: "ipv4",
    label: "IPv4 Addresses",
    pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b",
    flags: "g",
    replacement: "<IP:$&>",
    sample: "Targets: 192.168.1.10, 10.0.4.255, bad=999.10.2.3, local=127.0.0.1",
  },
  {
    id: "semver",
    label: "Semantic Versions (SemVer)",
    pattern: "\\bv?(?<major>\\d+)\\.(?<minor>\\d+)\\.(?<patch>\\d+)(?:-(?<pre>[0-9A-Za-z.-]+))?\\b",
    flags: "g",
    replacement: "v$<major>.$<minor>.$<patch>",
    sample: "Releases: 1.0.0, v2.14.3-rc.1, 16.5.1-canary, 3.2 (not semver)",
  },
  {
    id: "email",
    label: "Email Addresses",
    pattern: "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    flags: "gi",
    replacement: "[redacted-email]",
    sample: "Contact ops-team@example.org or qa.lead@sub.domain.co for sign-off.",
  },
];

export function executeRegexSync(
  pattern: string,
  flags: string,
  text: string,
  replacement = "",
  maxStoredMatches = 500,
): RegexRunResult {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (!pattern) {
    return { valid: true, matches: [], totalMatches: 0, truncated: false, extracted: [], elapsedMs: 0 };
  }

  let rx: RegExp;
  try {
    rx = new RegExp(pattern, flags);
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      matches: [],
      totalMatches: 0,
      truncated: false,
      extracted: [],
      elapsedMs: 0,
    };
  }

  const isGlobal = flags.includes("g");
  const matches: RegexMatchEntry[] = [];
  const extracted: string[] = [];
  let totalMatches = 0;

  if (!isGlobal) {
    const m = rx.exec(text);
    if (m) {
      totalMatches = 1;
      extracted.push(m[0]);
      matches.push(buildMatchEntry(m, 0));
    }
  } else {
    rx.lastIndex = 0;
    let m: RegExpExecArray | null;
    let safety = 0;
    while ((m = rx.exec(text)) !== null) {
      totalMatches++;
      if (matches.length < maxStoredMatches) {
        matches.push(buildMatchEntry(m, totalMatches - 1));
        extracted.push(m[0]);
      }
      if (m[0].length === 0) {
        rx.lastIndex++;
      }
      safety++;
      if (safety > 250000) break;
    }
  }

  let replaced: string | undefined;
  try {
    replaced = replacement !== undefined ? text.replace(new RegExp(pattern, flags), replacement) : undefined;
  } catch {
    replaced = undefined;
  }

  const elapsedMs = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
  return {
    valid: true,
    matches,
    totalMatches,
    truncated: totalMatches > maxStoredMatches,
    replaced,
    extracted,
    elapsedMs: Math.round(elapsedMs * 100) / 100,
  };
}

function buildMatchEntry(m: RegExpExecArray, index: number): RegexMatchEntry {
  const groups: RegexGroupEntry[] = [];
  const indices = (m as RegExpExecArray & { indices?: (Array<[number, number] | undefined> & { groups?: Record<string, [number, number] | undefined> }) }).indices;

  for (let i = 1; i < m.length; i++) {
    const span = indices?.[i];
    groups.push({ key: `$${i}`, value: m[i], start: span?.[0], end: span?.[1] });
  }
  if (m.groups) {
    for (const [name, val] of Object.entries(m.groups)) {
      const span = indices?.groups?.[name];
      groups.push({ key: name, value: val, start: span?.[0], end: span?.[1] });
    }
  }

  return {
    index,
    start: m.index,
    end: m.index + m[0].length,
    match: m[0],
    groups,
  };
}

export interface RegexTokenExplanation {
  token: string;
  meaning: string;
}

const ESCAPE_MEANINGS: Record<string, string> = {
  "\\d": "Any digit (0–9)",
  "\\D": "Any non-digit",
  "\\w": "Word character (A–Z, a–z, 0–9, _)",
  "\\W": "Any non-word character",
  "\\s": "Whitespace (space, tab, newline)",
  "\\S": "Any non-whitespace character",
  "\\b": "Word boundary",
  "\\B": "Non-word boundary",
  "\\n": "Newline character",
  "\\t": "Tab character",
  "\\r": "Carriage return",
};

export function explainRegexPattern(pattern: string): RegexTokenExplanation[] {
  const out: RegexTokenExplanation[] = [];
  let i = 0;

  while (i < pattern.length && out.length < 40) {
    const ch = pattern[i];

    if (ch === "\\" && i + 1 < pattern.length) {
      const pair = pattern.slice(i, i + 2);
      out.push({ token: pair, meaning: ESCAPE_MEANINGS[pair] ?? `Literal "${pattern[i + 1]}"` });
      i += 2;
      continue;
    }
    if (ch === "[") {
      const end = pattern.indexOf("]", i + 1);
      if (end !== -1) {
        const cls = pattern.slice(i, end + 1);
        const negated = cls.startsWith("[^");
        out.push({ token: cls, meaning: negated ? "Any char NOT in set" : "Any single char in set" });
        i = end + 1;
        continue;
      }
    }
    if (ch === "(") {
      if (pattern.startsWith("(?:", i)) {
        out.push({ token: "(?:", meaning: "Start non-capturing group" });
        i += 3;
      } else if (pattern.startsWith("(?=", i)) {
        out.push({ token: "(?=", meaning: "Positive lookahead" });
        i += 3;
      } else if (pattern.startsWith("(?!", i)) {
        out.push({ token: "(?!", meaning: "Negative lookahead" });
        i += 3;
      } else if (pattern.startsWith("(?<", i)) {
        const gt = pattern.indexOf(">", i + 3);
        if (gt !== -1) {
          const name = pattern.slice(i + 3, gt);
          out.push({ token: pattern.slice(i, gt + 1), meaning: `Start named group "${name}"` });
          i = gt + 1;
        } else {
          out.push({ token: "(", meaning: "Start capture group" });
          i++;
        }
      } else {
        out.push({ token: "(", meaning: "Start capture group" });
        i++;
      }
      continue;
    }
    if (ch === ")") {
      out.push({ token: ")", meaning: "End group" });
      i++;
      continue;
    }
    if (ch === "{") {
      const end = pattern.indexOf("}", i + 1);
      if (end !== -1 && /^\{\d+(,\d*)?\}$/.test(pattern.slice(i, end + 1))) {
        const q = pattern.slice(i, end + 1);
        out.push({ token: q, meaning: `Quantifier: repeat ${q.slice(1, -1)} times` });
        i = end + 1;
        continue;
      }
    }
    if (ch === "^") out.push({ token: "^", meaning: "Start of string / line (with m)" });
    else if (ch === "$") out.push({ token: "$", meaning: "End of string / line (with m)" });
    else if (ch === ".") out.push({ token: ".", meaning: "Any char (except newline unless s)" });
    else if (ch === "+") out.push({ token: "+", meaning: "1 or more of preceding" });
    else if (ch === "*") out.push({ token: "*", meaning: "0 or more of preceding" });
    else if (ch === "?") out.push({ token: "?", meaning: "Optional (0 or 1) / lazy quantifier" });
    else if (ch === "|") out.push({ token: "|", meaning: "Alternation (OR)" });
    else {
      let lit = ch;
      while (
        i + 1 < pattern.length &&
        !/[\\\[\](){}^$.+*?|]/.test(pattern[i + 1])
      ) {
        i++;
        lit += pattern[i];
      }
      out.push({ token: lit, meaning: `Literal "${lit}"` });
    }
    i++;
  }

  return out;
}

export function buildRegexSnippet(
  lang: "js" | "python" | "powershell" | "ripgrep",
  pattern: string,
  flags: string,
): string {
  const escPy = pattern.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const escPs = pattern.replace(/'/g, "''");
  const escRg = pattern.replace(/'/g, "'\\''");

  if (lang === "js") {
    return `const re = /${pattern.replace(/\//g, "\\/")}/${flags};\nconst matches = [...text.matchAll(re)];`;
  }
  if (lang === "python") {
    const pyFlags = [
      flags.includes("i") ? "re.IGNORECASE" : "",
      flags.includes("m") ? "re.MULTILINE" : "",
      flags.includes("s") ? "re.DOTALL" : "",
    ]
      .filter(Boolean)
      .join(" | ");
    return `import re\npattern = re.compile(r"${escPy}"${pyFlags ? `, ${pyFlags}` : ""})\nmatches = list(pattern.finditer(text))`;
  }
  if (lang === "powershell") {
    const op = flags.includes("i") ? "-match" : "-cmatch";
    return `[regex]::Matches($text, '${escPs}'${flags.includes("i") ? ", 'IgnoreCase'" : ""}) # or $text ${op} '${escPs}'`;
  }
  return `rg ${flags.includes("i") ? "-i " : ""}${flags.includes("s") ? "-U " : ""}'${escRg}' path/to/file.log`;
}
