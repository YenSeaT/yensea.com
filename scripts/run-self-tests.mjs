import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  applyHunkCopy,
  applySingleLineCopy,
  buildFoldableEntries,
  computeAlignedDiff,
  exportUnifiedPatch,
  extractVisibleHtmlText,
  prettyFormatHtml,
} from "../src/lib/diffEngine.ts";

import {
  ARINC429_LABELS,
  decodeArinc429,
  decodeArincMixedFields,
  decodeBcd19,
  decodeBnrSigned,
  encodeArinc429,
  encodeBnrData19,
  exportArincIcdCsv,
  fixOddParity,
  parseArincIcdCsv,
  parseBatchWords,
  reverse8Bits,
} from "../src/lib/arinc429.ts";

import {
  formatAsciiPreview,
  formatCArray,
  formatHexBytes,
  parseHexBytes,
} from "../src/lib/bitscope/bytes.ts";
import { extractCanSignal, parseDbcText } from "../src/lib/bitscope/can.ts";
import { decodeDtc3Bytes, decodeUdsFrame } from "../src/lib/bitscope/uds.ts";
import {
  computeCrc16CcittFalse,
  computeCrc32,
  computeCrc8,
  validateAndDecodeBitfields,
} from "../src/lib/bitscope/customBitfield.ts";
import { createSamplePdfBytes, parsePageRangeSelection } from "../src/lib/pdfEngine.ts";
import { classifyDroppedMode } from "../src/lib/smartDrop.ts";
import {
  autoLayoutGraph,
  exportToDrawIoXml,
  hasCustomLayout,
  parseMermaidFlowchart,
  parsePlantUml,
  serializeToMermaid,
  serializeToPlantUml,
} from "../src/lib/diagramStudio.ts";
import {
  binaryToText,
  computeHashHex,
  decodeBase64,
  decodeHtmlEntities,
  decodeUrl,
  encodeBase64,
  encodeHtmlEntities,
  encodeUrl,
  escapeJsonString,
  hexToText,
  parseTimestampInput,
  runPipeline,
  textToBinary,
  textToHex,
  unescapeJsonString,
} from "../src/lib/data/encoders.ts";
import { decodeJwt, verifyJwtHmac } from "../src/lib/data/jwt.ts";
import {
  detectDataFormat,
  formatXmlString,
  jsonToXml,
  parseCsv,
  queryJsonPath,
  serializeCsv,
  sortJsonKeysDeep,
  validateAndParseData,
} from "../src/lib/data/formats.ts";
import {
  buildRegexSnippet,
  executeRegexSync,
  explainRegexPattern,
} from "../src/lib/data/regexEngine.ts";

const DEFAULT_DIFF_OPTS = {
  ignoreWhitespace: false,
  ignoreCase: false,
  ignoreBlankLines: false,
  autoFormatJson: false,
};

function asciiBytes(str) {
  return Array.from(str, (ch) => ch.charCodeAt(0));
}

