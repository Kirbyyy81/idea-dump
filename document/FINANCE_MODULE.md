# Finance Module

## Document purpose

This document describes the Finance module, including budgeting added on 2026-09-14. It is intended for engineers, reviewers, operators, and future maintainers who need to understand the module without reconstructing its behavior from individual pages, route handlers, migrations, and OCR service files.

The code and forward database migrations remain the source of truth. When behavior changes, update this document in the same change.

## Module scope

Finance is a personal transaction ledger with two entry paths:

1. Manual transaction entry.
2. Screenshot OCR, either as a direct upload or as a durable Android PWA share batch.

The module provides:

- Monthly cash-flow reporting.
- Recurring personal budgets with current progress and frozen cycle history.
- Expense breakdowns by category.
- A searchable and editable confirmed transaction ledger.
- A review queue for OCR candidates and duplicate decisions.
- Source, category, and parsing-rule configuration.
- Merchant and payee distinction.
- Deterministic duplicate detection.
- Correction recording and narrowly scoped rule learning.

The current product is not a bank integration, bookkeeping system, or multi-currency accounting platform. Finance v1 supports MYR only.

## Source balances

The web changes require `20261221161355_finance_source_balances.sql`, applied to the connected IdeaDump project. Existing sources start with tracking off. In Finance → Settings → Sources, enable **Track balance** and choose the first day to count. A source starts at RM 0. The dashboard shows the change since that day, which can differ from the bank balance. Turning tracking off or archiving clears the start date and preserves payments. Restoring leaves tracking off.

The source API accepts a nullable ISO `balance_tracking_start_date`. An omitted field preserves the existing date on update. Enabling tracking or changing the date initializes `finance_private.source_balances` from confirmed MYR payments. The existing per-user ledger lock serializes payment writes with tracking changes. A database trigger updates the stored balance as part of the write, reversing the old contribution on edits and deletions. Each source counts its own side of a transfer and the original charge for a split.

The dashboard calls `finance_source_balances` to read the latest saved amount effective today in Kuala Lumpur for each tracked source, independently of the selected month and day. The read never scans transactions for balances. A future payment creates a dated total and earlier corrections also update later totals. These are running totals for current and scheduled payments, not historical statements. **View transactions** opens the same inclusive range in the ledger, where split allocations appear individually. Future starts show RM 0 with the button disabled until the first day.

## Personal budgets

`/finance/budgets` supports weekly, monthly, custom 1-to-365-day, and one-time MYR budgets. The Finance sidebar links to it. The server-rendered dashboard passes the selected reporting month to `finance_budget_dashboard` and returns `budget_cycles` entries (`budget_id`, saved `name`, `cycle`). In the current Kuala Lumpur month it ranks active budgets by over budget, limit reached, needs attention, on track, then exact usage, and returns at most three recurring budgets. All active one-time budgets are appended in every reporting month, including past and future months, until archived. Previous months show a separate card for every frozen cycle ending in that month, including archived budgets and partial cycles. The inclusive final day determines the month for cycles spanning two months; totals always cover the whole cycle. Saved names, limits and totals come from each immutable cycle, never current settings or recalculated transactions. Historical cards are static summaries; current cards link to the budget details. Empty and future months do not fall back to current recurring budgets. No dashboard HTTP endpoint is reintroduced.

Deploy `20261002103305_finance_budget_dashboard_month.sql` before the application update. It adds one service-role-only RPC without changing tables, stored history or cron. The query reconciles missed cycles at actual read time under the existing ledger lock before reading historical results. Rollback can revert the application while leaving this unused additive function and stored history intact. Validate with the budgeting database runner (including `finance_budget_dashboard.test.sql`), dashboard service/component tests and `tests/browser/finance-dashboard-budgets.spec.ts`.

Budget creation opens with name, amount, cycle and three filter cards for Sources, Categories and Tags. Sources and Categories provide search and styled selection toggles; Tags uses the shared multi-tag picker with keyboard navigation; new tags are created in Finance Settings. Monthly defaults to the 1st of the current month; weekly defaults to the current week's Monday, both in the captured time zone. Spending earlier in that current period counts immediately. Customize exposes dates and custom durations. All three filter cards and the outer Match all (AND) / Match any (OR) selector are always available. One-time budgets hide date controls. Dates within the current calendar period or later are accepted for new and scheduled weekly/monthly budgets. Custom durations and restoration retain today-or-later starts. Editing an existing budget preserves its schedule unless the user changes it.

### Grouped filters

Each card appears once. Drag a card by its handle onto another to group the pair, or use its grouping menu. Pointer and touch dragging share the same grouping action. Grouped cards have their own matching selector and Ungroup action. Keyboard menus provide Group with Sources, Categories or Tags. Ungrouping retains all selections. Dragging a grouped card onto the ungroup drop area also removes the pair. The preview and saved budget details describe the same effective rule, for example `Sources (Ryt Bank) AND (Categories (Food) OR Tags (Travel - Taiwan 2026))`.

`filter_group` is either null or `{ "dimensions": ["category", "tag"], "logic": "or" }`. The allowed dimensions are `source`, `category` and `tag`; the pair must contain exactly two distinct values and `logic` is `and` or `or`. Dimensions are normalized to source/category/tag order. Omitted grouping preserves the saved value on edit/restore; explicit null clears it. Older budgets default to null. RPC signatures are unchanged. The nullable JSONB setting lives on `finance_budgets`, is included by `finance_budget_configuration`, and freezes in cycle configuration snapshots. Existing frozen history is preserved.

`finance_budget_matching` is the shared source for aggregates and matching transaction lists. Its private immutable evaluator treats null operands as empty cards. Matching uses EXISTS for tags, so a transaction matching multiple cards/tags counts once. The forward migration must be applied before the grouped editor is released. Test `tests/finance-budget-groups.test.ts`, `tests/browser/finance-budget-groups.spec.ts`, and `supabase/tests/finance_budget_filter_groups.test.sql`; the SQL suite runs in both the PGlite and independent-session budget runners.

### Excluded tags

Each budget has a separate Excluded tags picker beneath its three filter cards. It accepts up to 50 tags and stays outside draggable grouping. After the existing positive AND/OR/group rule matches, any selected exclusion tag vetoes the entry, including an overlapping inclusion tag. Untagged entries remain eligible. For split payments, evaluate the allocation tags independently. Ledger entries remain unchanged; only that budget's income, expenses, progress and transaction list exclude matches.

Requests accept optional `excluded_tag_ids`. Omission preserves existing selections on update/restore, while `[]` clears them. Existing budgets and older snapshots default to no exclusions. Saved settings and new snapshots expose `excluded_tags` with the same ownership, archived-selection and deleted-reference handling as inclusion tags. Exclusions use the distinct `tag_exclude` kind in `finance_budget_filters`; SQL uses NOT EXISTS against the current ledger tag relation, avoiding duplicate amounts. Open recurring cycles recalculate their entire window; open one-time budgets recalculate cumulative totals. Frozen history remains unchanged. Tag and ledger writes reconcile exclusion-only budgets under the existing Finance ledger lock before modifying evidence.

Apply the budget tag exclusions migration after the split-aware ledger migration before deploying the editor. No budget is opted in automatically. Validation covers `tests/finance-budget-exclusions.test.ts`, `tests/browser/finance-budget-exclusions.spec.ts`, and `supabase/tests/finance_budget_tag_exclusions.test.sql`. The SQL suite runs in UTC and Kuala Lumpur through `npm run test:finance-budget-tags:db` and in the independent-session budget runner, which also checks excluded-tag deletion and concurrent membership/configuration changes.

Rollout verification on 23 November 2026: the connected project records `20261123091142_finance_transaction_splits.sql` followed by `20261123092358_finance_budget_tag_exclusions.sql`. The previously committed split-aware ledger was a required, unapplied predecessor. Both were applied through the authenticated connector, then their originally unapplied local filenames were aligned to the recorded execution versions without changing either SQL body. The rollback-only exclusion suite passed on the hosted schema and left zero synthetic owners; no existing budgets were opted in. Invoker security, denied browser execution, service-role grants, ownership constraints and exclusion-only reconciliation were verified. Security warnings remained unchanged. The prerequisite's two private split tables have the expected informational RLS-without-policy notices, and two informational composite foreign-key index suggestions remain on those tables ([advisor guidance](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)); exclusions add no tables or indexes.

Validation used Node 22.22.0: all 1,020 application unit tests, both dependency audits, lint, TypeScript and production build passed. The budget SQL suite passed in UTC and Kuala Lumpur against the full aligned migration chain, including frozen-row preservation. Native PostgreSQL lifecycle and independent-session concurrency checks passed, along with the settings/filter predecessor preservation fixtures. All 42 distinct budgeting, grouping, exclusion and dashboard browser cases passed across desktop/mobile runs, including a 330px viewport. OCR audits, typecheck, build and 405 tests passed, with 171 optional parity tests skipped. Application deployment remains separate.

### Storage and lifecycle

`finance_budgets` holds owner, stable identity, current settings, optimistic revision, creation request UUID and lifecycle. `finance_budget_filters` holds source, category and tag selections in one table. Each row has a `kind`, its matching nullable reference, original ID and saved label. Composite foreign keys enforce tenant ownership; constraints prevent mixing reference kinds. Deleted archived selections retain their kind, original ID and label so restoration requires explicit repair. There is no configuration-version table. Cycles have one open row per budget. Completed and partial cycles retain an immutable `configuration_snapshot` alongside frozen totals. These three tables are the complete budget storage model; source/category breakdown storage is removed. Open cycles read current settings, and configuration edits recalculate them. Closed cycles read their own settings, including their original amount, without consulting the current budget. They contain no transaction snapshots.

Recurring budgets count confirmed transactions by their ledger date within inclusive-start/exclusive-end boundaries. Selection OR applies within each dimension. The outer AND/OR combines populated source/category/tag cards. Optional grouping combines exactly two distinct cards with its own AND/OR before combining with the third. Empty cards and empty pairs are omitted for either operator. A tag-only budget matches any selected tag regardless of category; transactions with several matching tags count once. Empty filters match everything, including Uncategorised. Selected archived dimensions continue to count. Net spending is expenses minus income; negative net remains visible, with zero usage and remaining capped at the limit. Money uses exact decimal strings across budgeting APIs and BigInt minor units in browser formatting. Status comparisons use exact values before percentage rounding.

Stored IANA time zones determine local today. Pace counts completed calendar days, so first-day pace is zero. Monthly boundaries clamp to month end while retaining their original anchor. Editing a monthly renewal day starts today with a shorter first cycle if needed. Name, amount and filter edits retain the open cycle's start and recalculate it. Schedule edits freeze through yesterday; zero-day partials are discarded. For recurring budgets, archive freezes through today from the ledger visible during the atomic operation, excluding future dates. Same-day restoration is supported and starts an independent schedule. Deleted selections must be explicitly repaired before restore.

`lib/finance/budgets/` owns validation, pure calculations, services and server-only RPC access. All mutations and reconciliation coordinate through the existing per-user Finance ledger advisory lock before locking budgets and references. The row-lock, FK and deletion-trigger combination prevents reference deletion from racing successful creation or restore. Budget creation is idempotent per user/request UUID; changed payload reuse conflicts. Edits, archive and restore require the current revision. Budget reads reconcile overdue cycles before calculating current data. Frozen history cannot be updated or extended afterward, including after late or edited ledger entries. Existing account-deletion retention cascades remain supported.

Budget details present schedule and applied filter selections in a two-column table. Unrestricted dimensions are omitted; selected sources/categories/tags share one Filters row with the same parenthesized rule shown in the editor. Budget progress omits visible status badges across list cards, details and the dashboard, retaining accessible status text. Dates use readable inclusive ranges, such as 14 to 20 Sept 2026, and the progress section omits the configured budget amount. Current transactions use a keyboard-accessible disclosure that starts collapsed for each selected budget. The shared `ActionMenu` exposes Edit, Archive and Cycle history; frozen history opens in `FormDialog` as simple cycle cards with dates, status, net spending, limit and remaining or over amount. It retains independent pagination and shows read errors inside the dialog. Restore remains available for archived budgets. Successful saves and archival use the shared dismissible `Toast`, which expires after five seconds and pauses while hovered or focused. Progress uses one track: above 100 percent, a darker excess fill overlaps the full base from the left, with width capped at 100 percent. At 196.4 percent usage, the overlay covers 96.4 percent of the track. Both fills retain their animation and reduced-motion handling. The pace marker stays above the fills, without a separate elapsed-days sentence. Displayed usage and accessible meter values remain uncapped.

The authorized server page collects all budget summaries across states using the existing `state=all` list contract in batches of at most 100. The client filters Active, Scheduled and Archived locally and paginates each section at 20 items without network requests. It loads no detail by default; selecting a budget displays a skeleton matching its detail panel while requesting only its detail endpoint, while an explicit budget URL remains supported on the server. Loading announcements remain available to screen readers, and skeleton animation respects reduced motion. History and transaction pagination also request only details, keeping the existing panel and history dialog mounted. Switching sections cancels pending details and ignores late responses. Summaries remain in component memory until page navigation, an explicit Refresh budgets action, or a successful mutation refreshes the list. Failed refreshes retain the last loaded summaries with a retryable error. Opening details reconciles the selected budget and updates its summary; all server reads retain authorization and database reconciliation.

