# Repository Agent Guide

## Scope

- Apply this file to the entire repository.
- Read the nearest nested `AGENTS.md` before editing under `components/`, `app/api/`, `lib/`, or `lib/rbac/`; the more specific file supplements or overrides this guide.
- Keep instructions aligned with the repository as it exists. Update the relevant `AGENTS.md` when setup, validation, architecture, or contribution workflows change.

## Repository

- The main application is a strict TypeScript, React 19, Next.js 15 App Router project backed by Supabase Auth and Postgres.
- `services/finance-ocr/` is a separate Node 22.22.x TypeScript service deployed through `render.yaml`.
- `service-worker/sw.ts` is the typed PWA worker source. `public/sw.js` is its generated deployment artifact.
- Canonical forward database migrations live in `supabase/migrations/`. The adopted schema baseline and supporting snapshot live directly under `supabase/`.

## Setup and Environment

- Use Node.js 22.22.0 for the root application and Finance OCR service. The root `.nvmrc` is the canonical local runtime declaration.
- Install application dependencies with `npm ci`.
- Copy `.env.example` to `.env.local` and provide the required local values.
- Never commit `.env.local`, access tokens, service-role keys, OCR secret keys, or other credentials.
- Keep `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_SECRET_KEY` in trusted server environments only. Never expose them through `NEXT_PUBLIC_*` variables or browser code.
- For the OCR service, work from `services/finance-ocr/` and install its pinned dependencies with `npm ci`.

## Validation

- Validate application changes with:

  ```powershell
  npm audit
  npm audit --omit=dev
  npm run lint
  npx tsc --noEmit
  npm test
  npm run build
  ```

- Run `npm run test:log-viewer` when changing Log Viewer UI, parsing, pairing, or fixtures. Run `npx playwright test tests/browser/log-viewer.spec.ts` for Log Viewer interaction changes. See `document/LOG_VIEWER.md` for source and dictionary rules.
- Run the budgeting unit, browser and isolated database suites documented in `lib/finance/AGENTS.md` when changing budgets. Browser fixtures live under `tests/browser/` and do not ship in application routes.
- Run `npm run test:inventory`, `npm run test:inventory:db`, and `npm run test:inventory:browser` when changing Inventory. Read `lib/inventory/AGENTS.md`; the database suite uses disposable local PostgreSQL through PGlite and needs no Supabase credentials.
- Run `npm run check:service-worker` when changing the PWA worker or Finance share-message protocol. Regenerate the checked-in artifact with `npm run build:service-worker`.
- Validate Finance OCR changes from `services/finance-ocr/` with:

  ```powershell
  npm audit
  npm audit --omit=dev
  npm run typecheck
  npm test
  npm run build
  ```

- Run the smallest relevant checks while iterating, then complete every applicable check before handing off finished work.
- `.github/workflows/validate.yml` routes validation by changed paths. Keep its OCR filters aligned with imports from shared Finance code, `lib/types.ts`, and `shared/date.ts`. Validate workflow edits with actionlint and check web-only, OCR-only, Android-only, shared-code, documentation-only, and manual-run routing.
- Workflow changes, `.gitattributes` changes, or manual `workflow_dispatch` runs validate all projects. Pushes compare against the previous push; pull requests use their full diff. If change detection fails, all projects are validated. Skipped jobs do not produce build artifacts.
- `.github/workflows/sonarqube.yml` independently analyzes the web application, shared code, service worker, and Finance OCR source on `main` pushes and PRs targeting `main`. Keep source/test classification in `sonar-project.properties` aligned with this scope. Generate and import LCOV reports from both Vitest projects before scanning. Fork and Dependabot PRs are skipped. Store its analysis token only in the repository Actions secret `SONAR_TOKEN`.

## Editing Rules

- Do not use em dashes in user-facing copy, code comments, documentation, or agent responses. Use a comma, colon, semicolon, parentheses, or a short hyphen instead.
- Do not add generic `Description` labels or decorative, repetitive, or self-evident description text to any component. Keep explanatory copy only when it is required to complete an action, communicate validation, error, progress, status, or safety information, or meet accessibility requirements.
- Do not expose raw/default browser UI for user-facing form controls. Reuse shared app components, or create a reusable styled component that follows the app design system before using native inputs directly.
- Follow `document/DESIGN_SYSTEM.md` and `components/AGENTS.md` for UI work.
- Keep domain types in `lib/types.ts` unless a nearer scoped guide documents an exception.
- Reuse the repository Supabase clients and RBAC guards; do not create inline clients or bypass authorization helpers.
- Add database changes as new forward migrations. Do not rewrite applied migrations or replay the reviewed production baseline over an existing project.
- When adding a module, include its `dim_modules` registration and intended `bridge_role_modules` grants in a forward migration, apply it to the application's connected Supabase project, and keep local migration history aligned. Creating a migration file alone does not complete module setup. Verify the enabled registration, intended user access, and dashboard/navigation visibility before handing it over for review. If application is blocked, report the blocker explicitly instead of treating the module as ready.
- Do not edit generated output such as `.next/`, `public/sw.js`, OCR `dist/`, or dependency directories. Change `service-worker/sw.ts`, then regenerate `public/sw.js` through its build script.

## Contribution Rules

- Never create branches with the `codex/` prefix. Use the branch name requested by the user or follow the repository's existing branch naming conventions.
- Keep changes focused and preserve unrelated working-tree edits.
- Update a lockfile only when its corresponding dependencies change.
- Commit each user-requested follow-up change as a new, separate `fix:` commit with a specific message. Do not amend or squash earlier commits unless explicitly requested.
- Use short, atomic commits grouped by specific feature or user-visible behavior. Keep related implementation, tests, and documentation together; do not split work into generic backend, interface, tests, and documentation batches. Name what was added or changed, such as receiving stock or comparing purchase prices.
- After completing and validating task changes, commit them automatically in focused atomic commits. Do not ask again whether to commit. Include only task changes and preserve unrelated user edits. Push only when requested.
- Document required environment or deployment changes without committing secrets.

## Android companion

- Native Android code lives in `android/`. Read its scoped `AGENTS.md` before editing.
- Use JDK 17 and Android SDK 36. From `android/`, run `./gradlew testDebugUnitTest lintDebug assembleDebug` (Windows: `gradlew.bat`).
- Android 13 and 16 phones and the target Android Auto head unit require physical acceptance testing.
- CI builds Android for changes under `android/`, changes under `.github/workflows/` or to `.gitattributes`, manual `workflow_dispatch` runs, or a change-detection failure. Runs that skip Android do not publish an APK; web and Finance OCR checks use their own change filters.