describe("Diff Engine (REQ-DIFF-02, REQ-DIFF-04, REQ-DIFF-05, REQ-DIFF-07)", () => {
  it("computes aligned diff with word-level highlights", () => {
    const res = computeAlignedDiff("alpha = 1\nbeta = 2\n", "alpha = 1\nbeta = 9\n", DEFAULT_DIFF_OPTS);
    assert.equal(res.stats.modified, 1);
    assert.equal(res.stats.equal >= 1, true);
    const modRow = res.rows.find((r) => r.leftKind === "mod");
    assert.ok(modRow, "expected modified row");
    assert.ok(modRow.leftSegments?.some((s) => s.changed && s.text.includes("2")));
    assert.ok(modRow.rightSegments?.some((s) => s.changed && s.text.includes("9")));
  });

  it("supports hunk copy, single-line copy, and unified .patch export", () => {
    const mergedHunk = applyHunkCopy("a\nX\nc", "a\nb\nc", 1, 1, 1, 1);
    assert.equal(mergedHunk, "a\nX\nc");

    const mergedLine = applySingleLineCopy("a\nX\nc", "a\nb\nc", 2, 2);
    assert.equal(mergedLine, "a\nX\nc");

    const patch = exportUnifiedPatch("left.txt", "right.txt", "a\nb\nc\n", "a\nX\nc\n");
    assert.match(patch, /--- left\.txt/);
    assert.match(patch, /\+\+\+ right\.txt/);
    assert.match(patch, /-b/);
    assert.match(patch, /\+X/);
  });

  it("folds unchanged stretches outside context window", () => {
    const lines = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);
    const right = [...lines];
    right[10] = "LINE 11 CHANGED";
    const diff = computeAlignedDiff(lines.join("\n"), right.join("\n"), DEFAULT_DIFF_OPTS);
    const folded = buildFoldableEntries(diff.rows, 2, new Set());
    assert.ok(folded.some((e) => e.kind === "fold"), "expected at least one fold entry");
  });

  it("pretty-formats HTML cleanly across tags", () => {
    const pretty = prettyFormatHtml("<div><p>Hello</p><p>World</p></div>");
    assert.ok(pretty.split("\n").length >= 3, "expected multiline pretty HTML");
    assert.match(pretty, /<p>Hello<\/p>|<p>\s*Hello\s*<\/p>/);
    // In Node without DOMParser, extractVisibleHtmlText safely returns input unchanged without crashing.
    const raw = "<p>Hello</p>";
    assert.equal(extractVisibleHtmlText(raw), raw);
  });

  it("activates Fast Mode safely on >8,000 lines", () => {
    const left = Array.from({ length: 4200 }, (_, i) => `row-${i}`).join("\n");
    const right = Array.from({ length: 4200 }, (_, i) => (i === 500 ? "row-500-mod" : `row-${i}`)).join("\n");
    const t0 = Date.now();
    const res = computeAlignedDiff(left, right, DEFAULT_DIFF_OPTS);
    const dt = Date.now() - t0;
    assert.ok(res.stats.modified >= 1 || res.stats.added >= 1 || res.stats.removed >= 1);
    assert.ok(dt < 3000, `expected Fast Mode under 3s, took ${dt}ms`);
  });
});

describe("ARINC 429 Engine (REQ-BIT-03)", () => {
  it("reverses 8-bit label accurately", () => {
    assert.equal(reverse8Bits(0o203), 0b11000001);
    assert.equal(reverse8Bits(reverse8Bits(0o203)), 0o203);
  });

  it("encodes and decodes BNR word round-trip with valid odd parity", () => {
    const data19 = encodeBnrData19(35000, 17, 1);
    const word = encodeArinc429({ labelOctal: "203", sdi: 1, ssm: 3, data19, autoOddParity: true });
    assert.ok(word !== null);
    const decoded = decodeArinc429(word);
    assert.equal(decoded.arincLabelOctal, "203");
    assert.equal(decoded.sdi, 1);
    assert.equal(decoded.ssm, 3);
    assert.equal(decoded.oddParityValid, true);
    const bnr = decodeBnrSigned(decoded.data19, 17, 1);
    assert.equal(bnr.scaled, 35000);
  });

  it("supports negative BNR values and custom MSB/length/offset", () => {
    const negData = encodeBnrData19(-12.5, 12, 0.25);
    const neg = decodeBnrSigned(negData, 12, 0.25);
    assert.equal(neg.scaled, -12.5);

    // Custom sub-field: MSB=20, len=4, value=5, res=2, offset=10 -> 20
    const customWord19 = 5 << (20 - 11 - 4 + 1);
    const custom = decodeBnrSigned(customWord19, 4, 2, 20, 10);
    assert.equal(custom.signedInt, 5);
    assert.equal(custom.scaled, 20);
  });

  it("decodes BCD, repairs odd parity, and evaluates full-word MIXED fields", () => {
    const bcd = decodeBcd19(0x12345, 0);
    assert.ok(bcd.digits.length > 0);

    const evenWord = 0x00000003; // two 1-bits (invalid odd parity)
    const fixed = fixOddParity(evenWord);
    assert.equal(decodeArinc429(fixed).oddParityValid, true);

    const mixed = decodeArincMixedFields(
      0x80000003,
      [
        { name: "LabelLow", startBit: 2, length: 2, type: "uint", color: "#38bdf8" },
        { name: "Parity", startBit: 32, length: 1, type: "bool", color: "#f87171" },
      ],
      true
    );
    assert.equal(mixed[0].raw, 3);
    assert.equal(mixed[1].value, "true (1)");
  });

  it("round-trips ICD CSV and parses batch words", () => {
    const subset = ARINC429_LABELS.slice(0, 3);
    const csv = exportArincIcdCsv(subset);
    const parsed = parseArincIcdCsv(csv);
    assert.equal(parsed.length, subset.length);
    assert.equal(parsed[0].octal, subset[0].octal);

    const batch = parseBatchWords("0xE88B81C1\n0xE88B81C1");
    assert.equal(batch.length, 2);
  });
});

