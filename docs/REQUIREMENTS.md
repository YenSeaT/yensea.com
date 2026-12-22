# System Requirements — yensea.com & Tools Suite

Every requirement has a stable ID mapped to automated self-tests, interactive browser tests, and human QA in [TEST_PLAN.md](./TEST_PLAN.md).

## 1. Portfolio & Sitemap (`REQ-PORT-*`)

| ID | Requirement |
| --- | --- |
| `REQ-PORT-01` | The root portfolio route (`/`) renders cleanly with zero console errors, responsive layout, and working navigation to `/tools/`. |
| `REQ-PORT-02` | `sitemap.xml` includes `/`, `/tools/`, `/tools/diff/`, `/tools/pdf/`, `/tools/bitscope/`, `/tools/mermaid/`, and `/tools/aerospace/` (lower priority `0.3` for the legacy notice page). |
| `REQ-PORT-03` | Legacy `/tools/aerospace/` displays a clean `--t-*` notice card redirecting visitors to `/tools/bitscope/` and `/tools/mermaid/` without shipping duplicate outdated ARINC/Mermaid code. |

## 2. Shared Tools Shell & Launcher (`REQ-SHELL-*`)

| ID | Requirement |
| --- | --- |
| `REQ-SHELL-01` | `/tools/` launcher displays all 4 flagship tools (`Diff Studio`, `PDF Privacy Suite`, `BitScope`, `Mermaid Studio`) with distinct SVG icons, snappy search, grid/list views, and `localStorage`-persisted favorites. |
| `REQ-SHELL-02` | No stray developer/placeholder text (e.g., `"Drop QR at support-qr.png"`) appears anywhere in the production UI. |
| `REQ-SHELL-03` | Light and Dark theme toggle works uniformly across every `/tools/*` route with readable contrast and live component sync. |
| `REQ-SHELL-04` | All `<select>` dropdowns render vertically centered text in Chromium using natural padding (`py-0.5`/`py-1`) rather than fixed heights (`h-6`/`h-7`/`h-8`), and `.tools-shell` CSS element defaults are wrapped in `@layer base` so Tailwind v4 utilities are never overridden. |
| `REQ-SHELL-05` | Every flagship tool exposes a persistent **`? Guide`** button opening the unified `ToolGuideModal` (`role="dialog"`, `aria-modal="true"`, `Esc`/backdrop close) documenting features, how-to steps, keyboard shortcuts, and honest limitations. |

## 3. Diff Studio (`/tools/diff/`) (`REQ-DIFF-*`)

| ID | Requirement |
| --- | --- |
| `REQ-DIFF-01` | Supports all 8 modes from the primary toolbar: `Folders / ZIP`, `Text / Code`, `3-Way`, `HTML`, `Excel / CSV`, `Images`, `DOCX / PDF`, and `Hex`. |
| `REQ-DIFF-02` | Text/Code supports `Split`, `Vertical`, and `Inline` layouts, `All Lines`/`Fold Unchanged (±3)`/`Diffs Only`/`Same Only` filters, word-level inline highlights, `Wrap`, `Sync` scroll, `¶` invisibles (spaces & tabs), hunk navigation (`F7`/`Shift+F7`), and `Find` (`Ctrl+F`). |
| `REQ-DIFF-03` | Text/Code provides a top-right `Read-Only` / `Edit` toggle with live diff highlighting, `Tab` indentation capture, Undo (`Ctrl+Z`), and `Save` (`Ctrl+S`). |
| `REQ-DIFF-04` | Large text files (`>8,000` lines) automatically activate Fast Mode to prevent main-thread UI freezing. |
| `REQ-DIFF-05` | Exports valid unified `.patch` files and standalone shareable `Report .html` diff reports offline. |
| `REQ-DIFF-06` | `Folders / ZIP` provides a Beyond Compare-style side-by-side Split tree with SHA-256 verification, copy-direction arrows, exclude globs, `.zip` report export, and Session Tabs to return to the tree after opening files. |
| `REQ-DIFF-07` | `HTML` mode supports `Pretty DOM Tags`, `Visible Text Only`, `Raw Source`, and sandboxed `Rendered Preview (Safe)`. |
| `REQ-DIFF-08` | `Excel / CSV` mode supports side-by-side synced tables, key-column alignment, numeric tolerance, arrow-key navigation, inline cell editing, and `Data Diff` (default) / `Cell Diff` toggle. |
| `REQ-DIFF-09` | `DOCX / PDF` extracts `.docx` OOXML text/tracked changes and `.pdf` text locally via `/pdf.worker.min.mjs`. |
| `REQ-DIFF-10` | Global Smart Drag & Drop classifies 1 folder, 2 folders, `.zip`, images, spreadsheets, PDFs/DOCX, or 2–3 text files into the appropriate comparison mode automatically. |

