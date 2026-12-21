# Test Plan & Traceability Matrix

Verification runs in **three complementary tiers**:

1. **Tier 1 — Automated Self-Tests (`npm.cmd test`)**: Fast, deterministic Node.js (`node --experimental-strip-types --test`) checks over pure decoding/diff/PDF/smart-drop engines plus static `out/` build and security header audits.
2. **Tier 2 — Interactive Browser QA**: Live Chromium walkthrough across all 7 routes in both Light and Dark themes on a MIME-aware `no-store` local server (`127.0.0.1:3099`), repeated post-deploy against `https://yensea.com/`.
3. **Tier 3 — Human Verification**: Physical-device checks (OS drag-and-drop, real `.dbc`/ICD files, Wi-Fi-off Network tab audit, Screen Wake Lock, clipboard paste) tracked in [HUMAN_TEST_CHECKLIST.md](./HUMAN_TEST_CHECKLIST.md).

## Requirement-to-Test Traceability Matrix

| Req ID | Tier 1 (Self-Test) | Tier 2 (Interactive QA) | Tier 3 (Human QA) |
| --- | --- | --- | --- |
| `REQ-PORT-01` | `out/index.html` exists | `/` loads, navs to `/tools/`, 0 errors | Visual polish |
| `REQ-PORT-02` | `out/sitemap.xml` includes all routes | — | — |
| `REQ-PORT-03` | `out/tools/aerospace/index.html` exists | Legacy notice links to BitScope & Mermaid | — |
| `REQ-SHELL-01` | `out/tools/index.html` exists | Distinct icons, search, grid/list, favorites | Favorite persistence across restart |
| `REQ-SHELL-02` | Static scan for `support-qr.png` | Verify launcher footer text | — |
| `REQ-SHELL-03` | — | Toggle Light & Dark on every route | Readability in bright/dim lighting |
| `REQ-SHELL-04` | — | Visually inspect `<select>` text vertical centering | Compare across Chrome/Edge/Firefox |
| `REQ-SHELL-05` | — | Open/close `? Guide` via click & `Esc` on all 4 tools | Review clarity of limitations |
| `REQ-DIFF-01` | `out/tools/diff/index.html` exists | Click through all 8 mode tabs | — |
| `REQ-DIFF-02` | Aligned diff, word diff, folding, hunk copy | Split/Vertical/Inline, Wrap, `¶`, Find, F7 | Large real code files |
| `REQ-DIFF-03` | — | Toggle Edit mode, type, Tab key, live highlight | `Ctrl+S` overwrite/download |
| `REQ-DIFF-04` | Fast Mode `>8,000` lines test | — | 20,000+ line real log |
| `REQ-DIFF-05` | `.patch` export check | Export buttons present & clickable | Open downloaded `.html` offline |
| `REQ-DIFF-06` | — | Load sample folders, open file tab, return to tree | Drag 2 real OS folders / `.zip` |
| `REQ-DIFF-07` | HTML visible text & pretty formatter | Switch all 4 HTML sub-modes | Load real 3MB HTML report |
| `REQ-DIFF-08` | — | Open Excel/CSV mode, toggle Data/Cell diff | Load real `.xlsx` with formulas |
| `REQ-DIFF-09` | — | Open DOCX/PDF mode, check `.mjs` worker | Compare real `.docx` & `.pdf` |
| `REQ-DIFF-10` | `classifyDroppedMode` matrix | — | Drag real PDF/PNG/folder onto tab |
| `REQ-PDF-01` | `createSamplePdfBytes` `%PDF-` header | Load Sample PDF, crisp thumbnails | Open real multi-page PDF |
| `REQ-PDF-02` | — | Rotate, duplicate, Undo | Drag-reorder thumbnails |
| `REQ-PDF-03` | `parsePageRangeSelection` test | Odd/Even/Range select | Extract subset & open locally |
| `REQ-PDF-04` | — | Enable watermark & check preview | Inspect downloaded PDF watermark |
| `REQ-PDF-05` | — | Open Preview Final PDF modal, close w/ `Esc` | Verify downloaded PDF in Adobe/Edge |
| `REQ-PDF-06` | — | Click `? Guide` before & after loading PDF | — |
| `REQ-BIT-01` | — | Switch all 4 tabs, confirm state persists | — |
| `REQ-BIT-02` | `parseHexBytes` forgiving parser test | Paste `0xAA:BB, CC` | — |
| `REQ-BIT-03` | `reverse8Bits`, BNR/BCD/MIXED, parity, ICD CSV, batch | Toggle ruler bit, Label Dict, `+ Define in ICD` | Import real `.json`/`.csv` ICD |
| `REQ-BIT-04` | Intel/Motorola CAN, `.dbc` `BO_`/`SG_`/`VAL_` | Flip matrix bit, inspect signal table | Import real `.dbc` file |
| `REQ-BIT-05` | UDS req/pos/neg/SPR/ISO-TP/DTC | Load UDS presets, check NRC & ASCII | Test real vehicle DTC capture |
| `REQ-BIT-06` | 64-bit `BigInt`, overlap/OOB, CRC-8/16/32 `"123456789"` | Repeating Stream, Visual/JSON/Docs | Save & reload custom schema |
| `REQ-BIT-07` | — | Verify preset dropdown shows selection, `Send to Bitfields →` | `Clear Local Data` check |
| `REQ-MERM-01` | `out/tools/mermaid/index.html` exists | Switch Mermaid templates | — |
| `REQ-MERM-02` | — | Toggle Light/Dark & check SVG theme sync | — |
| `REQ-MERM-03` | — | Zoom `+/-`, Fullscreen, `Tab` indent | Reload page to verify draft persistence |
| `REQ-MERM-04` | — | Check `PNG 1×/2×/4×`, Transparent PNG, Copy SVG | Inspect downloaded `4×` PNG |
| `REQ-MERM-05` | — | Type invalid syntax & verify inline error bar | — |
| `REQ-SEC-01` | `.htaccess` `.mjs` MIME + `connect-src` | Confirm `/pdf.worker.min.mjs` returns JS MIME, 0 errors | Disconnect Wi-Fi & reload |
| `REQ-SEC-02` | Static `out/` file presence checks | HTTP 200 on all 7 live routes | — |
| `REQ-SEC-03` | Scan `out/_next/static/` for external URLs | — | DevTools Network tab `0` uploads |
| `REQ-SEC-04` | No external font stylesheet links | Visual typography check | Offline load test |

## Exit Criteria

- `npm.cmd run build` passes with exit code `0`.
- `npm.cmd run lint` passes with exit code `0` (errors = `0`).
- `npm.cmd test` passes 100% of automated tests.
- All 7 routes pass local interactive QA and post-deploy live verification with `0` JavaScript runtime errors.
- Any remaining limitations are documented honestly in each tool's `? Guide` modal and [TEST_REPORT.md](./TEST_REPORT.md).