describe("BitScope Bytes, CAN, UDS, Bitfields & CRCs (REQ-BIT-02..06)", () => {
  it("parses forgiving hex input and formats helpers", () => {
    const parsed = parseHexBytes("0xAA, BB:CC-DD_EE FF");
    assert.equal(parsed.error, null);
    assert.deepEqual(parsed.bytes, [0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff]);
    assert.equal(formatHexBytes([0x0a, 0xff]), "0A FF");
    assert.equal(formatCArray([0x12, 0x34]), "{ 0x12, 0x34 }");
    assert.equal(formatAsciiPreview([0x41, 0x00, 0x42]), "A.B");
  });

  it("extracts Intel (LE) and Motorola (BE) CAN signals and parses DBC", () => {
    // Intel signed 16-bit at bit 0 across byte 0..1: 0xF6, 0xFF = -10 * 0.5 + 100 = 95
    const intel = extractCanSignal([0xf6, 0xff, 0, 0, 0, 0, 0, 0], {
      name: "Temp",
      startBit: 0,
      length: 16,
      byteOrder: "intel",
      valueType: "int",
      factor: 0.5,
      offset: 100,
    });
    assert.equal(intel.physicalValue, 95);

    // Motorola unsigned 12-bit starting at MSB bit 7 (byte 0 bit 7..0 + byte 1 bit 7..4): 0x12, 0x30 -> 0x123 = 291
    const moto = extractCanSignal([0x12, 0x30, 0, 0, 0, 0, 0, 0], {
      name: "Speed",
      startBit: 7,
      length: 12,
      byteOrder: "motorola",
      valueType: "uint",
      factor: 1,
      offset: 0,
    });
    assert.equal(moto.numericValue, 0x123);

    const dbc = parseDbcText(`
BO_ 256 EngineData: 8 ECU
 SG_ RPM : 0|16@1+ (0.25,0) [0|16000] "rpm" Vector__XXX
 SG_ Mode : 16|2@1+ (1,0) [0|3] "" Vector__XXX
VAL_ 256 Mode 0 "OFF" 1 "RUN" ;
`);
    assert.equal(dbc.length, 1);
    assert.equal(dbc[0].id, 256);
    assert.equal(dbc[0].signals.length, 2);
    assert.equal(dbc[0].signals[1].valueMap?.["1"], "RUN");
  });

  it("decodes UDS request, positive, negative, SPR, ISO-TP, and 3-byte DTC", () => {
    const req = decodeUdsFrame([0x22, 0xf1, 0x90]);
    assert.equal(req.frameType, "request");
    assert.equal(req.sid, 0x22);

    const pos = decodeUdsFrame([0x62, 0xf1, 0x90, 0x57, 0x42, 0x41]);
    assert.equal(pos.frameType, "positive");
    assert.equal(pos.originSid, 0x22);

    const neg = decodeUdsFrame([0x7f, 0x22, 0x31]);
    assert.equal(neg.frameType, "negative");
    assert.equal(neg.nrc, 0x31);

    const spr = decodeUdsFrame([0x3e, 0x80]);
    assert.equal(spr.suppressPositiveResponse, true);

    const isotp = decodeUdsFrame([0x03, 0x22, 0xf1, 0x90], true);
    assert.equal(isotp.sid, 0x22);

    const dtc = decodeDtc3Bytes(0x01, 0x33, 0x00, 0x09);
    assert.equal(dtc.code, "P0133-00");
  });

  it("decodes 64-bit BigInt bitfields, flags overlap/OOB, and checks CRC vectors", () => {
    const res = validateAndDecodeBitfields(
      [0xff, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01],
      {
        name: "Wide64",
        totalBits: 64,
        bitOrder: "msb0",
        fields: [
          { name: "Top", startBit: 0, length: 8, type: "hex", color: "#38bdf8" },
          { name: "Low", startBit: 56, length: 8, type: "uint", color: "#4ade80" },
          { name: "Overlap", startBit: 4, length: 8, type: "uint", color: "#f87171" },
          { name: "OOB", startBit: 60, length: 8, type: "uint", color: "#f59e0b" },
        ],
      },
      "big"
    );
    assert.equal(res.decoded[0].displayValue, "0xFF");
    assert.equal(res.decoded[1].rawUnsigned, BigInt(1));
    assert.ok(res.warnings.length >= 2, "expected overlap & OOB warnings");

    const vec = asciiBytes("123456789");
    assert.equal(computeCrc8(vec), 0xf4);
    assert.equal(computeCrc16CcittFalse(vec), 0x29b1);
    assert.equal(computeCrc32(vec), 0xcbf43926);
  });
});