Choose **View all** beside **Transactions** in an active budget to open its matches in the full ledger, even when the preview is collapsed. Editing an entry from the preview also returns to that filtered ledger. Recurring budgets pass the current cycle through its inclusive last day. One-time budgets leave the period at All time. The Non-transfers type keeps both income and expenses and omits linked transfers. Simple filters populate the normal ledger controls. For combinations those controls cannot express, a removable budget filter loads the signed-in owner’s saved rules and applies them to the full set of ledger entries, including split allocations.

One-time budgets count every matching confirmed transaction, including existing and future-dated ledger entries, without a date window or renewal. They use the same expense-minus-income calculation as recurring budgets. Status uses the spending limit and 80-percent threshold without elapsed-day pace. Archiving freezes the cumulative snapshot and removes the dashboard card. Restoring resumes all matching ledger entries without resetting the window, while retaining the earlier archived snapshot. Changing between recurring and one-time schedules freezes the prior cycle before applying new settings.

Tag membership and transaction writes reconcile overdue tagged cycles before changing matching evidence. This preserves completed totals even if tags are subsequently added or removed. Tag-only transaction edits still do not teach categories or repeat screenshot/notification confirmation. Dashboard spending filters never alter a budget's own saved tags or totals.

Archived budget cards and details show the saved net spending and usage via `archived_cycle` in the budget summary. This is the cumulative snapshot for a one-time budget or the latest closed cycle for a recurring budget. Archived budgets with no closed cycle show zero net spending.

### Budget interfaces

| Interface | Request and response |
|---|---|
| `GET /api/finance/budgets` | `state=active\|scheduled\|archived\|all`, `page`, `page_size`; returns `{ data, page, page_size, total }` |
| `POST /api/finance/budgets` | `{ request_id, configuration }`; returns `{ data: budget }` |
| `PUT /api/finance/budgets` | `{ id, revision, configuration }`; returns `{ data: budget }` |
| `GET /api/finance/budgets/[id]` | Independent `history_page`, `history_page_size`, `transactions_page`, `transactions_page_size`; returns `{ data: { budget, history, transactions } }` |
| `PATCH /api/finance/budgets/[id]` | Archive: `{ action: 'archive', revision }`. Restore: `{ action: 'restore', revision, configuration }` |
| `DELETE /api/finance/budgets/[id]` | `{ revision, confirmed? }` returns `{ data: 'deleted' }` or `{ data: 'confirmation_required' }`. |

Delete is available from the budget action menu. The first request checks for matching ledger entries and frozen cycles with recorded activity under the Finance ledger lock. If the server requests confirmation, the client repeats the request with the same revision and `confirmed: true` only after the user confirms. Deleting the budget removes its settings and cycle history. Finance transactions remain in the ledger.

Configuration includes `name`, decimal-string `amount`, `cycle_type`, `start_date`, nullable `custom_days` and `anchor_day`, captured `time_zone`, `filter_logic`, optional nullable `filter_group`, `source_ids`, `category_ids`, optional `tag_ids` and `excluded_tag_ids` (up to 50 each), and `include_uncategorised`. Omitted tag IDs preserve saved selections on edits; an empty array clears them. For `cycle_type=one_time`, `start_date`, `custom_days`, and `anchor_day` are null. One-time cycle start/end dates are also null. Time zone is preserved on edits/restores. Server services derive ownership from `authorizeFinance`; browser-provided user IDs, calculated fields and cycle states are not accepted. Field validation uses safe 422 errors, stale writes/name conflicts use 409, and other users' IDs return 404. Defaults are 20 budgets/history items and 50 transactions, with a maximum page size of 100.


### Tag and one-time rollout, 27 October 2026

The authenticated Supabase connector applied only `20261027025327_finance_budget_tags_and_one_time.sql` to `xcaxukhjkqqnmzziqrkc`. The CLI was unavailable without an access token, so the previously unapplied local filename was aligned to the connector's recorded execution version, following `supabase/README.md`. The deployed migration matches the repository SQL. Live lifecycle tests used synthetic owners inside a rolled-back transaction and left zero test accounts. No existing user session or transaction was used for verification. The migration's preservation check and isolated predecessor fixture verify frozen history is unchanged. Table RLS, denied browser access, service-only RPC grants, the tag ownership FK and index were verified. There are no new security advisor findings; the new index has only the expected informational unused-index notice. Direct Data API smoke checks were unavailable because this checkout has no server credentials. Application release remains through branch, PR and merge, without a direct Vercel deployment.

Validation used Node 22.22.0: 868 application unit tests, 80 focused budget tests, migrated PGlite upgrade/lifecycle tests, native PostgreSQL independent-session lifecycle/concurrency checks, 58 focused desktop/mobile budget/tag browser cases, lint, TypeScript and production build passed. OCR typecheck, build and 402 tests passed; 171 optional parity tests remained skipped. Both application and OCR dependency audits reported zero vulnerabilities. The full browser run passed 207 of 212 cases, with unrelated Film and Barcode failures. Their separate run also failed, so the complete browser suite is not green. No Film or Barcode source was changed.

### Budget rollout and operations

The tag and one-time extension requires `20261027025327_finance_budget_tags_and_one_time.sql`. It is backward compatible with existing recurring budgets and clients, preserves frozen cycle rows byte-for-byte, and retains service-only access, ownership constraints and existing Cron. Apply only this reviewed forward migration using `supabase/README.md`; release application changes through the normal branch/PR/merge pipeline. No direct Vercel deployment is required.

The current three-table model requires `20260915165526_finance_budget_filters_and_cycle_totals.sql`, after the current-settings migration below. Back up the five existing budget tables with verified encryption, preview only this forward migration, apply and verify it before deploying the application. It copies both selection tables into typed filters, checks every copied selection, all cycle rows and current settings, then removes the old selection and breakdown tables without `CASCADE`. Existing cycle dates, settings snapshots and exact frozen totals remain unchanged. RPCs return an empty legacy `breakdowns` array for older release 15 clients; new application types and UI no longer consume it. The existing cron job and privileges are preserved. Historical breakdown detail is intentionally retired; recovery requires the pre-migration backup. No release version bump is included.

Apply `20260914093154_finance_budgets.sql` using the versioned CLI workflow in `supabase/README.md`, then deploy the application. The migration requires the existing approved Cron installation and registers one hourly `finance-budget-closure` job. Its global worker is operator-only, coordinates overlapping invocations, skips busy owners for retry, and logs only a budget ID and SQLSTATE on per-budget failure. Application reads also catch up missed cycles. No new browser secrets are required.

The simplified creation form also requires `20260915034305_finance_budget_calendar_starts.sql`. This forward migration relaxes only the new/scheduled weekly and monthly start-date guard to the current period boundary. It keeps existing schedules, ledger data, frozen history, function privileges, idempotency and restoration behavior unchanged. Apply it before using the updated form.

Release 15 simplifies storage through `20260915095835_finance_budget_current_settings.sql`. It copies current settings onto budgets, copies current source/category selections into direct relationships, and snapshots each closed cycle's original settings before removing the three version tables and version IDs. In one transaction it verifies settings, every selection row, cycle snapshots, and all pre-existing frozen fields/results before dropping old storage without `CASCADE`. Historical selection labels use recorded breakdown labels when available, otherwise their saved selection labels. Intermediate configuration edit records are intentionally retired. The optimistic `revision` counter remains for conflicting writes.

Prepare and validate the application first, confirm a usable backup of the six pre-migration budget tables, preview only this migration against the linked project, then apply it and verify the five-table schema, snapshots, privileges and cron. The migration retains the existing summary `version` JSON field as a compatibility alias to current settings for older deployed clients. New code reads `configuration`; its server adapter accepts the older field while awaiting the migration. The alias has no backing version table or configuration history. Cycle responses include `configuration`, which is frozen for closed cycles and current for open ones; older RPCs omit that field during rollout. Apply this migration before relying on cycle configuration snapshots. No package version bump is part of this change.

RPCs execute as the trusted server role. Two trigger-only guards use a fixed empty search path and definer privileges solely to enforce immutability/reference integrity while allowing existing Auth account-deletion cascades, without granting the service role access to `auth.users`.

