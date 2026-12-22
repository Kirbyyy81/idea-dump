# Finance Domain Guide

## Scope

- Apply this guide to all code under `lib/finance/`.
- Follow the repository and `lib/AGENTS.md` guides first.

## Structure

- `lib/finance/` is the Finance feature root. Keep concise Finance capabilities at this level, including catalog, rules, review, and dashboard.
- `core/` owns Finance-wide authorization, request security, browser requests, constants, values, schemas, repository access, and cross-capability services. Do not create duplicate common layers beside a capability module.
- Use a nested directory only for a substantial Finance subsystem with several collaborating modules:
  - `transactions/` owns transaction-specific validation, persistence, ordering, idempotency, and duplicate analysis.
  - `budgets/` owns recurring and one-time budget validation, exact calculations, lifecycle services and server-only budget RPC access.
  - `ocr/` owns OCR parsing, normalization, source detection, and the OCR client.
  - `share/` owns PWA share-batch validation, upload preparation, browser handoff, and server handoff.
- Do not add a directory for a small capability merely to reproduce `schemas.ts`, `repository.ts`, and `service.ts` everywhere.
- Keep browser-only Finance code in `core/client.ts`, `catalogClient.ts`, or `share/client.ts`, each marked with `'use client'` where browser APIs are used.

## Runtime and Security

- Keep OCR parsing and normalization independent of React, browser APIs, Next.js runtime APIs, and application credentials because `services/finance-ocr/` imports them.
- Keep service-role queries in `core/repository.ts` or reviewed server-side helpers, with explicit verified-user filters.
- Preserve Finance mutation request security, idempotency, share-storage verification, and reviewed RPC workflows when moving code.

## Validation

- Run `npm run test:finance-budgets` and `npm run test:finance-budgets:browser` after budgeting changes. For SQL/lifecycle changes, also run `npm run test:finance-budgets:db` on an isolated migrated loopback database using the documented test variables in `document/FINANCE_MODULE.md`.
- Keep budgeting money as decimal strings and status comparisons exact. Budget reads and mutations reconcile expired cycles through reviewed RPCs. Never rewrite frozen cycles or bypass the Finance ledger lock.
- Pass the selected dashboard month to `finance_budget_dashboard`. Historical cards use every frozen cycle whose inclusive final day is in that month, including archived budgets; never substitute current settings or live totals. Reconcile at actual read time. Keep current-month priority ordering and test cross-month cycles, separate weekly/custom cards, empty months and frozen totals through the budget database runner and dashboard browser suite.
- Store current budget settings on `finance_budgets` with typed source/category/tag selections in `finance_budget_filters`. Keep cycle history to totals and settings snapshots, without a breakdown table. Freeze configuration snapshots on cycles; do not reintroduce configuration-version tables. For storage migrations, also run `supabase/tests/finance_budget_settings_migration.test.sql` against a disposable calendar-start baseline and `supabase/tests/finance_budget_filters_migration.test.sql` against a disposable current-settings baseline before the normal lifecycle suite.
- New weekly/monthly budgets default to Monday/the 1st in the captured time zone and can include the current period before today. Keep customization optional and preserve existing schedules and restore boundaries.

- Preserve per-account FIFO order for verified screenshot batches, including retries and uploads from other devices. Only the first unfinished batch may have PGMQ messages. Count all terminal outcomes and keep file cleanup independent. Run `npm run test:finance-share` (includes the isolated queue database test), the Finance OCR suite and `npx playwright test tests/browser/finance-share.spec.ts tests/browser/finance-screenshot.spec.ts` after queue changes.
- Run `npm run test:finance-security`, `npm run test:finance-idempotency`, `npm run test:finance-ordering`, and `npm run test:finance-share` after Finance structural changes.
- When code shared with the OCR service changes, also run the Finance OCR validation from `services/finance-ocr/`.

