# Test Report — yensea.com Full Web App Audit

- **Date:** 2026-12-21
- **Environment:** Next.js `16.5.1` (static export), React `19.3.1`, Tailwind CSS `4.3.3`, Node `v22.16.0`
- **Local QA Server:** `http://127.0.0.1:3099` (`text/javascript` MIME for `.mjs`, `Cache-Control: no-store`)
- **Production URL:** `https://yensea.com/`

---

## 1. Defects & UX Issues Identified and Fixed

| # | Area | Finding | Fix Applied |
| --- | --- | --- | --- |
| 1 | `src/app/tools/tools.css` | Unlayered `.tools-shell select` rules overrode Tailwind CSS v4 `@layer utilities` (`px-*`, `py-*`, `bg-*`), causing the Diff Studio styling regression. | Wrapped element defaults inside `@layer base { ... }` and removed unlayered padding/background/line-height overrides. |
| 2 | `<select>` alignment across tools | Fixed heights (`h-6`/`h-7`/`h-8`) biased `<select>` label text upward in Chromium. | Replaced fixed heights with natural padding (`py-0.5`/`py-1`) in `ArincFieldBuilder.tsx`, `CanFrameView.tsx`, `CustomBitfieldView.tsx`, `UdsDecoderView.tsx`, `FolderCompareView.tsx`, and `MermaidStudio.tsx`. |
| 3 | Tools Launcher (`ToolsLauncher.tsx`, `toolsCatalog.ts`) | BitScope and Mermaid Studio lacked distinct icons; footer displayed stray dev text `"Drop QR at support-qr.png"`. | Added dedicated `bitscope` (chip) and `mermaid` (connected nodes) icons and replaced placeholder text with `"100% Free & Offline / Zero uploads · No ads / Local browser RAM"`. |
| 4 | Dead code & legacy route | Unused `AboutSupportSection.tsx` remained in repo; `/tools/aerospace/` duplicated outdated ARINC/Mermaid code; `sitemap.xml` omitted `/tools/bitscope/` and `/tools/mermaid/`. | Deleted `AboutSupportSection.tsx`, replaced `/tools/aerospace/` with a clean `--t-*` redirect notice card, and updated `src/app/sitemap.ts` (priority `0.3` for legacy route). |
| 5 | Help / User Guides | Diff Studio, PDF Suite, and Mermaid Studio lacked built-in user guides; BitScope had an inline modal without structured shortcuts/limitations. | Added unified `src/components/tools/ToolGuideModal.tsx` (`role="dialog"`, `aria-modal="true"`, `Esc`/backdrop close) and wired **`? Guide`** into all 4 flagship tools (visible across all Diff Studio modes and before/after PDF loading). |
| 6 | Mermaid Studio (`MermaidStudio.tsx`) | On initial load with a saved `localStorage` draft, the template `<select>` still displayed `"Avionics (AFDX / A653)"` instead of matching the loaded editor code. | Derived `selectedTemplate` directly from `code` (`MERMAID_TEMPLATES.find((t) => t.code === code)?.id ?? ""`). |

---

## 2. Automated Self-Tests (`npm.cmd test`)

All **21 / 21** tests across **5 suites** passed (`exit 0`, duration `~1.38s`):

- **Diff Engine (`REQ-DIFF-02/04/05/07`):** 5/5 pass — aligned diff + word highlights, hunk copy, single-line copy, unified `.patch` export, unchanged folding, HTML pretty formatting, Fast Mode (`>8,000` lines).
- **ARINC 429 Engine (`REQ-BIT-03`):** 5/5 pass — `reverse8Bits`, BNR round-trip with odd parity, negative BNR & custom MSB/length/offset, BCD decode, parity repair, full-word `MIXED`, ICD CSV round-trip, batch decoder.
- **BitScope Bytes, CAN, UDS, Bitfields & CRCs (`REQ-BIT-02..06`):** 4/4 pass — forgiving hex parser, Intel (LE) & Motorola (BE) CAN extraction, `.dbc` (`BO_`/`SG_`/`VAL_`), UDS request/positive/negative/SPR/ISO-TP/DTC, 64-bit `BigInt` bitfields + overlap/OOB warnings, CRC-8 (`0xF4`), CRC-16/CCITT-FALSE (`0x29B1`), CRC-32 (`0xCBF43926`) for `"123456789"`.
- **PDF Engine & Smart Drop (`REQ-PDF-01/03`, `REQ-DIFF-10`):** 3/3 pass — `parsePageRangeSelection`, `createSamplePdfBytes` (`%PDF-` header), `classifyDroppedMode`.
- **Static Build & Security Audit (`REQ-PORT-02`, `REQ-SHELL-02`, `REQ-SEC-01..03`):** 4/4 pass — all 7 route HTMLs, `pdf.worker.min.mjs`, `robots.txt`, updated `sitemap.xml`, `.htaccess` `.mjs` MIME + `connect-src 'self'`, zero stray `support-qr.png` text, zero analytics/tracker domains in `out/_next/static/`.

