# yensea.com Documentation Index

This folder provides traceable engineering documentation for **yensea.com** — the portfolio site and its **100% client-side, zero-upload Engineering Tools Suite** (`/tools/`).

## Architecture Overview

- **Framework:** Next.js `16.5.1` (App Router, static export to `out/`), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`.
- **Deployment:** Static build deployed via FTPS (`.github/workflows/deploy.yml`) to Hostinger with custom MIME/security headers in `public/.htaccess`.
- **Privacy Guarantee:** Every tool under `/tools/` executes strictly in browser RAM (`FileReader`, `Web Worker`, `pdfjs-dist`, `pdf-lib`, `xlsx`, `jszip`, `mermaid`, pure JS/TS engines). Zero user files or decoded payloads are uploaded to any server.
- **Design System Isolation:** The Tools Suite uses standalone `--t-*` CSS custom properties (`src/app/tools/tools.css`) scoped under `.tools-shell` so each tool has a crisp, native engineering interface independent of the portfolio theme. Element defaults are wrapped in `@layer base` so Tailwind CSS v4 utility classes always take precedence.

## Route Map

| Route | Purpose |
| --- | --- |
| `/` | Personal portfolio landing page |
| `/tools/` | Tools Suite launcher (grid/list views, search, favorites, distinct icons) |
| `/tools/diff/` | **Diff Studio** — 8-mode offline file, folder, ZIP, spreadsheet, HTML, image, document & hex diff |
| `/tools/pdf/` | **PDF Privacy Suite** — Local PDF merge, reorder, rotate, extract, watermark & PNG preview |
| `/tools/bitscope/` | **BitScope** — ARINC 429, CAN / CAN FD, UDS (ISO 14229), Custom Bitfields & CRC |
| `/tools/mermaid/` | **Draw Studio** — draw.io-style visual editor synced with Mermaid, PlantUML (`.puml`), colors, text alignment & `.drawio`/SVG/PNG export |
| `/tools/aerospace/` | Legacy route notice linking cleanly to `/tools/bitscope/` and `/tools/mermaid/` |

## Documentation Index

| Document | Contents |
| --- | --- |
| [REQUIREMENTS.md](./REQUIREMENTS.md) | Functional, UX, accessibility, privacy, and security requirements (`REQ-*`) |
| [TEST_PLAN.md](./TEST_PLAN.md) | 3-tier verification strategy & Requirement-to-Test traceability matrix |
| [HUMAN_TEST_CHECKLIST.md](./HUMAN_TEST_CHECKLIST.md) | Manual QA checklist for real-OS drag-and-drop, offline network check, Wake Lock, hardware files |
| [TEST_REPORT.md](./TEST_REPORT.md) | Latest test execution results, defects found & fixed, local QA & live deployment audit *(created in Step 6)* |

## Quick Verification Commands

```powershell
npm.cmd run build   # Static Next.js export to out/
npm.cmd run lint    # ESLint validation
npm.cmd test        # Node built-in self-test suite (scripts/run-self-tests.mjs)
```
