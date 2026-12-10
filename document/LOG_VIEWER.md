# Log Viewer

The `/log-viewer` tool parses pasted or uploaded logs in the browser. Log contents and dictionaries are not uploaded or stored on a server.

The timeline displays the last recorded block first, following the original file's line order in reverse. Reader entries, grouped auth entries, session context, multiple responses, and standalone blocks also display newest first. The latest transaction is selected after import. Grouping and request/response correlation still run in the original order; raw input, raw blocks, JSON field order, table contents, and line references remain unchanged. Timestamps do not reorder records with equal, missing, or inconsistent times.

The floating **Back to log input** button in the bottom-right corner immediately returns to the top, opens **Import Logs**, and focuses the paste field. Existing input, filters, and parsed results are preserved.

## Payload display

String values containing a valid JSON object or array offer **Show JSON**, including configuration strings in Yes Shop `GetMaterConfig` responses. Activate it to read and fold the decoded content; **Show string** restores the original escaped value. Further JSON strings inside decoded content can be opened separately. Ordinary strings, JSON primitives, and malformed JSON remain text. Decoding changes only the display: copying the complete payload and showing the raw line preserve the original string values. Expand all does not automatically decode strings.

Open a request, response, or content-data panel to read indented, syntax-coloured JSON. Objects and arrays start expanded and can be folded individually using their arrow buttons, or together using **Expand all** and **Collapse all**. Folded values retain their braces or brackets and show an ellipsis. All controls support the keyboard. Long lines scroll within the panel.

The header's copy icon copies the complete payload with two-space indentation, including values hidden by folding, even when the panel is closed. It has an accessible Copy JSON label and shows a checkmark after copying. Clipboard success or failure is announced without changing the panel, raw visibility, or folding. Copy is available only for valid JSON, including primitive values.

The header's raw-line button reveals the original record below the formatted payload, and hides it when pressed again. It also opens a closed panel. Raw, copy, and folding controls are independent between records. Closing a payload unmounts its formatted content; reopening it starts expanded again.

Text and empty bodies remain readable. Malformed JSON displays the extracted text with a warning, without repairing or replacing values. The original record, including multiline content and its line references, remains available through the raw control.

## Source detection

The Source filter and row badges distinguish Yes Shop, USSP, and Unknown records. Search, endpoint, line-type, source, and status filters apply to both the timeline and standalone content. Consecutive unparsed records are displayed as a block with their original line range; gaps and source boundaries remain separate. Searching opens matching standalone blocks, and a match only in standalone content does not show a misleading empty-result message. Errors, Orphans, Unmatched content, and Unparsed summary cards toggle quick filters. They retain the current search and source selection and reset incompatible endpoint/line-type filters.

- Yes Shop: URL paths beginning with `/yesshop/`, `/yesshop-admin/`, `/yesshop-report/`, `/yesshop-wallet/`, or `/cots/api/yes-shop/`.
- USSP: URL paths beginning with `/ussp/`.
- Shared authentication, eKYC, and content records inherit the single detected source. Filenames and hostnames do not determine the source.
- In mixed input, records without a source-specific URL inherit a source only when surrounding URL anchors agree. Source transitions form separate correlation segments. Unknown records retain generic parsing.

Source adapters live under `lib/log-viewer/sources/`. Shared record types are declared in `lib/types.ts`; the previous `lib/log-viewer/types.ts` import path remains a compatibility export.

## Pairing and dictionaries

Duplicate logging is preserved: requests and content records are not deduplicated, specially labelled, or cross-linked. Existing correlation and concurrency rules still apply to each original event.

Requests and responses match by shared IDs first. A response ID can also identify its content record and a single compatible pending request, preventing a missing response from shifting later USSP polling pairs. Otherwise, requests queue by source segment, host, and endpoint. Concurrent endpoint-only matches have low confidence.

Yes Shop also records bare endpoint names. These retain their original names and do not receive invented URLs. A bare name can share the identity of a full URL only when there is exactly one observed host/path for that name in the segment. Endpointless eKYC image results can match one outstanding compatible image-upload request, with low confidence.

After request/response pairing, content records attach using evidence from both sides:

1. A unique shared request, response, or client request ID.
2. A source-specific dictionary or payload signature within ten parsed events.
3. For unnamed USSP content only, a unique nearby compatible transaction, with low confidence. Session-only polling requests are excluded.

Later content for the same endpoint begins a new dictionary matching window. Ambiguous IDs, competing candidates, and known dictionary mismatches are not resolved by proximity. Unmatched records remain accessible in the standalone section. Content matching has its own confidence, separate from request/response pairing.

The named Yes Shop aliases and USSP payload signatures live in `lib/log-viewer/dictionary.ts`. Extend these with sample-backed rules and regression fixtures. Normalise names for lookup while preserving original spelling for display. Do not add broad substring or nearest-line rules that override known mappings.