### Build & Lint

- `npm.cmd run build`: **PASS** (12/12 static routes prerendered, zero TypeScript errors)
- `npm.cmd run lint`: **PASS** (0 errors, 0 warnings)

---

## 3. Local Interactive Browser QA (`http://127.0.0.1:3099`)

Tested in both **Light** and **Dark** themes with **0 JavaScript console errors**:

| Route | Status | Notes |
| --- | --- | --- |
| `/` | **PASS** | Clean portfolio render, working link to `/tools/`. |
| `/tools/` | **PASS** | 4 distinct icons, no stray QR text, search/grid/list/favorites all pass. |
| `/tools/aerospace/` | **PASS** | Clean notice card linking to `/tools/bitscope/` and `/tools/mermaid/`. |
| `/tools/diff/` | **PASS** | Default `Folders / ZIP`, `Load Sample` + Session Tabs, all 8 modes, crisp toolbar, centered `<select>`s, HTML visible text strips `<script>`/`<style>`, `? Guide` + `Esc`. |
| `/tools/pdf/` | **PASS** | Pre-load `? Guide`, `Load 4-Page Sample PDF` (`pdf.worker.min.mjs` HTTP 200 `text/javascript`), `Odd` + Watermark + `Preview Final PDF` PNG modal + `Esc`. |
| `/tools/bitscope/` | **PASS** | Unified `? Guide`, ARINC 429 ruler/Label Dictionary Edit/centered dropdowns, CAN/CAN FD, UDS + ASCII preview, Bitfields & CRC tabs. |
| `/tools/mermaid/` | **PASS** | Fixed minor initial `<select>` sync mismatch post-QA; template switch, theme sync, zoom, fullscreen, inline syntax error bar, `? Guide` + `Esc`. |

> **Benign Static-Export Note:** Next.js `<Link>` prefetching requests `*.txt?_rsc=...` payload files that return HTTP 404 on static hosting before falling back cleanly to standard navigation. Zero runtime errors or broken flows occur.

---

## 4. Production Deployment & Live Verification

- **Commit Deployed:** `9d668dc` (`origin main`)
- **GitHub Actions Run:** `50704206793` — **PASS** (`4m30s` on rerun after a transient Hostinger FTPS `max-retries exceeded` timeout)
- **Live Verification Results (`https://yensea.com/`):** `0` JS console errors, `0` MIME/worker errors across all 7 routes:

| Live Route | HTTP | Status | Verified Details |
| --- | --- | --- | --- |
| `https://yensea.com/` | `200` | **PASS** | Clean portfolio render, 0 JS errors. |
| `https://yensea.com/tools/` | `200` | **PASS** | 4 distinct SVG icons, zero stray `support-qr.png` text. |
| `https://yensea.com/tools/aerospace/` | `200` | **PASS** | Clean notice card redirecting to `/tools/bitscope/` and `/tools/mermaid/`. |
| `https://yensea.com/tools/diff/` | `200` | **PASS** | Crisp Tailwind toolbar, vertically centered `<select>`s, `? Guide` modal opens & closes with `Esc` across modes. |
| `https://yensea.com/tools/pdf/` | `200` | **PASS** | Pre-load `? Guide`, `Sample PDF` works with `/pdf.worker.min.mjs` served as `text/javascript`, `Preview Final PDF` renders crisp PNG pages. |
| `https://yensea.com/tools/bitscope/` | `200` | **PASS** | Unified `? Guide` modal; all 4 tabs (`ARINC 429`, `CAN / CAN FD`, `UDS`, `Bitfields & CRC`) crisp & centered in Light and Dark modes. |
| `https://yensea.com/tools/mermaid/` | `200` | **PASS** | Template & PNG scale `<select>`s synced & vertically centered, live Light/Dark SVG theme sync, `? Guide` modal + `Esc`. |

---

## 5. Manual Follow-Up

Complete OS-level and Wi-Fi-off verification checks in [HUMAN_TEST_CHECKLIST.md](./HUMAN_TEST_CHECKLIST.md).