describe("PDF Engine & Smart Drop (REQ-PDF-01, REQ-PDF-03, REQ-DIFF-10)", () => {
  it("parses page range selections accurately", () => {
    const set = parsePageRangeSelection("1-2, 4, 99", 5);
    assert.deepEqual(Array.from(set).sort((a, b) => a - b), [0, 1, 3]);
  });

  it("generates a valid 4-page sample PDF locally", async () => {
    const bytes = await createSamplePdfBytes();
    assert.ok(bytes.length > 500, "sample PDF should be non-trivial");
    const header = String.fromCharCode(...bytes.slice(0, 5));
    assert.equal(header, "%PDF-");
  });

  it("classifies smart drag-and-drop payloads into the right Diff Studio mode", () => {
    assert.equal(classifyDroppedMode({ folders: [{ name: "a", files: [] }], files: [] }), "folders");
    assert.equal(classifyDroppedMode({ folders: [], files: [{ name: "a.zip" }] }), "folders");
    assert.equal(classifyDroppedMode({ folders: [], files: [{ name: "a.xlsx" }, { name: "b.csv" }] }), "excel");
    assert.equal(classifyDroppedMode({ folders: [], files: [{ name: "a.html" }, { name: "b.htm" }] }), "html");
    assert.equal(classifyDroppedMode({ folders: [], files: [{ name: "a.png" }, { name: "b.jpg" }] }), "images");
    assert.equal(classifyDroppedMode({ folders: [], files: [{ name: "a.pdf" }, { name: "b.docx" }] }), "docs");
    assert.equal(classifyDroppedMode({ folders: [], files: [{ name: "fw.bin" }, { name: "fw2.bin" }] }), "hex");
    assert.equal(
      classifyDroppedMode({ folders: [], files: [{ name: "a.txt" }, { name: "b.txt" }, { name: "c.txt" }] }),
      "3way"
    );
    assert.equal(classifyDroppedMode({ folders: [], files: [{ name: "a.json" }, { name: "b.json" }] }), "text");
  });
});

