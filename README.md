# 💡 IdeaDump

**Which ticket needs a fix? Where did this month’s money go? Which roll is still at the lab?**

IdeaDump is a private workspace for the projects you build and the things you keep track of outside work. Sign in and your dashboard shows the modules you can use. You can trace a failed request down to the original log line, or look up what you paid for the last bottle on your shelf.

[🧭 Explore the modules](#what-you-can-do) · [⚙️ How it works](#how-it-works) · [🚀 Run locally](#run-locally) · [🛠️ Developer guide](#development)

## What you can do

| Area | What you can do |
| --- | --- |
| 🎟️ Projects and tickets | Browse hackathons, personal projects and academic work by start month. Filter by hackathon, search by event or project name, and open a project for notes and tickets. |
| 🗓️ Weekly Logs and API Tools | Record work and lessons learned, filter entries by date or author type, and export a week to Markdown. Generate revocable API keys for external tools that submit projects or work logs. |
| 💰 [Finance](document/FINANCE_MODULE.md) | Record a payment manually or extract it from a screenshot. Review uncertain matches and duplicates, split an expense across categories, and see how spending compares with your budgets. |
| 📦 [Inventory](document/INVENTORY_MODULE.md) | Receive purchases, see what's unopened or in use, and compare unit prices across pack sizes. Link an inventory purchase to an existing Finance expense. |
| 🎞️ [Film Journal](app/film) | Follow a roll from the camera through processing, record lab costs, and browse scans from a linked Google Drive folder. |
| 🔎 [Log Viewer](document/LOG_VIEWER.md) | Paste or upload Yes Shop, USSP, or generic logs. Inspect paired requests and responses, open JSON embedded inside a string, and jump to the original lines. JSON to TXT compacts a config locally for copying or downloading as a text file. Barcode Generator turns case-sensitive identifiers such as `GalFlip512BB25185` into Code 128 barcodes. |
| ✍️ [Article Creation](app/article-creation) | Estimate reading time, turn a title into a slug or image name, and generate table-of-contents anchors. |
| 📚 [Documentation](document/NOTION_VIEWER_SETUP.md) | Browse and search a private Notion document library in read-only mode. |
| 🔑 Access Control and Settings | Administrators manage roles and per-user module access. Account settings include profile details and an interactive API reference at `/settings/docs`. |

## How it works

The web app uses Next.js, React, and TypeScript. Supabase Auth handles sign-in. The dashboard and sidebar use the account's module permissions, and server-side access checks protect the underlying data. Next.js reads and writes application records in Postgres using server-only credentials.

### 🧾 Follow a payment screenshot

On Android, share a payment screenshot to the installed IdeaDump web app and choose **Process images**. Once the screenshot is queued, you can close the app. The [OCR service](services/finance-ocr/README.md) on Render reads the image from private storage and extracts the transaction details. When you return to Finance, you can see what was recorded, what needs review, and whether anything failed or was flagged as a duplicate. On iPhone and iPad, start with the screenshot uploader in Finance.

### 🔎 Look inside a response

Suppose a Yes Shop response contains a whole JSON document inside a quoted string. Paste the log into Log Viewer, select the paired response, and choose **Show JSON** to read its fields without untangling escape characters. Use a line reference to jump back to the original text. Parsing and formatting happen in your browser, so the log contents and parsing dictionaries stay on your device.

> 📱 **On the road?** The optional [Android companion](android/README.md) can display synchronized lyrics on Android Auto. It can also capture supported payment notifications when paired with Finance. Screenshot sharing works with the installed web app alone.

## Run locally

You need Git, Node.js **22.22.0** (pinned in [.nvmrc](.nvmrc)), and a Supabase development project. OCR, Notion, Google Drive, and the Android companion can be configured separately.

1. **Get the code and dependencies.** If you use nvm, run the following commands.

   ```sh
   git clone https://github.com/Kirbyyy81/idea-dump.git
   cd idea-dump
   nvm install
   nvm use
   npm ci
   cp .env.example .env.local
   ```

2. **Connect your development project.** In `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for browser authentication and `SUPABASE_SERVICE_ROLE_KEY` for the server. Set `APP_ORIGIN=http://localhost:3000` locally and add `http://localhost:3000/auth/callback` to your Supabase Auth redirect URLs. Use your own origin for a deployment. Keep server keys out of browser variables and source control.

3. **Prepare the database.** Follow the [migration runbook](supabase/README.md) against your development project. For a fresh database, restore the [schema baseline](supabase/schema.sql) first, then apply forward migrations after the baseline marker in timestamp order. For an existing installation, apply only pending migrations. Replaying the schema export over a live database is unsafe.

4. **Start the app.**

   ```sh
   npm run dev
   ```

   Open [localhost:3000](http://localhost:3000), sign in or create an account, and open a module from the dashboard. If an expected module is missing, check the account's role and module grants in Access Control with an administrator.

For screenshot processing, follow the [OCR setup](services/finance-ocr/README.md). The web app needs the OCR origin, the service must allow your web origin, and both servers need the same queue wake secret. For other integrations, see the [environment template](.env.example), [Notion setup](document/NOTION_VIEWER_SETUP.md), and [Android build and pairing guide](android/README.md).

## Development

| If you're working on… | Start here |
| --- | --- |
| A screen or API endpoint | [App Router pages and routes](app), [API handlers](app/api), [shared UI](components), and the [design system](document/DESIGN_SYSTEM.md) |
| Data access or permissions | [Domain logic](lib), [role and module checks](lib/rbac), and [database migrations](supabase/migrations) |
| Screenshot sharing or OCR | [Typed service worker](service-worker/sw.ts), [OCR service](services/finance-ocr), and [Render configuration](render.yaml) |
| Tests or product behavior | [Test suites](tests), [product requirements](document/prd), and the [repository guide](AGENTS.md) |

Run the web checks from the repository root.

```sh
npm audit
npm audit --omit=dev
npm run lint
npm run typecheck
npm test
npm run build
```

The root test command checks the generated service worker and runs Vitest plus isolated Inventory and Finance database tests. Browser tests run separately. See the [Log Viewer guide](document/LOG_VIEWER.md) for desktop and mobile coverage. After editing the worker, regenerate its checked-in output with `npm run build:service-worker` and verify it with `npm run check:service-worker`.

[GitHub Actions](.github/workflows/validate.yml) selects web, OCR, and Android checks by changed paths. A README-only edit skips those three application jobs. [SonarQube Cloud](.github/workflows/sonarqube.yml) independently analyzes web and OCR coverage on eligible pull requests targeting `main` and pushes to `main`. Its findings are advisory. To configure analysis, disable Automatic Analysis in SonarQube Cloud and store the analysis token in the repository Actions secret `SONAR_TOKEN`. The [scanner configuration](sonar-project.properties) defines the project and analysis scope.

See the [changelog](CHANGELOG.md) for release history.

## License

MIT