- Parser-template normalization and extraction must agree with the versioned SQL evaluator. When changing these contracts, run the optional OCR parity suite and supabase/tests/finance_parser_learning_v2.test.sql against an isolated migrated database, following document/FINANCE_PARSER_LEARNING_ROLLOUT.md.
- Keep Node-only replay hashing separate from normalization modules imported by browser validation.
- Keep screenshot correction suggestions scoped to owner, source and receipt format. Apply them before duplicate assessment on upload and Retry, preserve parser baselines, and keep the database's manual review requirement. Run `npm run test:finance-categories:db`, the OCR processor tests, `tests/finance-receipt-retry.test.ts` and `tests/browser/finance-screenshot.spec.ts` when changing this behavior.
- Receipt-pattern changes must also pass `supabase/tests/finance_reviewed_receipt_patterns.test.sql` and `supabase/tests/finance_approved_receipt_rules.test.sql`. Deploy compatible application and OCR runtimes before enabling migrations that generate new template configuration types.
- Algorithm 3 non-amount changes must pass `supabase/tests/finance_parser_learning_v3.test.sql` and the paired `extendedTemplates` OCR tests. Reference transforms consume only recorded `parser_template_baseline`, never reconstructed or corrected values. Keep algorithm 2 semantics and source loading unchanged, and enforce field-template runtime limits across versions 2 and 3 together.
- Algorithm 4 is limited to filename-date context handling. Keep algorithm 2 date outcomes unchanged. Run `supabase/tests/finance_filename_date_context.test.sql` and OCR `filenameDateContext` parity tests when changing it. Field-template limits apply across versions 2, 3 and 4 together; source templates remain algorithm 2. Missing capture context must not count as support, contradiction or a fresh successful shadow review.

- Ryt receipt-format changes must pass `supabase/tests/finance_receipt_format.test.sql` and `supabase/tests/finance_receipt_finalization.test.sql`, plus OCR format/evaluator parity and worker sequence tests. Keep the specialised OCR flag default-off and preserve historical intake eligibility, raw OCR, and format-scoped learning evidence.
- When algorithms 2 and 3 coexist with receipt formats, also run `supabase/tests/finance_receipt_format_v3.test.sql`. Keep scope identity and eligibility consistent across both algorithms.
- Legacy category/direction and reference learning is retired. Screenshot extraction loads manual rules and parser algorithms 2/3/4. Shared category memory runs after extraction through the candidate classification trigger. Preserve historical payload fields and baselines. The empty legacy suggestion/reference tables and their obsolete RPC chain were removed by a later forward migration. Changes to retirement must pass `supabase/tests/finance_legacy_retirement_upgrade.test.sql` against its original predecessor and `supabase/tests/finance_legacy_cleanup_upgrade.test.sql` against the retired predecessor, then current SQL suites against the cleaned schema.

- For duplicate evidence linking, run `tests/finance-duplicate-link.test.ts`, `tests/browser/finance-duplicate-link.spec.ts`, and `supabase/tests/finance_duplicate_link.test.sql` through the isolated companion database runner. Preserve explicit conflict choices, the per-user ledger lock, stale-version checks, notification deletion, and OCR learning boundaries.
- For screenshot rules using distinct references, keep the web and OCR duplicate checks aligned with the locked confirmation check. Apply the exception only when the matched screenshot rule, source, merchant and both references support it. Preserve exact reference and screenshot evidence, and run the category database and screenshot OCR regressions.

- Notification extraction uses stored bounded definitions in `notifications/`, separate from screenshot templates. After extraction/learning changes run the notification unit suites, `tests/browser/finance-notification-patterns.spec.ts`, and the isolated companion database runner in `document/ANDROID_COMPANION.md`. The runner includes `finance_notification_learning.test.sql` plus two-connection lock/replay tests. Verify `supabase/tests/finance_notification_review_cleanup_upgrade.test.sql` against the predecessor with the review table before applying its cleanup migration. Save notification patterns directly with confirmation, without a separate learning-review audit table. Keep confirmation and pattern writes atomic, preserve disabled overrides and source/package ownership, invalidate changed supporting evidence, and never copy notification text into OCR learning. Categories remain outside notification extraction learning. Notes use a bounded terminal selector only when confirmed text matches the notification suffix; category corrections use the separate shared category memory. Manual pattern edits must win over later or concurrently prepared learning.