Before rollout, verify table grants, restrictive RLS policies, function execution grants, and the active cron command. Monitor `cron.job_run_details` through [Supabase Cron monitoring](https://supabase.com/docs/guides/cron), PostgreSQL closure warnings and the worker's overdue-cycle count warnings, since a successful job status alone does not establish that every budget closed. An operator backlog query is:

```sql
select count(*) as overdue_cycles
from public.finance_budget_cycles c
join public.finance_budgets b on b.id = c.budget_id and b.user_id = c.user_id
where c.frozen_at is null and c.end_date <= (now() at time zone b.time_zone)::date;
```

Rollback disables the budgeting page/sidebar/dashboard integration and cron job before reverting application usage. Preserve budget tables and frozen cycle snapshots. Never replay the adopted schema baseline over production.

### Budget validation

Use Node 22.22.0. `npm run test:finance-budgets` runs domain, route, service and component tests. `npm run test:finance-budgets:browser` runs real controls and styles in a test-only local harness on port 4179, with synthetic REST responses and a sans-serif fallback font. It covers desktop/mobile lifecycle actions, deleted selections, conflicts, keyboard focus and 200 percent CSS scaling. It does not authenticate to or write production data. Install its pinned browser using `npx playwright install chromium`.

`npm run test:finance-budget-tags:db` restores the real migration chain on disposable PGlite, verifies populated frozen history across the extension, then tests tag-only/combined matching, one-time archive/restore, overdue-tag closure, ownership and dashboard persistence. It is included in `npm test`.

`npm run test:finance-budgets:db` also includes these tag/one-time lifecycle assertions and runs rollback-only SQL lifecycle/security tests plus independent PostgreSQL sessions for concurrent creation, stale edits, closure overlap and deletion races. Set `FINANCE_BUDGET_TEST_DATABASE_URL` to a disposable loopback database with the adopted baseline and forward migrations applied, and `FINANCE_BUDGET_TEST_PSQL` to a compatible psql executable. The runner refuses non-loopback connections and removes its committed synthetic concurrency user afterward. The same lifecycle SQL can be run manually on isolated Supabase staging.

Before testing the settings migration, initialize a separate disposable database through the calendar-start migration. Run `psql -X -v ON_ERROR_STOP=1 -f supabase/tests/finance_budget_settings_migration.test.sql` with that database selected through standard PostgreSQL environment variables. The fixture creates synthetic active, scheduled and archived budgets, edits an amount, closes cycles, deletes an archived reference, applies the forward migration, verifies preservation and closure, and removes its synthetic account. For the subsequent filter migration, run `supabase/tests/finance_budget_filters_migration.test.sql` on a disposable current-settings baseline. It verifies shared UUIDs across dimensions, deleted selections, populated frozen history, cycle-only closure, invalid filter kinds and restoration. Then point the normal database runner at the fully migrated database. Do not run this upgrade fixture on production or on a database that already has the settings migration.

Local validation used PostgreSQL 17 with the adopted Finance schema and the forward budgeting migration. Hosted Auth/Storage metadata and Cron were local scaffolding; the cron registration and callable worker were checked, but no real cron scheduler ran. Hosted Supabase scheduling, platform advisors and representative-volume query plans remain deployment checks. Run all repository checks in addition to these feature suites.

Validation on 2026-09-16 used Node 22.22.0. All 329 repository tests passed, including 66 budgeting unit/route/service/component/page tests and four shared toast/action-menu tests. Fourteen desktop/mobile browser tests, Finance security/idempotency/ordering/share regressions, lint, TypeScript checking and production build passed. The isolated database lifecycle/concurrency suite and the settings migration preservation fixture also passed on 2026-09-16. The settings migration was tested on a fresh clone of the adopted-baseline PostgreSQL 17 budgeting database; platform Auth/Storage/Cron remain local scaffolding. Calendar tests cover current-week/month starts, time zones, earlier spending, rejected prior periods, custom options and preserved restore boundaries. UI checks cover collapsed transactions, keyboard menu navigation, dialog focus return, history pagination with failed reads, and local section switching and pagination, summary refresh failures, explicit detail loading, and ignored out-of-order responses. Both dependency audits reported zero vulnerabilities.

### Dashboard reporting-month validation, 2026-10-02

The changes were subsequently moved onto `feat/finance-budgeting`. Conflict resolution preserved that branch's dashboard and test harness behavior. All 94 focused budgeting/dashboard tests, 18 desktop/mobile browser checks and the production build (including lint and TypeScript) passed on this branch.

Using Node 22.22.0, both root dependency audits, lint, TypeScript, all 634 application tests and the production build passed. All 66 browser cases passed across the full run and the targeted rerun after correcting a shared progress status regression; the rerun covered all 18 budgeting/dashboard cases. The new browser fixture checks month navigation, separate cards, saved amounts, empty history, keyboard use, a 330px viewport and 200 percent CSS scaling. Browser checks use synthetic data, not production sessions. OCR audits, typecheck, build and 387 tests passed; 171 optional parity tests remained skipped.

The database runner passed against `finance_budget_dashboard_20261002`, an isolated clone of the adopted-baseline budgeting fixture with the new forward migration applied. It covers calendar boundaries, separate weekly/custom/partial cycles, archived budgets, frozen name/amount/spending preservation, retries, ownership, grants and the existing concurrent lifecycle tests. Local Cron is scaffolding; this change neither changes nor revalidates the hosted scheduler.

The CLI fetched remote migration history into a temporary deployment directory because this checkout lacks some independently deployed migrations. The dry run and deployment applied only `20261002103305_finance_budget_dashboard_month.sql`. The live ledger and execute grants were verified. Live Data API calls through the existing server client confirmed September frozen cycles, October live cycles and decimal-string money. No existing functions, tables or stored history were replaced. The security advisor reported no budgeting findings; its unrelated notices cover [tables with RLS and no policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [pg_net in public](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public), and [disabled leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

### Filter and cycle simplification validation, 2026-09-16

The three-table migration and simplified history passed the 66 budgeting tests, all 329 repository tests, 14 desktop/mobile browser checks, both dependency audits (zero vulnerabilities), lint, TypeScript checking and production build using Node 22.22.0. The migration upgrade fixture passed against a disposable PostgreSQL 17 clone through the current-settings migration, including populated frozen breakdowns, unchanged cycle responses apart from the empty compatibility field, same-ID source/category selections and deleted-reference repair. The normal lifecycle/security/concurrency suite passed against the migrated schema. Local Cron remains metadata scaffolding, so actual hosted scheduling of this replacement code has not been tested.

The isolated CLI deployment preview listed only `20260915165526_finance_budget_filters_and_cycle_totals.sql`, excluding unrelated pending migrations. Its repository and deployment-copy SHA-256 both equal `F0BE38DEB1525F5BAC449F9F848D0B2C6AE334953B748BE233E99ACE1057A283`. After explicit user approval for the connector export, encrypted backup and live migration, the CLI applied only this migration to project `xcaxukhjkqqnmzziqrkc`. The migration ledger confirms it is applied. The five original tables were backed up outside the repository to `%LOCALAPPDATA%/IdeaDump/backups/finance-budget-before-filters-20260916-011507.json.dpapi`, encrypted with Windows DPAPI CurrentUser scope and verified by decrypting and comparing bytes before deployment. Recovery uses the same Windows account and DPAPI procedure documented below.

Live verification confirmed exactly three tables: `finance_budgets`, `finance_budget_filters` and `finance_budget_cycles`. Both budgets, both open cycles and all three category selections are preserved; there were no closed cycles or breakdown rows at deployment. All three tables retain RLS and deny browser access. No budget function is browser-callable, server mutation access remains available and global closure stays operator-only. The hourly cron job is active, with no recorded failures and no overdue cycles; the next scheduled run of the replacement code remains normal operational monitoring. Live Data API list/dashboard reads passed for both owners and detail reads passed for both budgets using the repository server client. The hosted security advisor reported no budgeting findings; budgeting performance findings were informational [unused indexes](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index). No release version files were changed.

### Settings migration deployment status, 2026-09-16

After explicit user approval, the CLI applied `20260915095835_finance_budget_current_settings.sql` to linked project `xcaxukhjkqqnmzziqrkc`. Both deployment previews and the apply output listed only this migration; unrelated pending OCR migrations were excluded. The deployed migration's SHA-256 matched the reviewed repository file (`AD0757275E5CA765B9B1090546198FB2986E3063A1C985349CAD1AD6A544E543`). The migration had already passed the disposable-database upgrade fixture and lifecycle/concurrency suite. No release version files were changed, and this work uses `fix:` commits within release 15.

Before deployment, all six pre-migration budget tables were exported into `%LOCALAPPDATA%/IdeaDump/backups/finance-budget-before-settings-20260916-002724.json.dpapi`, outside the repository. The JSON backup includes the project reference, migration identifier and original rows, encrypted through Windows DPAPI with `CurrentUser` scope. Decryption and byte-for-byte verification passed before applying the migration. Recovery requires that Windows account and its DPAPI keys; use `ProtectedData.Unprotect` with null entropy and `CurrentUser` scope to recover the UTF-8 JSON, then restore only through a reviewed schema/data recovery procedure.

Live verification confirmed the migration ledger entry and exactly five budgeting tables. The three version tables are gone; both budgets, both open cycles and all three category selections remain. There were no closed cycles at deployment. All five tables retain RLS and deny anonymous/authenticated table access; no budget function is browser-callable, server mutation access remains available, and global closure remains operator-only. The hourly cron job is active, with zero recorded failures and no overdue cycles. Scheduled execution of the replacement closure code remains part of normal monitoring.

Using the repository's existing server client, live Data API list and dashboard reads passed for both budget owners, and detail reads passed for both budgets with current configuration present. The hosted security advisor reported no budgeting findings. The performance advisor's budgeting findings were only informational [unused indexes](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index); the earlier composite foreign-key index suggestions are resolved. The compatibility alias remains for previously deployed clients.

### Production database deployment, 2026-09-15

With explicit user approval, the CLI applied only `20260914093154_finance_budgets.sql` to `xcaxukhjkqqnmzziqrkc`. The subsequent dry run reported no pending migrations. This resolves the local app's `PGRST202` failure caused by the previously absent budgeting functions. The app's server credentials successfully called both list and dashboard RPC variants over the Data API with HTTP 200, using a nonexistent test owner and creating no user data.

The CLI subsequently applied `20260915034305_finance_budget_calendar_starts.sql` for the simplified creation form. The main-branch merge had introduced an unrelated pending OCR migration, so an isolated deployment directory contained exact repository copies of the recorded remote migrations and only this new budgeting migration. Its preview and apply output both listed only the calendar-start migration. Remote verification confirmed the migration record, updated date guard, invoker security, empty search path, denied browser execution and permitted service-role execution. The unrelated OCR migration remains pending.

All six budget tables have RLS enabled and deny browser table access. All 18 budget functions deny browser execution, the server can mutate budgets, and the global worker remains operator-only. Cron job 3, `finance-budget-closure`, is active hourly with a 90-second timeout. Its first scheduled execution had not occurred at verification time; monitoring `cron.job_run_details` remains necessary.

After the calendar-start deployment, the hourly job remained active and the closure backlog was zero. No scheduled execution was recorded yet. The advisor results remained unchanged, with no budgeting security findings and the performance follow-ups below.

The hosted security advisor reported no budgeting findings. Its performance advisor reported four informational [composite foreign-key index suggestions](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys), for the cycle-to-budget, breakdown-to-cycle, and two selection-to-version relationships. These are follow-up performance review items, alongside representative-volume query plans. Newly created indexes were also reported unused, which is expected before budget traffic. This deployment changed the database only; production application deployment remains separate.

## System context

Finance spans three deployed runtimes and one generated PWA artifact:

```mermaid
flowchart LR
    Browser["Browser or installed PWA"]
    Next["Next.js Finance UI and APIs on Vercel"]
    Worker["Typed service worker"]
    OCR["Finance OCR service on Render"]
    Auth["Supabase Auth"]
    DB["Supabase Postgres"]
    Storage["Private Supabase Storage"]
    Queue["Supabase PGMQ queue"]

    Browser --> Next
    Browser <--> Worker
    Browser -->|"Direct screenshot with access token"| OCR
    Next --> Auth
    Next --> DB
    Next -->|"Signed share uploads"| Storage
    Next --> Queue
    OCR --> Auth
    OCR --> DB
    OCR --> Queue
    OCR --> Storage
```

### Runtime responsibilities

| Runtime | Responsibilities |
| --- | --- |
| Next.js application | Finance pages, session and module authorization, request validation, manual and review workflows, dashboard aggregation, signed share-upload preparation, queue commit, and active-batch status. |
| Finance OCR service | Image validation, Tesseract lifecycle, OCR normalization, parsing, duplicate assessment, durable queue consumption, retry handling, optional guarded auto-confirmation, and cleanup coordination. |
| Supabase | Authentication, tenant-owned Finance data, atomic mutation RPCs, correction evidence, scheduled learning, private Storage, queue state, locking, fencing, and row-level security. |
| Service worker | Receives Android PWA share-target files, keeps them temporarily until the protected Finance UI claims them, and uses the shared typed message protocol. |

## Repository structure

| Path | Ownership |
| --- | --- |
| [`app/finance/`](../app/finance/) | User-facing Finance routes and route-owned components. |
| [`app/api/finance/`](../app/api/finance/) | Thin authenticated HTTP adapters. |
| [`lib/finance/core/`](../lib/finance/core/) | Finance authorization helpers, request security, validation, browser API client, repository access, and business services. |
| [`lib/finance/transactions/`](../lib/finance/transactions/) | Duplicate assessment, URL filters, ordering, idempotency, and payee-classification behavior. |
| [`lib/finance/ocr/`](../lib/finance/ocr/) | Pure OCR normalization, source detection, parsing, reference extraction, recipient-reference handling, and learned field transforms. |
| [`lib/finance/share/`](../lib/finance/share/) | Share protocol, file validation, signed-upload client, worker messaging, and server wake behavior. |
| [`services/finance-ocr/`](../services/finance-ocr/) | Independently deployed Node.js OCR and queue-consumer service. |
| [`service-worker/sw.ts`](../service-worker/sw.ts) | Editable typed service-worker source. |
| [`public/sw.js`](../public/sw.js) | Generated service-worker deployment artifact. Do not edit directly. |
| [`supabase/migrations/`](../supabase/migrations/) | Canonical forward database migrations. |
| [`tests/`](../tests/) | Web, API, security, validation, payee, filter, idempotency, ordering, and share-flow tests. |

## User-facing routes

| Route | Purpose |
| --- | --- |
| `/finance` | Monthly dashboard, cash-flow chart, category spending chart, and recent transactions. |
| `/finance/add` | Manual transaction entry, direct screenshot upload, and accepted PWA share files. |
| `/finance/transactions` | Confirmed transaction ledger, search, filters, edit, and delete. |
| `/finance/review` | Pending OCR candidates, failed intakes, duplicate decisions, retry rules, confirmation, and rejection. |
| `/finance/settings?section=sources` | Source names, filename aliases, OCR aliases, archive, restore, and safe deletion. |
| `/finance/settings?section=categories` | Shared categories, default suggestions, archive, restore, and safe deletion. |
| `/finance/settings?section=rules` | Manual rules, learned rules, and pending learning suggestions. |

`/finance/sources`, `/finance/categories`, and `/finance/rules` are compatibility redirects to the matching Finance Settings section.

### Dashboard behavior

The dashboard accepts a `YYYY-MM` month and computes:

- Total expenses.
- Total income.
- Net cash flow.
- Number of intake items awaiting review.
- Expense totals grouped by category, including Uncategorised.
- Daily income and expense totals.
- Six most recent confirmed transactions, using compact summary rows with category icons and amounts aligned on the right. Source and category badges are hidden on the dashboard; category names remain available to screen readers. The ledger, review, and budget rows retain their existing details.

The daily calendar and category chart control which transactions are shown:

- Selecting a calendar day updates `/finance?month=YYYY-MM&date=YYYY-MM-DD` without resetting the scroll position. The recent-transactions section queries that day's six most recent confirmed transactions on the server, rather than filtering only the previously loaded six. Monthly totals, calendar amounts, and category totals remain unchanged.
- The selected-day card has no separate transaction link. The transactions section shows the selected date, an empty-day message when appropriate, and a Clear day filter action. Its View all link opens the ledger for the selected date. Clearing the filter or switching months restores the monthly recent list. Future dates are disabled; invalid dates or dates outside the selected month redirect to the unfiltered month.
- Selecting a category segment or category row opens the ledger filtered to that category.
- Selecting Uncategorised filters for transactions whose `category_id` is null.
- Chart interactions include keyboard activation and accessible labels.

Chart colors come from the dashboard presentation palette. Categories do not store color or icon metadata.

### Transaction ledger behavior

The ledger loads confirmed transactions by default and supports:

- Free-text search across merchant, payee name, transaction reference, and notes.
- Source filtering.
- Category filtering.
- Uncategorised filtering.
- Exact transaction-date filtering.
- Filter chips that show and clear URL-derived filters.
- Editing and deletion of confirmed ledger transactions.

Results are sorted by transaction date descending, creation time descending, then ID ascending. Repository reads are paginated internally so the service can return the complete matching result set without relying on the default PostgREST row limit.

## Finance access and security

### Page authorization

[`app/finance/layout.tsx`](../app/finance/layout.tsx) is the protected Finance boundary. It:

1. Loads the current authenticated user and application access.
2. Redirects signed-out users to `/login`.
3. Redirects authenticated users without Finance access to `/dashboard`.
4. Mounts the Finance share-target provider only inside the authorized Finance route tree.
5. Mounts the Finance reference-data provider at the same module boundary.

Pending, unsubmitted shared files are discarded when the user leaves the Finance layout. They are not forwarded to another module.

### Module-scoped reference data

[`FinanceReferenceDataProvider`](../app/finance/_components/FinanceReferenceDataProvider.tsx) loads the active source and category options once when the authorized Finance layout mounts. The consolidated payload contains only `id` and `name`, and the provider reuses it while the user navigates among Finance pages. Leaving Finance unmounts the provider; returning creates a fresh request.

Add, Review, Transactions, and Rules consume this shared state instead of independently loading the same option lists. Dashboard and ledger results remain page-owned and are not blocked by reference-data loading. Controls that need a source or category show a local loading or retry state. Concurrent refresh calls share one request, a failed refresh preserves the last successful options, and pending responses are aborted and ignored after unmounting.

Settings remains intentionally separate from the minimal payload. Only the active Settings section is rendered. Sources then loads aliases and archive state, Categories loads archive state, and Rules loads rules, suggestions, and a privacy-safe learning summary together in one authenticated request while reusing the provider options. Successful create, rename, archive, restore, and delete operations update both the detailed Settings list and the active provider options.

### API authorization

Finance API routes do not depend on page middleware for authorization. Every handler calls `authorizeFinance()` and receives a verified user before invoking a service.

For unsafe HTTP methods, [`lib/finance/core/requestSecurity.ts`](../lib/finance/core/requestSecurity.ts) rejects:

- Requests reported by the browser as cross-site.
- Requests whose `Origin` does not match the current application origin.
- Malformed origins.
- JSON mutation routes whose content type is not `application/json`.

This guard is Finance-owned because it currently protects Finance mutation routes and has not yet been standardized as a repository-wide API policy.

### Database access

The browser does not receive direct Data API access to Finance application tables. Current Finance tables have RLS enabled, restrictive deny policies for browser roles, and direct grants revoked. Trusted server code uses the service-role or secret client only after authentication and module authorization.

Every trusted query is explicitly scoped by the verified `user_id`. Ownership is also reinforced through tenant-safe foreign keys and RPC checks. A service-role client is not treated as a substitute for tenant filtering.

### Atomic operations

Business-critical transitions use reviewed Postgres functions for:

- Manual transaction creation.
- Transaction update and deletion.
- Candidate confirmation, rejection, and duplicate marking.
- Source and category archive or deletion checks.
- Payee resolution.
- OCR intake begin, finalize, and failure.
- Share-batch preparation, commit, claim, retry, completion, and cleanup.

The functions use row locks, a per-user ledger advisory lock where required, idempotent replay behavior, and processing-attempt fencing to prevent concurrent requests from creating divergent state.

### Secret boundaries

- `SUPABASE_SERVICE_ROLE_KEY` is server-only in the Next.js runtime.
- `SUPABASE_SECRET_KEY` is server-only in the Render runtime.
- `FINANCE_QUEUE_WAKE_SECRET` is shared only between the Next.js server and Render.
- Supabase access tokens are sent to Render only to authenticate direct user OCR requests.
- No secret may use a `NEXT_PUBLIC_` prefix.

## Domain model

### Transaction

A confirmed Finance transaction contains:

| Field | Behavior |
| --- | --- |
| `user_id` | Required tenant owner. |
| `source_id` | Required user-owned source. |
| `category_id` | Optional user-owned category. The same category may be used for expense and income transactions. |
| `intake_item_id` | Optional link to screenshot lineage. Manual transactions have no intake item. |
| `manual_idempotency_key` | Present on manual entries so request retries cannot create a second ledger row. |
| `direction` | `expense` or `income`. |
| `amount` | Positive value with at most two decimals, up to `999999999999.99`. |
| `currency` | `MYR`. |
| `merchant` | Optional merchant or commercial context, maximum 500 characters. |
| `payee_id` | Optional link to the user's canonical payee catalog. |
| `reference_number` | Optional normalized transaction reference, maximum 200 characters. |
| `transaction_date` | Valid calendar date that cannot be in the future at mutation time. |
| `notes` | Optional free-form text, maximum 2,500 characters. OCR recipient references are stored here. |
| `source` | `manual` or `screenshot`. |
| `status` | The ledger normally reads `confirmed`; the shared type also describes review, duplicate, and rejected states used across Finance contracts. |

### Source

A source represents the account, card, wallet, bank, or origin of a transaction. It has:

- A user-owned canonical name.
- Up to 20 normalized filename aliases.
- Up to 20 normalized OCR-text aliases.
- An archive state.

Archived sources remain available to historical transactions. New transactions and review confirmations require an active source. Deletion is allowed only when no dependent Finance record references the source.

### Category

Categories form one user-owned library shared by expense and income transactions and rules. Category records store a name and archive state, not direction, color, or icon metadata. Food, Drinks, Transport, and Gifts are virtual shared suggestions until the user first selects or creates them.

Category names are unique per user after case-insensitive trimming. Archived categories remain available to historical transactions. A transaction may be uncategorised. Deletion is allowed only for categories with no transaction, rule, candidate, correction, or suggestion dependencies.

### Merchant and payee

Merchant and payee have different meanings:

- Merchant is the commercial context shown on a receipt or transaction.
- Payee is the person or organization that received the payment.
- A transaction may contain either field, both fields, or neither field.
- Merchant remains optional even when the transaction has a payee.

The form control is labelled `Is a payee`.

When the control is selected and the payee field is empty, an existing merchant value is moved into the payee field and merchant is cleared. When the control is cleared, the payee value is restored to merchant only if merchant is empty, then the payee field is cleared. Existing merchant and payee values are preserved when both are already populated.

When a transaction is saved with a payee name, the atomic database function:

1. Normalizes the name using the tenant-safe payee key.
2. Reuses the user's matching payee if it exists.
3. Reactivates the payee if it was archived.
4. Creates the payee if no match exists.
5. Stores the resolved `payee_id` on the transaction.

Removing a payee from a transaction does not delete the catalog entry. There is currently no standalone payee-management page.

In transaction displays, payee is the primary recipient and merchant is secondary context when both exist.

### Transaction reference and recipient reference

These values intentionally have different persistence behavior:

- A transaction reference is persisted in `reference_number`, normalized to uppercase, searched by the ledger, used by duplicate detection, and eligible for source-specific learned transforms.
- A recipient reference is recognized only during OCR parsing. Its value is conservatively cleaned and prepended to `notes`. There is no persistent `recipient_reference` column.

The migration [`20260813034905_merge_recipient_reference_into_notes.sql`](../supabase/migrations/20260813034905_merge_recipient_reference_into_notes.sql) backfilled existing recipient-reference values into Notes, updated pending candidate payloads, removed the separate field, and installed the current mutation RPC versions.

### OCR intake and candidate

An intake item stores screenshot processing lineage, including:

- User and source type.
- Original filename and image hash.
- Processing status, attempt, lease, and version.
- Raw and normalized OCR text and hashes.
- OCR confidence.
- Detected source and the evidence signals used.
- Failure code, stage, and safe error message.

A candidate stores the parsed payload, candidate confidence, matched rule, duplicate assessment, status, and optional confirmed transaction link.

The current confirmation workflow does not erase stored OCR text. Raw and normalized OCR text remain on the intake record after confirmation. A fresh retry of a failed intake clears prior OCR fields before processing again. Temporary screenshot bytes have a different lifecycle, described under Data retention and cleanup.

## Transaction validation and error handling

The manual, review, and edit workflows share Finance transaction validation from [`lib/finance/core/values.ts`](../lib/finance/core/values.ts) and server request parsers from [`lib/finance/core/schemas.ts`](../lib/finance/core/schemas.ts).

Important validation rules include:

- Source is required and must belong to the user.
- Category is optional and must belong to the user. Category selection is independent of direction.
- Direction must be expense or income.
- Amount must be positive, exact to no more than two decimal places, and within the maximum.
- Transaction date must be a real `YYYY-MM-DD` date and cannot be in the future.
- Merchant is optional and limited to 500 characters.
- Selecting `Is a payee` requires a payee name.
- A payee name cannot be sent unless `Is a payee` is selected.
- Payee name is limited to 500 characters and must contain a letter or number.
- Transaction reference is limited to 200 characters.
- Notes are limited to 2,500 characters.
- Currency must be MYR.

The browser sends `X-Finance-Time-Zone`. The server resolves today's date in that timezone for future-date validation.

Validation failures return HTTP 422 with field errors:

```json
{
  "error": "Check the highlighted fields",
  "field_errors": {
    "payee_name": "Enter the payee name",
    "amount": "Enter a positive amount with at most two decimals"
  }
}
```

The forms keep their primary action available except while saving, show a form summary and inline field messages, focus and scroll to the first invalid field, and clear a field error when that field is corrected.

HTTP 409 is reserved for state conflicts such as duplicate gates, reused idempotency keys with different content, concurrent ledger changes, stale review state, or unavailable referenced records. The typed browser client preserves the status and structured field errors, redirects expired sessions to login, and uses a 20-second default request timeout.

## Manual creation and ledger editing

### Manual creation

```mermaid
sequenceDiagram
    participant UI as Finance Add UI
    participant API as Transactions API
    participant Service as Finance service
    participant RPC as Manual transaction RPC
    participant DB as Postgres

    UI->>API: POST transaction with idempotency key
    API->>API: Authorize and validate request
    API->>Service: Create for verified user
    Service->>DB: Check existing user and idempotency key
    alt Matching replay
        DB-->>Service: Existing transaction
    else New request
        Service->>RPC: finance_create_manual_transaction_v2
        RPC->>DB: Resolve payee and insert atomically
        DB-->>Service: Created transaction
    end
    Service-->>UI: Created or recovered result
```

The same idempotency key may safely replay only when all normalized transaction details match. Reusing a key for different details returns a conflict.

### Editing

Only confirmed ledger transactions can be edited. The service merges the request with the current record, validates the resulting complete transaction, verifies source and category ownership, and calls `finance_update_transaction_v3`. Payee resolution and correction capture remain atomic with the update.

### Deletion

Deletion calls the tenant-scoped `finance_delete_transaction` RPC. Concurrent ledger mutations are serialized, and a missing transaction is reported as not found.

## Screenshot OCR

### In-app screenshot upload

The Finance Screenshot picker accepts one or multiple images. A single image goes directly to Render when the account is idle. If the account is busy, the picker adds it to the back of the same queue as Android shares. Selecting two or more images opens the batch review and uses the durable signed-upload queue described below, with one independent OCR item and transaction outcome per image. This in-app selection avoids the Android share target when Chrome cannot pass Gallery images to the installed PWA.

```mermaid
sequenceDiagram
    participant UI as Finance Add UI
    participant OCR as Render OCR service
    participant Auth as Supabase Auth
    participant DB as Supabase RPCs

    UI->>OCR: POST screenshot and bearer token
    OCR->>Auth: Network-verify user token
    OCR->>DB: Verify Finance module access
    OCR->>OCR: Rate limit, capacity check, and image validation
    OCR->>DB: Begin or recover fenced intake
    OCR->>OCR: Tesseract, normalize, parse, and assess duplicate
    OCR->>DB: Finalize intake and candidate
    DB-->>UI: Review candidate or recovered terminal result
```

A newly processed direct upload creates a candidate and immediately attempts confirmation when it has a category and complete valid transaction fields. Incomplete, uncategorised, conflicting or duplicate results stay in Review. If the same image already has a terminal result, the service may recover that result without running OCR again.

### OCR service endpoints

| Method and path | Authentication | Purpose |
| --- | --- | --- |
| `GET /health` | None | Liveness check. Does not initialize Tesseract. |
| `POST /warm` | Supabase bearer token plus Finance access | Initializes or joins the shared Tesseract worker promise. |
| `POST /v1/finance/ocr` | Supabase bearer token plus Finance access | Processes one direct multipart screenshot. |
| `POST /v1/finance/queue/wake` | Server-only wake secret | Starts or joins the background share-queue drain and returns 202. |

### Image validation

The browser share flow and Render service both enforce the main image limits. Render is authoritative before OCR:

- PNG, JPEG, or WebP only.
- One direct file per request.
- Maximum 4 MB per image by default.
- Maximum dimension of 12,000 pixels per side.
- Maximum 25,000,000 total pixels.
- Declared MIME type must match magic bytes.
- Sharp must fully decode the image before Tesseract receives it.
- Filenames are normalized, stripped of control characters, and limited to 255 characters.

Render uses a single shared OCR slot to remain within its memory budget. A simultaneous direct request receives 503 with `Retry-After`. The queue claims work only after the slot is available.

### Text normalization

OCR text is normalized before parsing and hashing. The normalizer provides stable line content for:

- Field extraction.
- Rule matching.
- Source evidence.
- Exact normalized OCR-text duplicate detection.
- Review retry behavior.

The parser is pure TypeScript shared by the Next.js application and the OCR service. The Review queue's `Retry and add if complete` action reparses stored normalized OCR text using the user's current active sources, manual rules, algorithm 2/3 parser templates, and payees.

### Amount extraction

Amount candidates require two decimal places and may include RM, MYR, or comma separators. A candidate gains weight when its line contains terms such as amount, total, paid, payment, purchase, or transfer. Lines referring to balance, available balance, or limit are penalized so account balances are less likely to be selected as transaction amounts.

### Date extraction

The parser recognizes:

- `YYYY-MM-DD`, with slash and dot variants.
- Local day-month-year formats.
- Day plus English month name plus year.

The resulting date must form a real calendar date.

### Direction extraction

Income signals include received, credited, incoming, salary, cashback, and refund. Expense signals include paid, payment, purchase, debited, spent, merchant, and transfer-to wording. A matching rule may fill direction if it has not already been assigned by an earlier matching rule.

### Merchant and payee extraction

The parser treats the fields separately:

- `Merchant` or `Merchant name` labels populate merchant.
- `Payee`, `Recipient`, `Transfer recipient`, `Transfer to`, or `To` labels populate payee.
- One screenshot may populate both.
- Explicit merchant labeling remains merchant even if its value matches a saved payee.
- When no explicit party label is available, an exact normalized match against an active saved payee classifies that line as payee.
- Otherwise a conservative unlabeled party fallback may populate merchant.

Payee matching is exact against the normalized canonical name. There is no payee-alias learning in the current release.

### Source detection

Source aliases are normalized with NFKC, case folding, underscore replacement, punctuation removal, trimming, and whitespace collapse.

Source selection follows this order:

1. Match the source name and filename aliases against the uploaded filename.
2. If exactly one source matches the filename, select it as authoritative.
3. If multiple sources match the filename, leave source unresolved for review.
4. If the filename matches no source, match source names and OCR aliases against normalized OCR text.
5. Select an OCR-derived source only when exactly one source matches.
6. A matched rule may fill source only when existing source evidence is absent or compatible. It cannot override conflicting source evidence.

All filename, OCR, and rule evidence is stored as bounded source-detection signals on the intake item for later review and diagnosis.

### Transaction reference extraction

Reference extraction is label-aware. It recognizes qualified labels such as `Reference ID`, `Reference No`, `Ref ID`, and `Ref No`, as well as their less-specific forms.

The extractor:

- Excludes `Recipient Reference` from transaction-reference matching.
- Reads same-line values first, then up to two following non-empty lines.
- Stops at the next recognized field label.
- Accepts alphanumeric and hyphenated tokens from 5 to 200 characters that contain at least one digit.
- Prefers more-specific labels, shorter line distance, then the longer token.
- Returns null when equally ranked candidates remain ambiguous.

This ordering avoids treating copy-icon OCR artifacts as the actual transaction reference when a longer valid identifier is adjacent to the label.

### Recipient-reference extraction

The parser recognizes `Recipient Reference`, `Recipient Ref`, and qualified ID or number variants. It supports a value on the label line or within the next two lines, stopping at another recognized field.

Cleanup is deliberately conservative. It removes a small set of known leading copy-icon artifacts and ignores literal `Copy` or `Copied`, but preserves the remaining free-form text. The value is then prepended to Notes, separated from existing notes by one newline and never duplicated when the same line already exists.

### Rule matching

Active rules are evaluated deterministically by:

1. Lower numeric priority first.
2. Match type: exact phrase, merchant alias, keyword, then account hint.
3. Manual rules before learned rules.
4. Creation time.
5. Rule ID.

For each output field, the first matching assignment wins. A rule can assign source, category, direction, or merchant behavior depending on its configuration. Category-producing rules are preferred as the candidate's primary matched rule because guarded auto-confirmation requires a valid category rule.

Manual merchant-alias rules use merchant substring matching. Auto-created merchant rules require an exact normalized merchant match and must remain compatible with the inferred source and direction.

**Screenshot text rules** are created under Finance Settings → Rules → New rule. The screenshot must contain the required phrase and, if supplied, at least one additional marker. Matching ignores case and differences in whitespace. Set source can replace the detected source. Set merchant supplies the merchant name and clears any extracted payee. Saved screenshot rules can be edited or disabled in the same section.

To classify TnG rail receipts, use `Transaction Type Usage` as the required phrase and enter `Entry SP 20`, `Exit SP 20`, `Entry SP 40`, and `Exit SP 40` on separate marker lines. These service-provider prefixes allow new station names and distinguish the trips from parking receipts with the same usage label. Choose TnG Card, Transport, Rapid KL, and Expense for the results. These are account settings. Keep PayDirect Toll as its existing exact-phrase rule. Retry uses the latest settings for queued screenshots and may save complete transactions automatically.

When a screenshot rule sets a merchant, the parser reads entry and exit locations followed by their respective SP fields. Notes show the route in travel order alongside any recipient reference. Unknown or identical endpoints do not produce a route.

Turn on **Treat different references as separate transactions** when a screenshot rule sets a source and merchant that issue a distinct reference for each payment. For a matched screenshot, different references for that source and merchant skip the amount and date comparison. Equal references and identical screenshot evidence still count as duplicates. A missing reference keeps the standard comparison. Apply the forward reference-check migration before deploying the updated web app and OCR worker.

Apply the forward screenshot-rules migration before deploying the web app and Finance OCR worker. The new rule rows are skipped by older workers and notification processing. Existing rule rows require no data changes.

### Confidence calculation

Candidate confidence is additive and capped at 1.0:

| Evidence | Weight |
| --- | ---: |
| Amount | 0.35 |
| Transaction date | 0.20 |
| Merchant or payee | 0.15 |
| Direction | 0.10 |
| Source | 0.10 |
| Category | 0.05 |
| Matched rule | 0.05 |

Confidence is one auto-confirmation gate, not a probability guarantee.

## Duplicate detection

Duplicate detection compares a candidate only with the verified user's confirmed transactions. Currency must match. Missing values reduce certainty and never act as wildcards.

| Score | Outcome | Signals |
| ---: | --- | --- |
| 100 | Strong | Same normalized transaction reference and source. |
| 95 | Strong | Same normalized OCR-text hash. |
| 90 | Strong | Same amount, date, source, and normalized merchant. |
| 70 | Possible | Same amount, date, and normalized merchant. |
| 60 | Possible | Same amount and normalized merchant within one day. |
| 40 | Possible | Same amount and date. |

The best candidate is selected by score, then most recent transaction date, then stable transaction ID ordering.

Payee and recipient-reference text are intentionally excluded from existing strong duplicate semantics. Payee does not substitute for merchant, and recipient-reference text in Notes is not a duplicate key.

The application assessment is advisory. The confirmation RPC recomputes the duplicate result from committed rows under the per-user ledger lock using the final reviewed values.

- Any possible or strong match requires the user to explicitly allow the duplicate before manual confirmation.
- A strong match also requires an override reason.
- Automatic confirmation never overrides a duplicate.
- The user may instead link the candidate to the matched confirmed transaction, which does not create a ledger row. The review comparison preselects missing fields and requires explicit selection for conflicting values. Only selected fields are applied, atomically with duplicate resolution; stale transaction versions require a fresh review. See [companion evidence linking](ANDROID_COMPANION.md#linking-screenshot-details-to-a-notification-transaction) for provenance and rollout.

## Review workflow

The review queue shows pending candidates and failed intakes. A pending candidate supports:

- Editing all transaction fields.
- Creating a source while reviewing.
- Creating a category while reviewing.
- Re-running current parsing and rules against the stored normalized OCR text.
- Confirming into the ledger.
- Marking it as a duplicate.
- Rejecting it.

Confirmation uses `finance_confirm_candidate_v3`. In one database transaction it:

1. Locks candidate and intake state.
2. Supports safe replay of an already accepted candidate.
3. Validates active tenant-owned source and category records.
4. Recomputes duplicate status under the ledger lock.
5. Enforces manual or automatic duplicate policy.
6. Creates the confirmed screenshot transaction.
7. Resolves or creates the payee.
8. Records changed fields as correction evidence.
9. Links candidate to transaction.
10. Moves the intake to completed.
11. Records processing events.

Rejecting and marking duplicate are also atomic candidate and intake state transitions.

## Correction recording and learned rules

Review confirmation records differences between the original candidate and the confirmed values. Current correction evidence includes source, category, direction, amount, merchant, transaction date, currency, transaction reference, payee name, and notes. The context excerpt is limited to the first 1,000 characters of normalized or fallback OCR text.

Transaction edits also record payee-name changes. Corrections store the text payee name, not the opaque payee ID.

### Notification extraction patterns

Notification intake and Retry load stored starter and owner-specific extraction patterns before payee matching, manual rules, and duplicate checks. A single successful manual confirmation can learn bounded selectors for amount, direction, merchant/payee, explicit date, and reference. Categories and notes are excluded. This workflow is separate from screenshot parser learning and its scheduled promotion requirements.

Rules settings includes source-scoped notification patterns in a table with matching formats, extracted field placeholders, direction, evidence status, and enable/disable controls visible without expanding rows. The table scrolls horizontally on narrow screens. Review identifies learned fields and conflicts. The server-only confirmation wrapper commits learning atomically, preserves raw-text deletion, and excludes replay, failure, rejection, and duplicate linking. Editing or deleting the supporting transaction invalidates the affected pattern. See [notification learning and rollout](ANDROID_COMPANION.md#notification-extraction-learning).

### Screenshot suggestions from manual corrections

On upload, Android share and Retry, Finance looks for corrections from the same account, detected source and receipt format. Three distinct corrected screenshots per field can prefill the merchant or direction in Review. The merchant must appear on its own line below the same unique label. The original merchant and direction predictions and the amount sign must also match. An ambiguous merchant prevents both suggestions. Conflicting directions suppress direction alone.

Suggestions use current confirmed transactions and the parser learning cutoff. Deleting evidence, changing it or archiving the source affects the next lookup. Payees, transfers, splits, manual rules and conflicting receipt evidence are excluded. Switching sources in Review clears unchanged suggestions. Accepting them unchanged adds no teaching evidence.

Duplicate assessment sees the suggested values. Existing category memory can still supply a category. Screenshots with suggestions always require manual confirmation. The daily template job and its promotion requirements are unchanged.

Apply `20261219145554_finance_source_screenshot_learning.sql` before deploying the web app and OCR worker. The new service-only lookup reads eligible corrections immediately. No backfill or scheduled run is needed. Older databases leave screenshot parsing unchanged.

### Parser learning and retired legacy rules

The daily learning job continues to refresh algorithm 2 and 3 parser templates. Templates retain the existing source/receipt-format scopes, upload cutoff, shadow evidence, contradiction handling, and explicit promotion requirements. Algorithm 3 transforms consume recorded parser baselines; new baselines are captured after standard parsing and manual rules.

Legacy category/direction rules and reference transforms were retired by the forward migration `20260915172224_retire_legacy_finance_learning.sql`. Historical learned rows in `finance_rules` stay disabled, with database guards against new learned rules, reactivation and conversion into manual rules. The later October 8 cleanup removes the empty suggestion/reference tables and obsolete learner functions. The shared category memory below is a separate capability and does not reactivate this retired learner.

Rules settings omits the Rule library, including its retired legacy entries. Learning status, notification patterns, learned categories, and the New rule form remain available. Existing stored rules and their processing are unchanged. The suggestion endpoint, suggestion response field, payload mapper and unused suggestion/reference-rule types have been removed. Historical candidates, traces, baselines, corrections and confirmed transactions are retained. The existing 90-day learning-run retention still applies; new runs report zero legacy activity.

### Shared category memory

Category learning applies to merchants only. One deliberate category change in Review or a ledger edit can categorize the same merchant and direction across sources, screenshots and notifications. Matching uses NFKC, lowercasing and collapsed whitespace while preserving punctuation and word boundaries. Automatic confirmation, accepting an unchanged suggestion and unrelated edits add no evidence. Conflicting choices suspend assignment until the owner selects an override or removes the conflicting evidence. Disabled memories remain disabled.

In **Finance Settings → Rules → Payee mappings**, select a saved payee and choose expense and income categories independently. Changes save immediately. Select **No mapping** to clear a choice. Mappings use the owner's saved payee ID, so they survive renames. Confirming or editing a payment never teaches a payee category. Existing active explicit payee overrides continue to apply. Historical payee evidence stays stored and has no effect on assignment or the Learned categories list.

Existing manual rule categories take precedence. Payee transactions then use an active manual mapping. Without a mapping, only expense notifications default to Food. Finance creates Food on first use if absent and respects archived categories. Payees never inherit same-name merchant learning. Confirmed transactions stay unchanged. Use Retry on pending items to apply current settings.

Apply `20261219145610_finance_merchant_only_category_learning.sql` before deploying the updated web app. The server-only `/api/finance/payee-categories` endpoint lists active saved payees and sets or clears individual mappings under the Finance ledger lock. The `/api/finance/category-memories` endpoint manages merchant learning only. Automatic confirmation rechecks the current assignment and revision.

Run `npm run test:finance-categories:db` for the disposable PostgreSQL migration/integration suite. It is also part of `npm test` and requires no project credentials. It verifies cross-intake learning, conflict handling, saved-payee rename, manual precedence, edit/delete invalidation, default Food, automatic confirmation, stale/archived categories, tenant isolation and the existing notification/duplicate-link SQL regressions. Run `npx playwright test tests/browser/finance-category-memories.spec.ts tests/browser/finance-screenshot.spec.ts tests/browser/finance-notification-patterns.spec.ts tests/browser/finance-duplicate-link.spec.ts` for desktop/mobile interaction coverage. Hosted Cron/queue execution is represented by test metadata, and separate native PostgreSQL connections are required for concurrency acceptance.

Rollout requires the new forward migration plus compatible Next.js and Finance OCR releases. Verify the deployed predecessor functions match the guarded patch points, apply the version-aligned reviewed migration set using the [migration runbook](../supabase/README.md), then deploy both runtimes. No historical category backfill or transaction rewrite is performed. The screenshot confirmation behavior changes as soon as the migration is applied, including requests from compatible older OCR clients. Before rollback, account for the newer screenshot policy and category provenance; do not reinstate retired learned rows.

Implementation validation on 16 October 2026 passed 835 application tests, 402 OCR tests, 20 desktop/mobile browser checks, the disposable migration/category integration suite and five native PostgreSQL companion suites. Independent native PostgreSQL connections verified notification locking/replay and simultaneous screenshot confirmation with exactly one saved transaction and no automatic teaching evidence. Application lint, both type checks/builds and all four dependency audits passed. These checks used synthetic local data before the hosted rollout below.

Hosted schema rollout on 16 October 2026 applied `20261016072348_finance_category_memory.sql` and `20261016072458_index_finance_category_evidence_transaction.sql` to the connected IdeaDump project. The authenticated Supabase connector was used because the CLI had no saved sign-in. The original local category migration version had never been applied; its filename was aligned with the connector's recorded version without changing the SQL body or repairing any existing migration history. The separate forward index migration covers the evidence transaction/user foreign key identified by the live advisor. Both versions are recorded in the remote ledger, and the disposable migration suite passes with the aligned files.

Live rollback-only checks passed manual correction learning across intake types, categorized screenshot automatic confirmation at low parser confidence, duplicate rejection, expense-only payee Food defaults, notification automatic saving/raw-text cleanup and invalidation after deleting teaching evidence. Verification retained no synthetic rows. All 244 existing transactions and 283 candidates have identical before/after row digests; counts remain 288 intakes, 12 categories and three manual rules. The new tables have RLS, browser grants are revoked, and server-only invoker functions have empty search paths. No historical teaching evidence was backfilled.

The advisor's new missing-index finding is resolved. The two pre-existing security warnings remain: [pg_net in public](https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public) and [leaked-password protection disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). RLS-without-policies information for the two new tables is expected under the application's server-only access model; newly unused indexes remain normal before application traffic exercises them. Application and OCR deployment completion must be verified separately from this schema rollout and Git push.

See [the retirement rollout instructions](FINANCE_PARSER_LEARNING_ROLLOUT.md#legacy-learning-retirement) for migration order and validation.

## Automatic confirmation

**Retry and add if complete** in the Review queue header rechecks every pending notification and screenshot. When it finishes, a toast shows how many items were reviewed and how many were added. Complete items are added after the usual duplicate checks; incomplete items, possible duplicates, and failed retries stay in the queue.

New notifications and explicit notification Retry add a transaction automatically when amount, direction, merchant or payee, and date are valid and no database duplicate is found. Category and reference are optional. Missing/conflicting values, stale patterns and possible duplicates stay in Review. Automatic entries are excluded from notification learning; manual confirmation provides learning evidence. See [notification automatic transactions](ANDROID_COMPANION.md#automatic-notification-transactions).

Direct screenshot uploads, queued Android shares and explicit screenshot Retry may auto-confirm when all of the following are true:

- Candidate status is pending.
- Duplicate outcome is none.
- Active owned source/category, valid expense/income direction, positive exact amount, merchant or payee, and a valid non-future transaction date are present.
- The category is current. Learned memory revisions and manual rule provenance are rechecked under the ledger lock. A category learned from either intake type can authorize confirmation; confidence and strong-rule checks are not required.
- Receipt field conflicts are absent.
- The database's final duplicate recheck still returns none.

If any gate fails, the result goes to Finance Review.

## Android PWA share flow

The share target is supported by the installed Android PWA. iPhone and iPad users use the Finance screenshot upload because the project does not include a native iOS Share Extension.

```mermaid
sequenceDiagram
    participant Android as Android share sheet
    participant SW as Service worker
    participant UI as Protected Finance UI
    participant API as Next.js share APIs
    participant Storage as Private Storage
    participant Queue as PGMQ
    participant OCR as Render queue consumer

    Android->>SW: Share up to 10 images
    SW->>UI: Typed claim and payload messages
    UI->>API: Prepare batch metadata
    API-->>UI: Signed upload tokens
    UI->>Storage: Upload validated images
    UI->>API: Commit verified batch
    API->>API: Assign the next position for this account
    opt First unfinished batch and no direct upload
        API->>Queue: Enqueue one item per image
    end
    API->>OCR: Best-effort wake request
    API-->>UI: 202 safe_to_close
    OCR->>Queue: Claim after OCR slot is available
    OCR->>Storage: Download authoritative private object
    OCR->>OCR: Validate and process
    OCR->>Queue: Save the outcome and dispatch the next batch after the final image
    OCR->>Storage: Delete and verify temporary objects
```

### Browser-side batch limits

- Maximum 10 files.
- Maximum 4 MB per file.
- Maximum 40 MB per batch.
- PNG, JPEG, and WebP only.
- MIME signature and image dimensions are validated before upload.

These limits and the per-image review and removal controls apply to both Android shares and multi-image selections in the Screenshot picker. Removing images until one remains keeps that selection in the background batch flow. Removing all images returns to the Screenshot picker. An incoming Android share takes priority over an unsubmitted picker selection.

The service worker and Finance UI communicate through the shared protocol in [`lib/finance/share/protocol.ts`](../lib/finance/share/protocol.ts). Message types cover ready, claim, payload, acknowledgement, missing payload, and error. Runtime parsers reject malformed messages.

The receiver prefers attachments in `finance_images`. If that field contains no files, it recovers actual file entries from other multipart fields. It never converts shared text or `content://` links into files or fetches them. Recovered files still pass the existing type, signature, size and dimension validation before upload. Both ready and claim messages return the same error for a failed handoff, rather than delivering an empty file list.

The manifest accepts `image/*` as well as explicit PNG/JPEG/WebP types and extensions so Android image providers using generic labels can reach the receiver. This does not add supported OCR formats: Finance still requires PNG, JPEG or WebP signatures, successful decoding and existing size/dimension limits. Empty, `image/*` and `application/octet-stream` labels are resolved from those signatures; `image/jpg` and `image/x-png` aliases must match JPEG and PNG bytes respectively. Other explicit types and mismatched declarations remain invalid. Both the upload reservation and Storage upload use the validated canonical MIME type, with the original bytes, filename and modification time preserved.

This manifest compatibility change requires the installed Android app's manifest to update as well as the web deployment. A page refresh updates the worker but does not prove the installed share filter has updated. Verify with a new share on the affected phone. Chrome can also omit files when the Android provider supplies no MIME type or filename; accepting generic image types cannot fix missing native metadata. See [Chrome 153 file handoff](https://chromium.googlesource.com/chromium/src/+/refs/tags/153.0.8010.37/chrome/android/java/src/org/chromium/chrome/browser/webapps/WebApkShareTargetUtil.java) and [MIME matching](https://chromium.googlesource.com/chromium/src/+/refs/tags/153.0.8010.37/net/android/java/src/org/chromium/net/MimeTypeFilter.java).

Share failures show a fixed support code without exposing filenames or shared text: `SHARE_EMPTY` means the parsed form had no entries, `SHARE_TEXT_ONLY` means it contained only strings, and `SHARE_UNREADABLE` means parsing failed. These failures precede batch creation and OCR. If a phone still fails after deployment, record the code and Chrome version; an empty incoming request cannot be repaired by OCR or by scanning alternative fields. Direct image upload remains the fallback. Deploy the application with the regenerated `public/sw.js`; no database or OCR-service deployment is needed for this receiver change. Desktop handoff tests do not establish success on Android's native share path.

### Durable batch behavior

- Preparing a batch reserves tenant-owned private Storage paths and signed upload tokens.
- Committing verifies uploaded objects before creating durable queue work.
- Commit returns HTTP 202 with `safe_to_close: true`. The user may leave after this response.
- Each account processes batches in verified commit order. Preparing another upload leaves all earlier reservations and batches intact. Only the first unfinished batch sends messages to PGMQ. An abandoned reservation never delays the queue.
- The picker stays available while OCR runs. Each batch shows progress and counts of added transactions, items awaiting review, duplicates and failures. Reopening Add restores the list. The last outcome clears all progress, even when items still need review.
- Direct OCR and batch commits use the same account lock. A direct upload that finds existing work returns `409 finance_queue_active` before starting OCR. Only that response authorizes the browser to send the same selection to the queue automatically. A failed commit response can be retried with its original reservation and batch IDs.
- Each queue item has a processing lease and fenced attempt ID.
- A recoverable first failure can retry immediately. The maximum is two attempts.
- Exact image duplicates skip OCR.
- Terminal item states are auto-confirmed, review required, duplicate, or failed.
- When all items are terminal, Render deletes and verifies the temporary Storage objects before removing transient batch state.
- Failed cleanup remains recoverable on a later queue wake.

Apply `20261219145624_finance_screenshot_fifo.sql` before deploying the OCR service and then the web application. The migration adopts any existing active batch without sending its messages again. The new `finance-share-lease-recovery` job runs every two minutes. It releases abandoned direct uploads after ten minutes and removes commit receipts two hours after completion once their summaries have cleared. Receipts contain identifiers and timing information. Temporary images follow the existing cleanup schedule.

The share wake request is an optimization. Durable queue and database state remain authoritative if the wake call fails or the Render service restarts.

## Data states

### Intake state

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> processing
    processing --> review
    processing --> completed
    processing --> duplicate
    processing --> failed
    review --> completed
    review --> duplicate
    review --> rejected
    failed --> processing: eligible retry
```

### Candidate state

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> accepted
    pending --> duplicate
    pending --> rejected
```

### Share item state

Share batch items move from queued to processing and then to one terminal state: auto-confirmed, review required, duplicate, or failed. Batch state moves through queued, processing, and cleaning up before transient batch records are removed.

## Database model

### Public Finance tables

| Table | Purpose |
| --- | --- |
| `dim_finance_sources` | User-owned transaction sources and OCR aliases. |
| `dim_finance_categories` | Shared user-owned categories with normalized name uniqueness and archive state. |
| `dim_finance_payees` | Canonical user-owned payees with normalized uniqueness and archive state. |
| `finance_transactions` | Confirmed ledger rows and manual or screenshot lineage. |
| `finance_intake_items` | OCR intake lifecycle, hashes, text, source evidence, leases, and failures. |
| `finance_candidate_transactions` | Parsed review candidates, confidence, rules, and duplicate assessment. |
| `finance_rules` | Manual matching rules and disabled historical learned rules. |
| `finance_learning_runs` | Privacy-safe business outcomes for scheduled learning refreshes. |
| `finance_learning_run_user_summaries` | User-scoped learning counts used by Finance settings. |
| `finance_parser_templates` | Versioned bounded OCR parser-template definitions for later phases. |
| `finance_template_evidence` | Tenant-safe evidence relationships without duplicated OCR or correction values. |
| `finance_corrections` | Original and corrected field values tied to review or transaction lineage. |
| `finance_processing_events` | Safe processing and state-transition audit events. |

The empty legacy `finance_rule_suggestions` and `finance_field_learning_rules` tables were removed in the October 8, 2026 forward cleanup migration. Their acceptance RPC and obsolete phase-one, phase-two and legacy refresh helpers were dropped, with no replacement stubs. Source/category deletion, the learning summary and the remaining manual-rule guard no longer query either table. The summary keeps `active_reference_rules: 0` for existing clients; historical learning-run counts, correction payloads and parser baselines remain intact.

Verify cleanup upgrades with `supabase/tests/finance_legacy_cleanup_upgrade.test.sql` on an isolated schema after retirement but before cleanup. Run the current parser suites after applying cleanup. The original retirement upgrade fixture still runs on its original predecessor.

Cleanup validation (October 8, 2026): the original retirement upgrade, cleanup upgrade, nonempty-table refusal/rollback and nine parser/receipt SQL suites passed. Application validation passed lint, TypeScript, production build, service-worker checks, 742 unit tests and the Inventory database suite. OCR validation passed TypeScript, production build and 402 tests (171 optional cases skipped). Live checks found both tables and all four obsolete functions absent, zero function/view/cron callers, unchanged permissions for retained functions and no new advisor findings. Full/production audits retain existing Next.js and Sharp high-severity findings. The additional local guarded-receipt suite fails its Unicode-length assertion on both the original predecessor and cleanup fixtures; cleanup does not alter that helper.

### Private transient tables

The `finance_private` schema owns share upload reservations, reservation items, batches, and batch items. They are server-only and are removed after verified terminal cleanup. PGMQ owns the `finance_share_ocr` durable queue.

### Important integrity rules

- Canonical source, category, and payee names are tenant-safe.
- Payees have one normalized name per user.
- Source and category relationships use user-aware ownership constraints.
- A screenshot intake can produce at most one candidate and one confirmed transaction.
- A manual idempotency key is unique per user when present.
- Reference, date, source, category, payee, and OCR-hash access paths are indexed for their workflows.
- Candidate payloads and transaction text fields have database constraints matching application limits.
- Current transaction mutation RPCs are `finance_create_manual_transaction_v2`, `finance_confirm_candidate_v3`, and `finance_update_transaction_v3`.

## Server-rendered Finance reads

- `/finance?month=YYYY-MM` authenticates the user and calls the Finance dashboard service during the server render.
- `/finance/transactions` parses its URL filters and loads the tenant-scoped ledger during the server render.
- `/finance/review` loads pending candidates and failed intake summaries during the server render. A valid `candidate` query selects the initial review item.
- The browser receives the minimal `FinanceDashboardSummary` in the React Server Component payload, without a follow-up dashboard API request.
- The transaction ledger and review queue receive their existing browser-safe view contracts through the React Server Component payload, without follow-up GET requests.
- Month changes update the URL and request a fresh server-rendered payload. The selected month defaults to the current month in `Asia/Kuala_Lumpur`.
- Edit and Split links carry the active ledger filters. Back, Cancel and successful saves return to that filtered ledger. The search box matches rows locally and keeps the text in the URL using `search` so it survives navigation.
- Transaction filter changes request a fresh server-rendered payload. Mutation endpoints remain client-called so edits, deletes, confirmations, retries, and rejections stay interactive.
- Recharts and dashboard navigation remain client-side for responsive sizing, keyboard interaction, and filtered transaction links.
- Clicking a category in the dashboard chart or list opens the transaction ledger with that category (or Uncategorised) and inclusive first/last-day filters for the displayed month. A selected dashboard day does not narrow category navigation to that day; historical months and leap-year boundaries use their own full calendar month.
- Finance page data is tenant-scoped and dynamically rendered. It is not persisted in a cross-request cache.

## Next.js API surface

All Finance API handlers are dynamic and return JSON.

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/finance/reference-data` | GET | Active source and category options with only `id` and `name`. |
| `/api/finance/transactions` | POST, PUT, DELETE | Manual create, edit, and delete mutations. Ledger reads are server-rendered. |
| `/api/finance/review` | POST | Confirm, retry, duplicate, and reject mutations. Queue reads are server-rendered. |
| `/api/finance/sources` | GET, POST, PATCH or PUT, DELETE | Source library management. |
| `/api/finance/categories` | GET, POST, PUT or PATCH, DELETE | Category library management. |
| `/api/finance/notification-patterns` | GET, PATCH | Owner-scoped notification patterns for an active source; inspect structural definitions and toggle with revision checks. |
| `/api/finance/rules` | GET, POST, PUT, DELETE | Rule library management. GET also returns an empty suggestions array and the safe learning summary so Settings needs one read. |
| `/api/finance/share-batches/prepare` | POST | Reserve a batch and return signed upload details. |
| `/api/finance/share-batches/commit` | POST | Verify uploads, queue them, and return 202. |
| `/api/finance/share-batches/active` | GET | Return the ordered `batches` list and the first unfinished batch in `data` for older clients. |
| `/api/finance/upload` | POST | Retired. Returns 410 because direct OCR is handled by Render. |

### Browser payload policy

- Browser responses expose view contracts instead of database rows. Tenant IDs, persistence lineage, idempotency keys, internal statuses, and unused timestamps are omitted.
- Ledger rows include only editable and displayed transaction fields plus minimal source, category, and payee relations.
- Review queue rows include the candidate payload, duplicate display fields, and only the OCR text needed by the review page. Failed intake rows contain only displayed failure fields.
- Share-batch polling omits processing lineage, attempts, failure metadata, and timestamps that are not displayed.
- Direct OCR returns the candidate ID, optional transaction ID, auto-confirmation state, and recovery state. Full intake, candidate, and transaction records remain server-side.

### Transaction GET filters

| Query parameter | Behavior |
| --- | --- |
| `status` | Uses a valid Finance status, otherwise defaults to `confirmed`. |
| `source_id` | Filters to one valid source UUID. |
| `q` | Up to 100 characters after unsafe PostgREST filter punctuation is removed. |
| `category_id` | Filters to one valid category UUID. |
| `uncategorised=true` | Filters to null category. Cannot be combined with `category_id`. |
| `date` | Filters to one exact `YYYY-MM-DD` date. |

## Data retention and cleanup

### Direct screenshot upload

- Image bytes remain in browser, request, and OCR process memory only.
- The service does not persist direct image bytes to Storage.
- The image hash, OCR output, parser result, and processing lineage are persisted in Finance tables.
- The add form shows a large, uncropped image preview. Submitting opens one dialog for upload, reading, preparation, errors and the saved result; retry retains the selected file.
- The dialog tells the user they may leave only after the server returns a saved candidate or transaction. A candidate can remain pending review. Continue closes the dialog and opens that candidate in Review, or the transactions page for an already confirmed result. No automatic redirect occurs before Continue.

### Android share batch

- Image bytes are uploaded to the private `finance-share-batches` Storage bucket.
- Signed upload tokens authorize only reserved paths.
- Render downloads only the authoritative path returned by the queue claim RPC.
- Temporary objects and private transient batch records are removed after all items reach terminal state and Storage deletion is verified.
- OCR intake and candidate or transaction lineage remain in public Finance tables.

### Logs

Render logs may contain request IDs, safe failure stage and code, intake and transient identifiers, duration, attempt number, and recovery state. They must not contain screenshots, Storage paths, signed URLs, access tokens, secret keys, or OCR text.

## Environment and deployment

### Required web environment

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public browser authentication key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted Next.js server access to application tables and RPCs. |
| `APP_ORIGIN` | Trusted deployed web origin used by application and authentication flows. |
| `NEXT_PUBLIC_FINANCE_OCR_URL` | Public Render OCR origin with no trailing slash. |
| `FINANCE_QUEUE_WAKE_SECRET` | Server-only secret used to wake Render's queue consumer. |

### Required OCR environment

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_PUBLISHABLE_KEY` | Used only for `auth.getUser(accessToken)`. |
| `SUPABASE_SECRET_KEY` | Used only after verified authentication and Finance authorization. |
| `ALLOWED_ORIGINS` | Explicit comma-separated browser origins. Wildcards are rejected. |
| `FINANCE_QUEUE_WAKE_SECRET` | Must match the web value and contain at least 32 bytes. |
| `FINANCE_SHARE_BUCKET` | Must be `finance-share-batches`. |
| `FINANCE_SHARE_QUEUE` | Must be `finance_share_ocr`. |

Operational limits are configured through `MAX_IMAGE_BYTES`, `MAX_REQUEST_BYTES`, `MAX_IMAGE_DIMENSION`, `MAX_IMAGE_PIXELS`, `PROCESSING_VERSION`, `INTAKE_LEASE_SECONDS`, `FINANCE_QUEUE_VISIBILITY_SECONDS`, OCR and warm rate limits, and busy retry delay. The queue visibility window must be at least 30 seconds longer than the intake lease.

### Deployment topology

- Web application: Vercel, Node.js 22.22.x.
- OCR service: Render Singapore region, Node.js 22.22.x.
- Database, Auth, Storage, Queue, and Cron: Supabase.
- Health endpoint: Render `/health`.

The Render service uses the repository root as build context because its bundle imports pure Finance parser and type modules from the main application. Do not configure a Render `rootDir` that excludes those files.

### Database rollout rule

Apply only unapplied forward migrations from [`supabase/migrations/`](../supabase/migrations/). Do not edit an applied migration or replay the reviewed baseline over an existing project. When an application or OCR change requires a new RPC signature, deploy the compatible database migration before the caller that requires it.

## Testing and validation

Use Node.js 22.22.0 for both runtimes.

### Web application

```powershell
npm ci
npm audit
npm audit --omit=dev
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Focused Finance commands:

```powershell
npm run test:finance-security
npm run test:finance-validation
npm run test:finance-payees
npm run test:finance-idempotency
npm run test:finance-ordering
npm run test:finance-share
```

The full suite also includes dashboard-to-ledger filters, tenant-scoped repository filters, settings section routing, API contracts, authentication boundaries, and service-worker lifecycle behavior.

When the share protocol or worker changes:

```powershell
npm run build:service-worker
npm run check:service-worker
```

### OCR service

Run from [`services/finance-ocr/`](../services/finance-ocr/):

```powershell
npm ci
npm audit
npm audit --omit=dev
npm run typecheck
npm test
npm run build
npm start
```

Then verify:

```text
GET /health -> { "status": "ok" }
```

OCR tests cover authentication, CORS, rate limiting, capacity, image validation, source detection, parsing, reference extraction, payees, duplicate handling, fenced intake recovery, queue retries, auto-confirmation gates, and cleanup.

### Database verification

For a production-readiness check:

1. Compare local and remote migration history.
2. Confirm every forward Finance migration is applied exactly once.
3. Run Supabase security and performance advisors.
4. Verify browser roles cannot query Finance tables directly.
5. Verify service-only RPC execute grants and private Storage policies.
6. Exercise manual create, review confirmation replay, payee reuse, edit, delete, direct OCR, and share-batch cleanup against the target environment.

## Safe extension guide

### Adding or changing a transaction field

Review every affected layer:

1. Domain types in [`lib/types.ts`](../lib/types.ts).
2. Shared validation limits and field errors.
3. Server request schemas.
4. Manual, review, and edit forms.
5. Browser API payloads and error handling.
6. Service and repository parameters.
7. A new forward migration and versioned atomic RPC if persistence changes.
8. OCR candidate payload and parser when the field is extractable.
9. Correction recording and learning policy.
10. Search, display, duplicate semantics, and dashboard impact.
11. Root and OCR contract tests.

Do not silently add a field to duplicate matching or automatic confirmation. Those are product and data-integrity decisions that require explicit policy and tests.

### Changing OCR parsing

- Keep parsing functions pure and deterministic.
- Add representative OCR fixtures before widening regular expressions.
- Preserve filename-first source authority and ambiguity guards.
- Do not let Recipient Reference become the transaction reference.
- Avoid aggressive cleanup that can destroy free-form references.
- Re-run duplicate and auto-confirmation tests because parsed values affect both.
- Verify `Retry and add if complete` produces the same behavior as newly processed OCR for the same stored text and context.

### Changing share behavior

- Edit [`service-worker/sw.ts`](../service-worker/sw.ts), never `public/sw.js` directly.
- Update the shared message protocol before changing either endpoint.
- Regenerate and verify the worker artifact.
- Preserve per-tab ownership, acknowledgement, expiry, unauthorized rejection, and navigation disposal behavior.
- Keep upload authorization, object verification, queue commit, terminal result, and cleanup as separate durable phases.

### Changing database behavior

- Add a forward migration.
- Preserve explicit `user_id` ownership checks even inside service-role code.
- Use atomic RPCs for multi-record state changes.
- Preserve idempotent replay and stable lock ordering.
- Revoke default function execution before granting only the required trusted role.
- Add indexes for new foreign keys and production query paths.

## Current limitations and technical debt

### Product limitations

- MYR is the only supported currency.
- There is no bank-feed integration or automated statement import.
- There is no standalone payee-management page.
- Saved-payee classification uses exact normalized canonical names only.
- Payee aliases are not learned.
- Recipient references are stored as Notes and cannot be filtered as an independent semantic field.
- Direct uploads always require review unless recovering an existing terminal result.
- The free Render deployment uses one OCR slot, so concurrent direct requests can receive a retryable busy response.
- Stored OCR text currently has no automatic retention or redaction schedule after confirmation.

### Architecture debt

The repository architecture review tracks these relevant items:

- OCR has no lint command, so the CI validation gate is not yet fully symmetric with the web application.
- Root TypeScript still enables `allowJs`.
- Finance types remain inside the large cross-domain [`lib/types.ts`](../lib/types.ts) file.
- Supabase clients are not parameterized by one reviewed generated `Database` type.
- API error and pagination contracts are not standardized across every repository module.
- Focused service-layer tests remain uneven.
- The Finance review page remains a large stateful client component.
- Several Finance pages still load initial data on the client.
- The OCR package imports shared code through aliases that point to the application root instead of depending on an explicit shared Finance package.

See [`ARCHITECTURE_CLEAN_CODE_REVIEW.md`](./ARCHITECTURE_CLEAN_CODE_REVIEW.md) for repository-wide priorities and completion gates.

## Key implementation references

- Finance authorization and route helpers: [`lib/finance/core/auth.ts`](../lib/finance/core/auth.ts)
- Mutation request security: [`lib/finance/core/requestSecurity.ts`](../lib/finance/core/requestSecurity.ts)
- Shared validation: [`lib/finance/core/values.ts`](../lib/finance/core/values.ts)
- Request parsing: [`lib/finance/core/schemas.ts`](../lib/finance/core/schemas.ts)
- Business workflows: [`lib/finance/core/service.ts`](../lib/finance/core/service.ts)
- Tenant-scoped persistence: [`lib/finance/core/repository.ts`](../lib/finance/core/repository.ts)
- Module reference-data provider: [`app/finance/_components/FinanceReferenceDataProvider.tsx`](../app/finance/_components/FinanceReferenceDataProvider.tsx)
- OCR parser: [`lib/finance/ocr/parser.ts`](../lib/finance/ocr/parser.ts)
- Source detection: [`lib/finance/ocr/sourceDetection.ts`](../lib/finance/ocr/sourceDetection.ts)
- Transaction reference extraction: [`lib/finance/ocr/reference.ts`](../lib/finance/ocr/reference.ts)
- Recipient-reference handling: [`lib/finance/ocr/recipientReference.ts`](../lib/finance/ocr/recipientReference.ts)
- Legacy reference transforms: removed with their empty table; historical correction payloads and learning-run counts remain available.
- Duplicate policy: [`lib/finance/transactions/duplicates.ts`](../lib/finance/transactions/duplicates.ts)
- Payee form classification: [`lib/finance/transactions/payeeClassification.ts`](../lib/finance/transactions/payeeClassification.ts)
- Dashboard aggregation: [`lib/finance/dashboard.ts`](../lib/finance/dashboard.ts)
- Share protocol: [`lib/finance/share/protocol.ts`](../lib/finance/share/protocol.ts)
- OCR HTTP server: [`services/finance-ocr/src/app.ts`](../services/finance-ocr/src/app.ts)
- OCR processing pipeline: [`services/finance-ocr/src/processor.ts`](../services/finance-ocr/src/processor.ts)
- Share queue consumer: [`services/finance-ocr/src/queueConsumer.ts`](../services/finance-ocr/src/queueConsumer.ts)
- OCR operations: [`services/finance-ocr/README.md`](../services/finance-ocr/README.md)
- Current recipient-reference and mutation migration: [`supabase/migrations/20260813034905_merge_recipient_reference_into_notes.sql`](../supabase/migrations/20260813034905_merge_recipient_reference_into_notes.sql)

## Notification pattern storage, October 8, 2026

Manual notification confirmation saves reusable definitions directly into `finance_notification_patterns` in the same transaction as confirmation and raw-text deletion. The separate `finance_notification_learning_reviews` audit table and its writer were removed. Existing patterns, supporting transactions, disabled overrides, source/package ownership and evidence invalidation remain. The existing confirmation RPC signature is preserved for deployed clients.

Owners can also create extraction rules directly through `finance_create_notification_pattern_v1`. A whole-body pattern with an amount can specify `fixed_merchant` and an optional owned, active `category_id`. Only manual overrides can supply these values. Notification learning never generates them. The extraction trace records the rule revision for the locked confirmation check. See [notification configuration](ANDROID_COMPANION.md).

## Transaction tags

Transactions retain one category and may have up to 50 optional tags. Use categories for spending types and tags for trips/events. Finance settings includes a Tags library with create, rename, archive and restore actions. Names are trimmed, limited to 120 characters and unique per owner without case sensitivity. Archived tags retain historical assignments and remain filterable; they cannot be newly assigned until restored.

Category and tag dropdowns share the same controls. Create new tags in Finance Settings. In a tag picker, type the first letters of a name to jump to a tag. Repeated letters cycle through matches and the prefix resets after one second. Arrow keys and Home/End move focus. Enter or Space toggles a tag. The picker stays open for multiple selections. Escape returns focus to the trigger. Tab moves to the next field. Touch users can scroll the list without opening the phone keyboard.

On Transactions, **Filter tags** sits beside Search, Period, Source, Category and Type on wide screens. On phones, open **Filters** first. Choose **Include** (default) or **Exclude** inside the picker. Shift+Tab from the list reaches the matching controls. Switching modes preserves selected tags. The closed picker shows the mode and count, such as **Exclude · 1**. Clear the tag filter from the active filters or deselect the last tag to reset matching to Include and keep the other filters.

Ledger rows show tag chips. Use the individual transaction editor to change assignments. Imports normally start untagged. Confirmed imports with a valid foreign amount can receive a travel tag automatically. Tag edits do not teach category memory.

`GET/POST/PUT /api/finance/tags` lists, creates and updates owned tags. These session-only routes use the existing Finance mutation guards. Transaction POST/PUT accepts optional `tag_ids`: omitted preserves existing tags on updates, while `[]` clears them. Creation replay compares canonical tag selections, and financial/tag writes share one database transaction.

Transaction ledger URLs support comma-separated `tag_ids` UUIDs plus `tag_mode=include|exclude`. Inclusion matches any selected tag; exclusion removes any match and keeps untagged transactions. Tags combine with other ledger filters before pagination, and a transaction with several matching tags counts once. The main Finance dashboard has no tag filter and ignores legacy tag query parameters; month/day navigation and category/recent drill-down links do not carry them. Budgets continue to use their own saved filters and frozen totals.

The additive tag migration introduces server-only, RLS-enabled `dim_finance_tags` and `finance_transaction_tags`, owner-matched foreign keys, version-compatible save wrappers and indexed EXISTS-based filtering. Apply only the reviewed migration using the Supabase runbook, deploy the compatible app, then run any separately reviewed account data cleanup. Do not publish personal cleanup rows in migrations or automatically reclassify new uncategorised records.

Validation: `npm run test:finance-tags:db`, `npx vitest run tests/finance-tags.test.tsx`, and `npx playwright test tests/browser/finance-tags.spec.ts tests/browser/finance-calendar.spec.ts tests/browser/finance-dashboard-budgets.spec.ts tests/browser/finance-transaction-rows.spec.ts`, followed by repository-required checks.


## Foreign currency and travel tags

Add and Edit show **Foreign currency** and **Foreign amount** when a selected tag starts with `Travel -`, ignoring case. Review shows the fields when the screenshot or notification payload contains a foreign currency or amount, allowing corrections to partial extraction. Clearing both values keeps the fields visible for that review. Removing or renaming a tag does not erase existing foreign details. Clear both fields while visible to remove the pair.

A newly confirmed import with a foreign pair receives the owner's newest unarchived travel tag by creation time. Archive a finished trip to stop future automatic assignments. Replay and duplicate linking preserve existing tags and foreign details. The transaction editor shows the foreign amount and effective MYR exchange rate. Ledger rows, reports, budgets, and duplicate checks use the MYR charge.

Transaction and review confirmation requests accept optional `foreign_currency` and `foreign_amount` together. The amount is a positive decimal with up to four places; the code must be a supported currency other than MYR. The app sends the decimal as text to preserve precision. Omitting the pair in an edit preserves it, and two nulls clear it. New writes use existing Finance authorization and ledger locking.

Apply `20261113084805_finance_foreign_currency.sql` before releasing the web app. It adds nullable columns without backfilling rows, extends the existing RPCs compatibly, and seeds the Ryt foreign card pattern. Use synthetic owners for migration verification and run the Finance tag, budget, notification and browser regressions.


## Internal transfers

A transfer links an outgoing expense and an incoming credit between two of your accounts. Both stay visible in Transactions. Only linked entries are excluded from income, expenses, charts, ledger group totals and budgets. The **Internal Transfer** category alone has no effect on totals.

In the transaction editor, choose **Link as internal transfer**. Select an opposite entry with the same MYR amount from another active account within one ledger day. Review both entries and choose **Link both entries**. A successful link sets both categories to **Internal Transfer**. Finance creates this category for the owner if missing or restores it if archived. The migration also categorizes both entries of existing linked pairs once. It leaves unlinked history and frozen budget cycles unchanged.

Use **Save rule for future transfers** to remember the two accounts and their exact sender or recipient identities. Manage these rules under **Finance settings → Transfers**. Disabling or deleting a rule leaves completed transfers intact.

- A screenshot matching one side of an active rule by account, direction and normalized merchant or payee gets **Internal Transfer** immediately, ahead of ordinary merchant category suggestions. Normal confirmation and duplicate checks still apply. A confirmed entry counts toward totals until the pair is linked.
- Automatic linking requires both entries to arrive after the rule was saved, match its two sides, have equal MYR amounts and have exactly one eligible counterpart in each direction. Ambiguous matches stay in Review. Manual entries require manual linking.
- Two screenshots or a screenshot and an Android notification must share a transaction date, regardless of upload order or delay. Reference numbers may differ. Two Android notifications must be posted within ten minutes of each other, even across midnight.

The ledger shows the saved category beside the account. Open the transaction editor to see both accounts and the direction of the transfer. You can edit categories, notes and tags while linked. Save any edits before linking or unlinking because the editor reloads the saved transaction. Retrying a link keeps any category changes. Unlink before deleting an entry or changing its amount, direction, account, date, merchant, payee, reference or foreign details. **Unlink transfer** keeps the current categories, returns both entries to ordinary accounting and prevents the same pair from linking again automatically.

The `direction=transfer` ledger filter selects linked entries. `direction=income` and `direction=expense` exclude transfers, while the default ledger retains both movements. The additive transaction response fields are `transfer_id` and `transfer` (pair ID, creation version, transaction member IDs and the two named sources); existing direction values remain unchanged.

Browser-session APIs use the existing Finance authorization and mutation protections:

- `GET /api/finance/transfers?kind=candidate|transaction&id=<uuid>` returns the saved entry and eligible counterpart previews, including each entry's `kind`, `id` and `version`.
- `POST /api/finance/transfers` accepts `{ first: { kind, id, version }, second: { kind, id, version }, save_rule: boolean }`. It atomically confirms pending entries, performs locked duplicate checks, links both rows, clears category evidence and deletes notification text. It returns the transfer identity and resolved candidate IDs. Pending entries use their saved values and are not screenshot/notification learning examples.
- `DELETE /api/finance/transfers` accepts `{ id, version }`, where `version` is the transfer's `created_at` returned in transaction metadata.
- `GET /api/finance/transfers/rules` lists rules; `PUT` accepts `{ id, version, is_active }` and `DELETE` accepts `{ id, version }`, using each rule's `updated_at` version.

Apply `20261219151139_finance_transfer_category_screenshots.sql` after the existing Finance migrations and before deploying the updated transfer prompts. It updates the shared database functions used by screenshot uploads and Android notifications. No new environment variables or client releases are required for automatic pairing. Do not replay the one-time category backfill after users have made manual edits. Run `npm run test:finance-transfers:db` (also part of `npm test`), the transfer API/accounting tests and desktop/mobile transfer browser suite. Browser tests can use `BROWSER_TEST_PORT` when port 4179 is already occupied.


Rollout verification on 19 November 2026: the connected Supabase project records `20261119044123_finance_internal_transfers.sql`. The connector assigned that version, and the previously unapplied local filename was aligned without changing its SQL body. A rollback-only hosted smoke test verified two-entry linking, replay, saved rules, source-specific budget exclusion, frozen history, unlinking, deletion guards and server-only permissions. The synthetic owner was absent afterward, and no historical pairs or rules were created. Security advisor findings were unchanged; the existing five unrelated unindexed foreign keys were unchanged. Application and OCR deployment is still required to expose the new interface and align advisory duplicate checks.


## Incoming share recovery

The service worker normally intercepts the Android image-share POST at `/share-target/finance` and keeps the files in its bounded, temporary handoff. If the POST reaches the web server instead, middleware returns a private, non-cacheable **303** redirect to `/finance/add?finance_share_error=not_ready`, without reading or storing the multipart body. Authentication still applies to the following GET. A 307 here would forward the image POST to the login page and can produce a Next.js 500 response.

The existing global Finance rejection bridge consumes the recovery marker on the login or app screen and shows sign-in, access or reshare instructions without requiring a working service worker. No transaction or upload is created by the fallback. PWA registration starts when the root component mounts instead of waiting for the window load event, reducing the early-share race. The successful worker-controlled file path, upload validation and Finance authorization remain in force. Regression coverage lives in `tests/auth-boundaries.test.ts`, `tests/finance-share-target.test.tsx` and `tests/pwa-register.test.tsx`, alongside the existing share worker and browser suites.


## Editing split transactions

Split a confirmed payment into two to ten allocations. Each allocation needs at least one sen, so a five-sen payment can have up to five allocations. Apply `20261207031927_finance_split_part_limit.sql` before releasing the application change.

Split allocations use the same compact ledger, dashboard and budget row presentation as regular transactions. Allocation notes and split labels are shown inside editing, keeping row height consistent. Edit or double-click on any allocation opens `/finance/transactions/edit?id=<original-payment-id>`. The normal transaction form shows the original payment, including its reference, plus a separate Split payments section with each allocation's amount, category, notes and tags. Changing the original amount requires balancing the allocation amounts before Save changes is enabled. Manage split retains the existing dedicated removal/restore flow.

`finance_get_split_transaction_edit` loads the original form and allocation version in one database snapshot. The server-only `finance_update_split_transaction` takes the per-owner ledger lock, rejects stale or removed splits, freezes due budgets, and calls the reviewed ordinary transaction and allocation writers in one transaction. A transient unsplit state stays inside that transaction. Invalid references or totals roll back original fields, tags, foreign details and all allocations together. Allocation IDs remain stable; saved ledger accounting continues to use allocation rows. Direct original-payment financial writes remain guarded.

For split originals, `PUT /api/finance/transactions` accepts the normal editor fields plus `split_version` and `split_parts`. Both are required for a split original; an old split form cannot save after another session removes its split. The server derives ownership and validates ordinary fields and allocations before the locked RPC. Requests for regular transactions retain their existing contract.

Rollout on 24 November 2026 applied `20261124030245_finance_split_transaction_edit.sql` through the connected Supabase project. The originally unapplied local filename was aligned to the connector's recorded version with the SQL unchanged. The migration adds two server-only invoker functions and changes no saved transactions or budget history. The rollback-only hosted lifecycle test passed and left no synthetic users. Release the compatible application separately.

Validation: 1,028 application unit tests, application audits, lint, TypeScript, production build, all isolated database suites and 24 desktop/mobile split, row and dashboard browser cases passed. The split edit SQL suite passed on disposable PGlite, native PostgreSQL and the hosted project, including ownership, stale versions, complete rollback, balanced accounting and frozen budgets. The independent-session budget runner also verifies that exactly one concurrent original/allocation edit wins and the resulting ledger remains balanced. OCR audits, typecheck, build and 405 tests passed; 171 optional parity tests stayed skipped. Reuse `npm run test:finance-splits:db` for the lifecycle suite and the documented isolated `npm run test:finance-budgets:db` environment for concurrency.