describe("Draw Studio Engine (Visual · Mermaid · PlantUML · draw.io)", () => {
  it("parses and round-trips Mermaid flowchart with colors, alignment, bold, and dashed stroke", () => {
    const input = `flowchart LR
  A["Sensor"] -->|"ARINC 429"| B{"Check"}
  style A fill:#e0f2fe,stroke:#0284c7,stroke-width:2px,stroke-dasharray:5 5,color:#0c4a6e,font-weight:bold,font-size:14px
  %% yensea-align: A=left`;
    const graph = parseMermaidFlowchart(input);
    assert.ok(graph, "expected parsed flowchart");
    assert.equal(graph.direction, "LR");
    assert.equal(graph.nodes.length, 2);
    assert.equal(graph.edges.length, 1);
    const nodeA = graph.nodes.find((n) => n.id === "A");
    assert.ok(nodeA);
    assert.equal(nodeA.fill, "#e0f2fe");
    assert.equal(nodeA.stroke, "#0284c7");
    assert.equal(nodeA.strokeWidth, 2);
    assert.equal(nodeA.strokeStyle, "dashed");
    assert.equal(nodeA.textColor, "#0c4a6e");
    assert.equal(nodeA.fontWeight, "bold");
    assert.equal(nodeA.fontSize, 14);
    assert.equal(nodeA.textAlign, "left");

    const out = serializeToMermaid(graph);
    assert.match(out, /flowchart LR/);
    assert.match(out, /fill:#e0f2fe/);
    assert.match(out, /yensea-align: A=left/);
  });

  it("serializes PlantUML (.puml) and .drawio XML with colors and alignment", () => {
    const graph = autoLayoutGraph({
      direction: "LR",
      nodes: [
        {
          id: "N1",
          label: "Avionics",
          shape: "rounded",
          x: 60,
          y: 60,
          width: 160,
          height: 60,
          fill: "#fef3c7",
          stroke: "#d97706",
          textColor: "#78350f",
          textAlign: "left",
          fontWeight: "bold",
          fontSize: 14,
        },
        {
          id: "N2",
          label: "Store",
          shape: "cylinder",
          x: 300,
          y: 60,
          width: 160,
          height: 60,
        },
      ],
      edges: [
        {
          id: "e1",
          from: "N1",
          to: "N2",
          label: "bus",
          arrow: "arrow",
          lineStyle: "dashed",
          color: "#d97706",
        },
      ],
    });

    const puml = serializeToPlantUml(graph);
    assert.match(puml, /^@startuml/);
    assert.match(puml, /@enduml$/);
    assert.match(puml, /database "Store" as N2/);
    assert.match(puml, /#fef3c7;line:d97706;text:78350f/);
    assert.match(puml, /<b>/);
    assert.match(puml, /<size:14>/);
    assert.match(puml, /left to right direction/);

    const roundTrip = parsePlantUml(puml);
    assert.ok(roundTrip, "expected PlantUML round-trip graph");
    assert.equal(roundTrip.nodes.length, 2);
    assert.equal(roundTrip.edges.length, 1);
    const rtN1 = roundTrip.nodes.find((n) => n.id === "N1");
    assert.equal(rtN1?.fill, "#fef3c7");
    assert.equal(rtN1?.fontWeight, "bold");
    assert.equal(rtN1?.textAlign, "left");

    const drawio = exportToDrawIoXml(graph);
    assert.match(drawio, /<mxfile host="yensea\.com"/);
    assert.match(drawio, /fillColor=#fef3c7/);
    assert.match(drawio, /align=left/);
    assert.match(drawio, /fontStyle=1/);
    assert.match(drawio, /shape=cylinder3/);
  });

  it("returns null for non-flowchart Mermaid so sequence/state stay untouched", () => {
    assert.equal(parseMermaidFlowchart("sequenceDiagram\n  A->>B: hi"), null);
    assert.equal(parseMermaidFlowchart("stateDiagram-v2\n  [*] --> INIT"), null);
  });

  it("persists custom dragged positions safely via yensea-pos comments in Mermaid & PlantUML", () => {
    const base = parseMermaidFlowchart("flowchart LR\n  A[Start] --> B[End]");
    assert.ok(base);
    assert.equal(hasCustomLayout(base), false);

    const moved = {
      ...base,
      nodes: base.nodes.map((n) => (n.id === "B" ? { ...n, x: 40, y: 200 } : n)),
    };
    assert.equal(hasCustomLayout(moved), true);

    const mmd = serializeToMermaid(moved);
    assert.match(mmd, /%% yensea-pos: .*B=40,200/);
    const reloadedMmd = parseMermaidFlowchart(mmd);
    assert.equal(reloadedMmd?.nodes.find((n) => n.id === "B")?.y, 200);

    const puml = serializeToPlantUml(moved);
    assert.match(puml, /' yensea-pos: .*B=40,200/);
    const reloadedPuml = parsePlantUml(puml);
    assert.equal(reloadedPuml?.nodes.find((n) => n.id === "B")?.y, 200);
  });
});

describe("Static Build & Security Audit (REQ-PORT-02, REQ-SHELL-02, REQ-SEC-01..03)", () => {
  const outDir = path.resolve("out");

  it("contains all 7 route HTML files, worker, robots.txt, and updated sitemap.xml", (t) => {
    if (!fs.existsSync(outDir)) {
      t.skip("out/ directory not present yet — run npm.cmd run build first");
      return;
    }
    const requiredFiles = [
      "index.html",
      "tools/index.html",
      "tools/diff/index.html",
      "tools/pdf/index.html",
      "tools/bitscope/index.html",
      "tools/mermaid/index.html",
      "tools/aerospace/index.html",
      "pdf.worker.min.mjs",
      "robots.txt",
      "sitemap.xml",
    ];
    for (const rel of requiredFiles) {
      assert.ok(fs.existsSync(path.join(outDir, rel)), `Missing static asset: out/${rel}`);
    }
    const sitemap = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
    assert.match(sitemap, /\/tools\/bitscope\//);
    assert.match(sitemap, /\/tools\/mermaid\//);
  });

  it("configures .htaccess with .mjs JS MIME type and connect-src 'self'", (t) => {
    const htaccessPath = path.join(outDir, ".htaccess");
    if (!fs.existsSync(htaccessPath)) {
      t.skip("out/.htaccess not present yet — run npm.cmd run build first");
      return;
    }
    const htaccess = fs.readFileSync(htaccessPath, "utf8");
    assert.match(htaccess, /text\/javascript.*\.mjs/i);
    assert.match(htaccess, /connect-src 'self'/i);
  });

  it("contains zero stray support-qr.png dev text in exported tools pages", (t) => {
    const toolsHtml = path.join(outDir, "tools/index.html");
    if (!fs.existsSync(toolsHtml)) {
      t.skip("out/tools/index.html not present yet — run npm.cmd run build first");
      return;
    }
    const content = fs.readFileSync(toolsHtml, "utf8");
    assert.doesNotMatch(content, /Drop QR at support-qr\.png/i);
  });

  it("scans out/_next/static chunks for unintended analytics or upload endpoints", (t) => {
    const staticDir = path.join(outDir, "_next/static");
    if (!fs.existsSync(staticDir)) {
      t.skip("out/_next/static not present yet — run npm.cmd run build first");
      return;
    }
    const banned = [
      /google-analytics\.com/i,
      /googletagmanager\.com/i,
      /segment\.io/i,
      /mixpanel\.com/i,
      /hotjar\.com/i,
      /plausible\.io/i,
      /posthog\.com/i,
      /sentry\.io/i,
    ];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(js|css)$/.test(entry.name)) {
          const text = fs.readFileSync(full, "utf8");
          for (const rx of banned) {
            assert.doesNotMatch(text, rx, `Found unintended tracker ${rx} in ${entry.name}`);
          }
        }
      }
    };
    walk(staticDir);
  });
});

describe("Data & Regex Workbench Engines (REQ-DATA-02..06)", () => {
  it("handles UTF-8 Base64/URL/Hex/Binary/HTML/JSON-escape round-trips", async () => {
    const sample = 'Avionics ✓ <alert> "OK" & 100%';
    assert.equal(decodeBase64(encodeBase64(sample)), sample);
    assert.equal(decodeBase64(encodeBase64(sample, true)), sample);
    assert.equal(decodeUrl(encodeUrl(sample)), sample);
    assert.equal(decodeUrl(encodeUrl("a b+c", true), true), "a b+c");
    assert.equal(hexToText(textToHex(sample)), sample);
    assert.equal(binaryToText(textToBinary("Hi!")), "Hi!");
    assert.equal(decodeHtmlEntities(encodeHtmlEntities(sample)), sample);
    assert.equal(unescapeJsonString(escapeJsonString(sample)), sample);

    const sha256 = await computeHashHex("abc", "SHA-256");
    assert.equal(sha256, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("parses timestamps and executes multi-step pipelines safely", () => {
    const ts = parseTimestampInput("1700000000", 1700000060 * 1000);
    assert.equal(ts.valid, true);
    assert.equal(ts.detectedUnit, "seconds");
    assert.equal(ts.isoUtc, "2023-11-14T22:13:20.000Z");

    const encoded = encodeUrl(encodeBase64('{"b":1,"a":2}'));
    const pipe = runPipeline(encoded, ["trim", "url_decode", "b64_decode", "json_pretty"]);
    assert.equal(pipe.failedAt, null);
    assert.match(pipe.finalOutput, /\n\s+"b": 1,/);

    const broken = runPipeline("not-json", ["json_pretty", "uppercase"]);
    assert.equal(broken.failedAt, 0);
    assert.ok(broken.steps[0].error);
    assert.match(broken.steps[1].error ?? "", /Skipped/);
  });

  it("decodes JWTs, flags expiry, and verifies HS256 locally via Web Crypto", async () => {
    const header = encodeBase64(JSON.stringify({ alg: "HS256", typ: "JWT" }), true);
    const payload = encodeBase64(
      JSON.stringify({ sub: "eng-42", iat: 1700000000, exp: 1700003600 }),
      true,
    );
    const signingInput = `${header}.${payload}`;
    const secret = "offline-test-secret";
    const key = await globalThis.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sigBytes = new Uint8Array(
      await globalThis.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signingInput)),
    );
    const sig = Buffer.from(sigBytes).toString("base64url");
    const token = `${signingInput}.${sig}`;

    const decActive = decodeJwt(token, 1700001000);
    assert.equal(decActive.valid, true);
    assert.equal(decActive.isExpired, false);
    assert.equal(decActive.alg, "HS256");

    const decExpired = decodeJwt(token, 1700009999);
    assert.equal(decExpired.isExpired, true);

    const okVerify = await verifyJwtHmac(token, secret);
    assert.equal(okVerify.verified, true);
    const badVerify = await verifyJwtHmac(token, "wrong-secret");
    assert.equal(badVerify.verified, false);
  });

  it("detects, formats, sorts, queries, and converts JSON/XML/CSV", () => {
    assert.equal(detectDataFormat('{"a":1}'), "json");
    assert.equal(detectDataFormat("<root><x/></root>"), "xml");
    assert.equal(detectDataFormat("a,b,c\n1,2,3"), "csv");

    const sorted = sortJsonKeysDeep({ z: 1, a: { d: 2, c: 3 } });
    assert.deepEqual(Object.keys(sorted), ["a", "z"]);
    assert.deepEqual(Object.keys(sorted.a), ["c", "d"]);

    const parsed = validateAndParseData('{"items":[{"id":"A"},{"id":"B"}]}', "json", 2, true);
    assert.equal(parsed.valid, true);
    assert.equal(parsed.table?.sourcePath, "$.items");
    assert.deepEqual(parsed.table?.headers, ["id"]);
    assert.equal(parsed.table?.rows.length, 2);
    assert.deepEqual(queryJsonPath(parsed.jsonValue, "$.items[*].id").result, ["A", "B"]);
    assert.equal(queryJsonPath(parsed.jsonValue, "$.items[1].id").result, "B");

    const flatObj = validateAndParseData('{"service":"fwc","version":"2.4"}', "json");
    assert.deepEqual(flatObj.table?.headers, ["key", "value"]);
    assert.equal(flatObj.table?.rows.length, 2);

    const mixed = validateAndParseData(
      '{"service":"fwc","offlineOnly":true,"channels":[{"id":"CH-1","ok":true}],"tags":["a","b"]}',
      "json",
    );
    assert.equal(mixed.tableSections?.length, 3);
    assert.equal(mixed.tableSections?.[0].kind, "kv");
    assert.equal(mixed.tableSections?.[1].kind, "grid");
    assert.match(mixed.tableSections?.[1].title ?? "", /\$\.channels/);
    assert.equal(mixed.tableSections?.[2].kind, "grid");
    assert.match(mixed.tableSections?.[2].title ?? "", /\$\.tags/);

    const invalid = validateAndParseData('{"a": }', "json");
    assert.equal(invalid.valid, false);
    assert.ok(invalid.error?.message);

    const csv = parseCsv('name,note\nCH1,"a, ""quoted"""\nCH2,ok');
    assert.equal(csv.rows.length, 2);
    assert.equal(csv.rows[0][1], 'a, "quoted"');
    assert.match(serializeCsv(csv.headers, csv.rows), /"a, ""quoted"""/);

    const xml = jsonToXml({ cfg: { mode: "HIL", ok: true } }, "root");
    assert.match(formatXmlString(xml), /<mode>HIL<\/mode>/);
  });

  it("executes regex with named groups, replace, explain, and snippet export", () => {
    const res = executeRegexSync(
      "(?<level>INFO|WARN) (?<id>\\d+)",
      "gd",
      "INFO 101 and WARN 202",
      "[$<level>#$<id>]",
    );
    assert.equal(res.valid, true);
    assert.equal(res.totalMatches, 2);
    assert.equal(res.replaced, "[INFO#101] and [WARN#202]");
    assert.ok(res.matches[0].groups.some((g) => g.key === "level" && g.value === "INFO"));

    const explanation = explainRegexPattern("^(?<id>\\d{2,4})\\b");
    assert.ok(explanation.some((e) => e.meaning.includes('named group "id"')));

    assert.match(buildRegexSnippet("python", "\\d+", "i"), /re\.IGNORECASE/);
    assert.match(buildRegexSnippet("powershell", "\\d+", "i"), /IgnoreCase/);
    assert.match(buildRegexSnippet("ripgrep", "\\d+", "i"), /rg -i/);
  });
});