## 4. PDF Privacy Suite (`/tools/pdf/`) (`REQ-PDF-*`)

| ID | Requirement |
| --- | --- |
| `REQ-PDF-01` | Generates and loads the 4-page sample PDF locally via `pdf-lib` and renders crisp DPR-scaled PNG thumbnails via local `/pdf.worker.min.mjs`. |
| `REQ-PDF-02` | Supports drag-and-drop thumbnail reordering, ±90° rotation, duplication, deletion, and 20-step Undo (`Ctrl+Z`). |
| `REQ-PDF-03` | Supports `All`, `Odd`, `Even`, `Invert`, and range selection (`parsePageRangeSelection`, e.g., `1-3, 5`) plus selective `Extract (N)`. |
| `REQ-PDF-04` | Supports live configurable text watermarks (text, color, opacity, angle, font size, position) stamped directly into output PDF bytes. |
| `REQ-PDF-05` | **Preview Final PDF** compiles actual output PDF bytes in RAM and renders lossless PNG previews in a modal before download (`Esc` closes). |
| `REQ-PDF-06` | `? Guide` is accessible in the top toolbar both before and after PDFs are loaded. |

## 5. BitScope (`/tools/bitscope/`) (`REQ-BIT-*`)

| ID | Requirement |
| --- | --- |
| `REQ-BIT-01` | All 4 tabs (`ARINC 429`, `CAN / CAN FD`, `UDS (ISO 14229)`, `Bitfields & CRC`) remain mounted so user state persists across tab switches. |
| `REQ-BIT-02` | Forgiving hex/binary parser strips `0x`, spaces, commas, colons, hyphens, underscores, and line breaks without clearing user input on errors. |
| `REQ-BIT-03` | **ARINC 429** provides 32→1 interactive bit ruler, octal label bit-reversal, odd parity check & fix, `BNR`/`BCD`/`DISC`/`MIXED` decoding with configurable `MSB`, `Length`, `Resolution`, `Offset`, and `Unit`, batch decoder, full-word `ArincFieldBuilder` (`Visual | JSON`), ICD `.json`/`.csv` import/export, and unknown-label `+ Define in ICD` flow. |
| `REQ-BIT-04` | **CAN / CAN FD** supports 8B & 64B payloads, Byte-by-Bit matrix, Intel (LE) and Motorola (BE) signal extraction, signed/unsigned/float math, local `.dbc` import (`BO_`, `SG_`, `VAL_`), and shared CRC strip. |
| `REQ-BIT-05` | **UDS (ISO 14229)** classifies Request, Positive Response (`+0x40`), Negative Response (`0x7F` NRC), Suppress Positive Response (`0x80`), optional ISO-TP single-frame prefix stripping, standard SID/NRC/DID tables, ASCII preview, and 3-byte DTC formatting. |
| `REQ-BIT-06` | **Bitfields & CRC** supports 64-bit `BigInt` extraction without 32-bit overflow, overlap/out-of-bounds validation, repeating byte stream decoding, `Visual Editor | JSON Schema | Docs & AI Prompt`, `localStorage` ICD Library, and verified CRC-8 (`0xF4`), CRC-16/CCITT-FALSE (`0x29B1`), and CRC-32 (`0xCBF43926`) for `"123456789"`. |
| `REQ-BIT-07` | Preset dropdowns stay controlled (showing the selected item), `Send to Bitfields →` hands off raw bytes across tabs, and `Clear Local Data` clears BitScope `localStorage` keys. |