- Notification auto-add requires valid amount/direction/merchant-or-payee/date, active ownership, current pattern/category evidence and a locked duplicate recheck. Category/reference are optional. Expense payee notifications default to the owner's active Food category after manual rules and any explicit payee mapping. Never teach a payee category from confirmations or ledger edits. Income and merchant notifications do not receive this fallback. Preserve atomic raw-text deletion. Upload replays never reparse pending items.
- Evaluate saved notification ignore rules before extraction or category matching, using the existing owner/source/package and starter-override scope. Keep their literal line-prefix semantics and definition validation aligned in application and database code. Do not hardcode editable approval phrases in the parser. Cancellation alone must not teach exclusion of a merchant or notification format.
- Categorized screenshots can auto-confirm on direct upload, Android share and explicit Retry when required transaction fields are valid, owned references are active, category evidence is current and the locked duplicate recheck passes. Parser confidence and a strong manual rule are no longer automatic-confirmation gates. Keep category matching shared across intake types, limit learning to merchants and separate expense/income, preserve disabled memories, suspend conflicting choices, and exclude automatic assignments from teaching evidence. Save deliberate merchant category corrections atomically with manual confirmation or ledger edits. Run `npm run test:finance-categories:db` (also included in `npm test`), `tests/browser/finance-category-memories.spec.ts`, notification Retry/browser regressions and concurrent confirmation checks after these changes. The database suite restores the real migration chain on disposable PGlite and uses metadata scaffolding for hosted Cron/queue infrastructure.
- Follow `supabase/README.md` for hosted migration version alignment, including its authenticated-connector fallback when CLI sign-in is unavailable. Never rename versions already recorded in the remote ledger; verify the deployed schema and rerun the isolated chain after aligning an originally unapplied local filename.

## Transaction tags

- `tags.ts` owns server-side tag management. `tagValues.ts` owns pure ID parsing and tag-filter URL contracts.
- Categories describe spending types; tags describe optional context. Tag-only changes must not teach category memory or repeat intake confirmation. Preserve missing versus empty tag lists on updates.
- Filter before pagination with the tag RPC, using `EXISTS` to avoid duplicate totals. Keep archived tags on historical transactions and in filters, but reject new archived assignments.
- Run `npm run test:finance-tags:db`, tag unit/browser suites and dashboard regressions after tag changes. Keep tag filtering on the Transactions page. The main dashboard ignores tag query parameters and does not propagate them in navigation or drill-down links. Budgets use their own saved tag filters and frozen totals.

## Foreign currency

- Keep foreign currency and amount paired, with decimal text on browser/API boundaries and exact numeric storage. Use the MYR charge for accounting and duplicate checks.
- Only new import confirmations may assign the newest unarchived owner travel tag. Keep the foreign pair, tag link, raw-text cleanup, and any learning in the locked confirmation transaction. Omitted edits, replay, and duplicate linking must preserve saved foreign details.
- Run `supabase/tests/finance_foreign_currency.test.sql` via the isolated Finance category and companion database runners, and `tests/browser/finance-foreign-currency.spec.ts` for Add, Edit, Review and ledger changes.

## Tag and one-time budgets

