# Human QA Checklist

Use this checklist for real-device, OS-level, and offline checks that cannot be fully automated in headless or sandboxed browsers.

## A. Offline & Zero-Network Verification (`REQ-SEC-01`, `REQ-SEC-04`)
- [ ] Open `https://yensea.com/tools/diff/` with DevTools → **Network** open, then disable Wi-Fi / Ethernet.
- [ ] Confirm dropping local files produces **0 outbound network requests**.
- [ ] Repeat on `/tools/pdf/`, `/tools/bitscope/`, and `/tools/mermaid/`.
- [ ] Verify the **Awake** (Wake Lock) button toggles smoothly and keeps the screen awake while enabled.

## B. Tools Launcher & Styling (`REQ-SHELL-01..05`)
- [ ] Confirm all 4 tool cards show distinct icons and clean footer text (no dev placeholders).
- [ ] Star a favorite tool, refresh the page, and confirm it remains starred.
- [ ] Switch Light ↔ Dark across every tool; confirm `<select>` dropdown text is vertically centered with no double arrow.
- [ ] Click `? Guide` on **Diff Studio**, **PDF Suite**, **BitScope**, and **Mermaid Studio**; confirm each closes with `Esc`, `×`, backdrop click, and **Got it**.

## C. Diff Studio — Real OS Files (`REQ-DIFF-01..10`)
- [ ] Drag & drop **two real folders** from Windows Explorer onto `/tools/diff/` and verify Split tree opens automatically.
- [ ] Click a modified file to open it in a **Session Tab**, then click back to the **Folders / ZIP** tab without losing the tree.
- [ ] Open a `.zip` pair and export the standalone `.zip` report; extract and open it offline in Chrome/Edge.
- [ ] Open a real `.xlsx` workbook containing formulas (including a formula change with the same evaluated result) and verify both `Data Diff` and `Cell Diff` modes.
- [ ] Drag & drop two real `.pdf` files and confirm text extraction completes with zero worker errors.
- [ ] In **Text / Code**, toggle `Edit`, press `Tab` (verify indentation instead of focus jump), and press `Ctrl+S` to save/download.
- [ ] Open a real HTML report (`>1 MB`) and confirm smooth switching across Pretty DOM, Visible Text, Raw Source, and Rendered Preview.

## D. PDF Privacy Suite (`REQ-PDF-01..06`)
- [ ] Load a real multi-page confidential PDF; confirm thumbnails are sharp (not pixelated).
- [ ] Drag a thumbnail to a new position, rotate one page 90°, press `Ctrl+Z`, and confirm Undo restores it.
- [ ] Enter a page range (e.g. `1-2, 4`), click **Extract**, and open the downloaded PDF in Edge/Adobe Reader.
- [ ] Enable **Watermark**, click **Preview Final PDF**, inspect output pages, then download and verify in an external viewer.

## E. BitScope (`REQ-BIT-01..07`)
- [ ] On **ARINC 429**, edit a custom label's `MSB / Start Bit`, `Length`, `Resolution`, `Offset`, and `Unit`; confirm single-word & batch decoding update immediately.
- [ ] Export the A429 ICD as `.json` and `.csv`, clear local data, and re-import both files cleanly.
- [ ] On **CAN / CAN FD**, load a real `.dbc` file, pick a message ID, and verify `VAL_` enums decode accurately.
- [ ] On **UDS**, paste a multi-byte diagnostic frame (with ISO-TP prefix enabled/disabled) and verify DTC & ASCII readouts.
- [ ] On **Bitfields & CRC**, click **Send to Bitfields →** from ARINC/CAN/UDS, switch to **Repeating Stream**, and verify multi-frame decoding.

## F. Mermaid Studio (`REQ-MERM-01..05`)
- [ ] Switch templates, edit text, wait 1 second, reload the browser tab, and verify your draft persists from `localStorage`.
- [ ] Toggle **Transparent PNG**, export at `PNG 4×`, and inspect pixel resolution and crispness in PowerPoint / image viewer.
- [ ] Click **Copy SVG** and paste into a text editor / Figma / Inkscape to verify valid standalone `<svg>`.