Additional source-verified aliases match `verifyCtosReport` to `VerifyCTOSCredit`, `getPrepaidDeviceListPartNumber` to `getDevicePartNos`, and the payload-bearing `Postpaid Registration >>>>>>>>>>` marker to `ProcessPostpaidAccountConversion`. The last marker becomes content data only in a Yes Shop source segment. Named aliases retain the same uniqueness, distance and correlation rules as other content records.

The enterprise CTOS flow also uses `verifyCtosReport` as the actual endpoint, so the alias accepts both source-verified destinations. Competing eligible CTOS requests remain ambiguous and do not receive a guessed content association.

Additional Yes Shop aliases cover daily/monthly sales totals, wallet payment types and top-ups, CVP history and transfer details, and dealer store lists. A `responseStatus` object with `status: SUCCESSFUL` and `errorCode: "00"` treats its `errorMessage` as informational. HTTP errors, error markers, explicit failure codes, and other failure evidence still take precedence.

Content can attach to a response even when its request was not logged. The transaction shows `Request not logged`, retains its orphan status, and remains searchable by content and response text. It never fabricates a request.

USSP transport errors can contain `Response{protocol=..., code=...}` before a multiline JSON payload. The adapter extracts the HTTP status and parses the actual payload following the envelope. Invalid content containing unescaped nested JSON strings remains text.

## Session diagnostics and import safeguards

Refresh-token messages accept markers without a preceding space, including `New Refresh Token Generated>>>`. Their event title is **Refresh Token Generated** and the token remains in the closed payload panel, never in a row title or endpoint option. Original records remain accessible. `Error Code - 401` before a response payload and the exact Retrofit `retrofit2.HttpException: HTTP 400` exception format supply HTTP status badges. Text outside an extracted JSON object or array remains visible above its formatted payload. Malformed payloads retain all text and show a JSON parse warning. Durations are read only from the logger header, never arbitrary payload strings; correlation supports camelCase and snake_case request/response/client IDs. Timestamps accept a space or `T` and a decimal point or comma before milliseconds.

Collapsed rows show timestamps, hosts, source badges, known HTTP codes, parse warnings and response counts. Multiple responses already associated by the pairing rules get a prominent count; no response is deduplicated or newly associated by proximity.

**Group auth events** is off initially. When enabled, consecutive auth/token/app-version timeline entries in the same source segment, at most 30 seconds apart by starting timestamp, share an expandable row. Original event counts, payloads, errors, raw lines and matching are preserved. Business, unmatched, unparsed and source-transition records break groups. Grouping happens before filtering so hiding a business row cannot join separate bursts.

401 rows offer **Session context** when nearby matching-endpoint retries, Login records or auth/token records exist. This shows only recorded events in the same source segment, within 60 seconds and twelve timeline entries on either side. It does not infer a successful recovery or causal connection. Selecting a context entry clears filters, unfolds auth grouping and opens the actual record.

Line links open the full import input, focus it, select the exact original line range and scroll within the input. This works beyond the 50,000-character raw-preview limit. Pasted logs parse automatically after a 250 ms pause, including pastes above 250,000 characters. Supported uploads parse automatically after reading, without a separate Parse log step. Uploaded files above 10 MiB are rejected before reading, preserving existing input/results. Failed reads show a retryable error; a stale asynchronous file read cannot replace a newer selection or paste.

`yes-shop-session.txt` is a synthetic regression fixture based on logger and endpoint formats verified read-only in the Yes Shop app (`MposLogger`, `HomeAuthTokenAuthenticator`, `RegistrationRepository` and `PostpaidViewModel`). It contains no real tokens or customer data. The original Yes Shop and USSP fixtures continue to cover each source's correlation and payload rules.

## Reader diagnostics

Consecutive `SECURE_METRIC_READER` and `SECURE_METRIC_READER_DATA` records automatically appear in one collapsed block, independently of **Group auth events**. Expanding it immediately shows each entry's info and formatted payload, with their original timestamps, JSON controls and raw-line links. Individual payload panels can still be folded, and raw records remain hidden until requested. Closing the outer block unmounts its contents; reopening it shows all entry info again. The summary shows the visible event count, source, timestamp range, line range, error count and any JSON parse warning. Records are preserved individually for search, filtering and error counts.

Reader blocks have no time-gap cutoff. A non-reader record or source-segment change ends a block, even when that record is hidden by a filter. Filtering operates on the original entries inside each block; it cannot join separate reader runs. `ussp-reader.txt` is a synthetic fixture based on the USSP logger format, with no actual reader or customer data.

## Table dumps

Consecutive `=== Table: <name> ... Row: ...` and `Table <name> is empty` records appear as one **Table dump** timeline row. A non-table event, source-segment change, repeated table name, backwards timestamp, or gap exceeding one second starts a new batch. Records without comparable timestamps remain separate. Grouping runs after API correlation and keeps the original event count and matching distances intact; each batch counts as one displayed transaction row.