- Budget tag filters match any selected tag across categories. Combine populated source/category/tag dimensions using the saved outer AND/OR and optional `filter_group` pair. Grouping holds exactly two distinct dimensions with its own AND/OR, and empty cards are absent operands. Omitted grouping preserves it on edit/restore and null clears it. Keep TypeScript matching, rule descriptions and SQL evaluation aligned; use EXISTS so multiple tag matches never duplicate amounts. Omitted `tag_ids` preserve selections and `[]` clears them.
- Keep per-budget `excluded_tag_ids` outside filter grouping. Store them as `tag_exclude` selections with `excluded_tags` metadata. Any excluded allocation tag vetoes positive matching; omitted settings preserve selections and `[]` clears them. Reconcile exclusion-only budgets before tag or ledger writes, and never rewrite frozen snapshots. Include `finance_budget_tag_exclusions.test.sql` in both budget database runners.
- One-time budgets have null start/end dates and no renewal. Count all matching confirmed transactions, append all active one-time cards in every dashboard month, and remove them when archived. Archive freezes the cumulative snapshot; restore resumes matching without a new date window. Hide pace markers for undated cycles.
- Reconcile due tagged cycles under the Finance ledger lock before transaction or tag membership writes. Preserve frozen history and category-learning boundaries. Run `npm run test:finance-budget-tags:db` (included in `npm test`) plus the usual budget browser and independent-session database suites.

## Source balances

- Read saved totals through `finance_source_balances` on the dashboard. Keep tracked source updates in the same database transaction as the original payment change under the per-user ledger lock. Only enabling tracking or changing the start date should sum historical payments.
- Include each eligible transfer leg and count split payments once. Match the card link to the source and its full tracking window through today in Kuala Lumpur. Validate with the transfer and split database runners and `tests/browser/finance-source-balances.spec.ts`.

## Internal transfers

- Keep `expense` and `income` as the stored directions. A valid transfer links exactly two confirmed, equal MYR entries from different owner sources; `transfer_id` controls exclusion from all income, expense, chart, ledger-group and budget totals.
- Link and unlink through the transfer RPCs under the Finance ledger lock. Reconcile due budgets first, preserve frozen cycles, reject stale previews, and require unlinking before financial edits or deletion. Notes and tags remain editable.
- Assign the owner's Internal Transfer category on both sides of a new link and immediately on a screenshot matching one side of an active transfer rule. Create or restore it as needed. Preserve category edits on replay and unlink. Only the link changes accounting.
- Only explicit saved source/party rules permit automatic pairing. Require current evidence and a unique match in both directions. Two notifications must be posted within ten minutes. A pair involving a screenshot requires the same transaction date. Preserve duplicate checks, keep ambiguous pairs in Review and exclude manual and pre-rule entries. Do not teach category memory from transfers, retain raw notification text or automatically relink dismissed pairs.
- Run `npm run test:finance-transfers:db`, the transfer API/accounting tests, `tests/browser/finance-transfers.spec.ts`, and the existing notification/duplicate/budget suites after transfer changes. The database runner restores the real migration chain on disposable PGlite. Run independent-session concurrency tests against disposable loopback PostgreSQL as well when changing locking.
- Set `BROWSER_TEST_PORT` to an unused loopback port when another browser test server is running; the default remains 4179.

## Split transactions

- Keep the bank payment in `finance_transactions` for evidence, replay, duplicate detection, and existing references. The ledger projection replaces a split payment with two to ten allocations. Use that projection for category and tag filters, dashboard accounting, and budget matches.
- Only the split RPC can change allocations. Take the Finance ledger lock, check the original version, freeze due budget cycles, and save all amounts and tags together. Database constraints must preserve the original total. Never teach categories or change original tags as part of a split.
- Keep split rows at normal ledger density. Show the original payment and a separate editable allocation section in the normal transaction editor. Load both from `finance_get_split_transaction_edit` in one snapshot; save through `finance_update_split_transaction` with its allocation version. Never remove the split guard or submit separate original/allocation requests. The wrapper freezes due budgets before the transient unsplit state, uses the reviewed writers, and commits only balanced parts.
- Run `npm run test:finance-splits:db` and `tests/browser/finance-splits.spec.ts` along with the relevant budget, transaction and transfer regressions.