## 6. Mermaid Studio (`/tools/mermaid/`) (`REQ-MERM-*`)

| ID | Requirement |
| --- | --- |
| `REQ-MERM-01` | Loads 4 starter templates (`Avionics`, `UDS Sequence`, `Flight Mode State Machine`, `Client-Side Privacy Architecture`) via controlled dropdown. |
| `REQ-MERM-02` | Live SVG preview automatically syncs with Light/Dark theme (`default` vs `dark`) using `securityLevel: "strict"`. |
| `REQ-MERM-03` | Supports Zoom (`40%–250%`), reset, Fullscreen Preview, `Tab` key 2-space indentation, and `localStorage` auto-save. |
| `REQ-MERM-04` | Exports SVG (`Copy SVG` / `SVG ↓`) and high-DPI PNG (`1×`/`2×`/`4×`) with optional transparent background. |
| `REQ-MERM-05` | Syntax errors display cleanly in an inline error bar below the editor without crashing the page. |

## 6b. Data & Regex Workbench (`/tools/data/`) (`REQ-DATA-*`)

| ID | Requirement |
| --- | --- |
| `REQ-DATA-01` | All 4 tabs (`Structured Data`, `Regex Lab`, `Encode / JWT`, `Pipeline`) remain mounted so user state persists across tab switches, with a persistent `? Guide` modal and `Clear Local Data` button. |
| `REQ-DATA-02` | **Structured Data** auto-detects and validates `JSON`, `XML`, and `CSV` locally (pinpointing syntax errors without clearing input), supports Format/Minify/Sort Keys, `Code`, `Tree`, and `Table` views, lightweight JSON path / XML XPath / CSV filter queries, conversions (`JSON ↔ CSV/XLSX`, `JSON ↔ XML`, Escape/Unescape), and local file drop. |
| `REQ-DATA-03` | **Regex Lab** runs JS `RegExp` matching inside a timeout-guarded Web Worker (1.5s ReDoS protection) with flags (`g/i/m/s/u/d`), color-coded match highlights (capped for DOM perf), capture/named group table, live Replace & Extract-Matches-Only modes, plain-English pattern breakdown, engineering presets, and JS/Python/PowerShell/ripgrep snippet export. |
| `REQ-DATA-04` | **Encode / JWT** provides offline UTF-8-safe Base64/Base64URL, URL, Hex/ASCII/Binary (reusing BitScope byte sanitizer), HTML entity & JSON/Unicode escape converters, **JWT Inspector** with human-readable `iat`/`nbf`/`exp` expiry status and Web Crypto `HS256`/`HS384`/`HS512` verification, Epoch/ISO-8601 timestamp converter, and Web Crypto SHA-1/256/384/512 hashing (text or local file). |
| `REQ-DATA-05` | **Pipeline** chains sequential client-side transforms (e.g., `Trim` → `URL Decode` → `Base64 Decode` → `JSON Pretty`) with step-by-step intermediate preview and error reporting. |
| `REQ-DATA-06` | Zero network/upload guarantee: all parsing, regex execution, crypto verification, hashing, and conversions execute strictly in browser RAM with zero `fetch`/XHR calls or external CDN dependencies. Supports safe local handoff (`Send Hex to BitScope`). |

## 7. Security, Privacy & Static Assets (`REQ-SEC-*`)

| ID | Requirement |
| --- | --- |
| `REQ-SEC-01` | Zero user uploads: production `.htaccess` enforces `connect-src 'self'` (or stricter) and serves `.mjs` files with MIME type `text/javascript` so `/pdf.worker.min.mjs` loads cleanly without fake-worker errors. |
| `REQ-SEC-02` | Static export `out/` contains HTML files for all 7 routes, `pdf.worker.min.mjs`, `robots.txt`, and `sitemap.xml`. |
| `REQ-SEC-03` | Production JavaScript/CSS bundles under `out/_next/static/` contain no unintended external analytics, telemetry, or upload API URLs. |
| `REQ-SEC-04` | All tools function cleanly in browsers with zero external font/CDN fetches required. |