Expand a batch to see each table as **Field / Value** rows, including empty tables and multiple database rows. Field order and string values are preserved, including blanks, leading zeros, and literal `null`. Quoted or nested values keep their internal delimiters. Malformed records remain readable as original text rather than being repaired. **Raw table dump** independently reveals the complete original records, timestamps, and line references.

Table names, fields, and values are searchable, and batches remain available through the **Info** filter. The sanitized `yes-shop-tables.txt` fixture preserves the four eight-table batches observed in the updated sample, including its reordered second batch, with synthetic field values.

## Validation

Use Node 22.22.0. Sanitised fixtures in `lib/log-viewer/fixtures/` preserve representative ordering and correlation relationships without including the original private samples.

```powershell
npm run test:log-viewer
npx playwright test tests/browser/log-viewer.spec.ts tests/browser/log-viewer-diagnostics.spec.ts
```

The first command runs parser, dictionary, correlation, table-batch, and component tests. The browser suite checks desktop and mobile uploads, deep JSON rendering, keyboard-operated folding, copying complete JSON from folded or closed panels, independent raw controls, table-batch rendering/search/filtering, missing requests, and automatic parsing of large clipboard pastes and uploads. Browser harnesses live under `tests/browser/` and do not ship in application routes.

Also run the audits, lint, TypeScript, full tests, and production build required by the repository guide.

## Barcode Generator

The **Log Viewer** parent navigation item opens `/log-viewer`. Its submenu links to **Barcode Generator** at `/log-viewer/barcode-generator` and **JSON to TXT** at `/log-viewer/json-to-txt`. Both use the existing `log_viewer` permissions.

- Enter or paste one identifier containing ASCII letters (`A-Z`, `a-z`) and numbers (`0-9`). Code 128 generates automatically after a 400 ms pause.
- Scan the black-on-white barcode directly from the screen. Input changes immediately remove the previous preview.
- Letter case, leading zeros, and long identifiers remain exact strings. Surrounding whitespace is trimmed; internal whitespace, multiline identifiers, punctuation, and non-ASCII characters are rejected.
- The 256-character input cap bounds rendering work; it is not a claim that every length fits or scans on every device.
- Recent barcodes keeps the last seven distinct successful values. Selecting one immediately restores its barcode and moves it to the top. Each row has a separate delete button that removes that exact case-sensitive value from history and session storage without confirmation. Deleting the displayed barcode or a value awaiting generation also cancels generation and clears the input and preview. Other values keep their order. Focus moves to the next delete button, then the previous one, or the input when empty; removal is announced to screen readers.
- History stays in user-scoped `sessionStorage`, survives same-tab navigation and refresh, and normally ends when the tab closes. Browser session restoration or tab duplication can restore or copy it.
- The persistent barcode session provider clears feature history on sign-out or account changes, including sign-out from Settings. When storage is unavailable, bounded in-memory history remains usable during client-side navigation.
- Barcodes render locally using pinned JsBarcode. Identifiers never go into URLs, API calls, application logs, or database records.
- Wide barcodes scroll without compression; the page prompts for a wider display before scanning. No print, download, manual Generate, or clear-all controls are provided.

Feature components live under `app/log-viewer/barcode-generator/_components/`. Pure validation and history helpers live under `lib/log-viewer/barcode/`. The persistent shell mounts the lightweight session provider; the renderer is owned by the barcode page.

Validation:

```powershell
npm run test:log-viewer
npx playwright test tests/browser/barcode-generator.spec.ts tests/browser/log-viewer.spec.ts tests/browser/log-viewer-diagnostics.spec.ts
```

The barcode unit suite independently decodes SVG bars with ZXing, and browser fixtures exercise desktop/mobile layout, navigation, history, auth changes, and network-free generation. Physical acceptance with Ashley's usual scanner and target display remains required. See [PRD 014](prd/PRD_014.md).

## JSON to TXT

Open **Log Viewer → JSON to TXT** to choose or drop one JSON file, paste JSON text, or paste a copied file when the browser exposes it. The converter works in browser memory. Nothing is uploaded or saved to browser storage, and the original file stays unchanged.

After validation, the converter removes only spaces, tabs and line breaks outside JSON strings. The preview, clipboard and TXT file contain the same text, preserving large numbers, escape sequences, field order and duplicate keys. There is no added newline or surrounding pair of quotes. Empty or invalid input clears the preview and disables both actions.

A file named `yes_shop_scan_type_config.json` downloads as `yes_shop_scan_type_config.txt`. Text entered or pasted into the editor downloads as `config.txt`. If clipboard access is unavailable, select and copy the preview manually or use **Download .txt**.

Run `npm run test:log-viewer` and `npx playwright test tests/browser/json-to-txt.spec.ts` to check conversion and export.
