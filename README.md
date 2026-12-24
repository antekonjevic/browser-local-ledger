# Local Ledger

Local Ledger is a small app for keeping track of your income and expenses. It runs in your web browser and keeps everything on your device. There is no account to create, and nothing you enter is sent to a server.

It is for anyone who wants a simple record of where their money goes, without connecting a bank or handing their data to a service.

## What you can do

- Record income and expenses, each with a date, an amount and a short description.
- See the totals for any date range: income, expenses, the balance, and the average spent per day.
- Group the list by day, month or year, with subtotals for each group.
- Install it like an app on your phone or computer. After the first visit it works offline.
- Export everything as JSON or CSV, open the CSV in a spreadsheet, and import a file back.

## Before you rely on it

- Your data stays in one browser on one device. It does not sync to your other devices, and clearing the browser's site data deletes it. An exported file is your only backup, so export regularly. See [Caveats of browser-local storage](#caveats-of-browser-local-storage) for details.
- Importing a file replaces everything in the app. You are asked to confirm first.

## Try it

Use it at **https://local-ledger.konjevicante.com/**. To run it on your own computer instead, install [Node.js](https://nodejs.org/) 22.12 or newer, then:

```
npm install
npm run dev
```

and open http://localhost:5173/.

The rest of this README is for developers: how the app is built, and why.

## Stack

- Vue 3, Vite, Tailwind v4
- `idb` (~1.2 KB brotli'd, per its README) over IndexedDB for storage
- `vite-plugin-pwa` (Workbox) to generate the service worker and web app manifest at build time
- Vitest for unit tests

## Design decisions

The constraints below shape the codebase and explain why it is built the way it is.

- **Local-first, no backend.** All data lives in the user's browser. No accounts, no server, no sync. This is the central decision; everything else follows from it.
- **Single user, single device.** Cross-device sync is explicitly out of scope. Manual JSON / CSV export and import is the user-owned backup mechanism.
- **Minimal dependencies.** At runtime the app ships Vue, `idb`, and Workbox code: the generated service worker plus the small `workbox-window` loader (~2.4 KB gzipped). Validation, CSV parsing, and persistence helpers are hand-rolled under `src/db/`.
- **Static deployable.** The build artifact is plain HTML/JS; any static host works. No runtime to operate. It is published on our own web server (see [Deployment](#deployment)).
- **One screen, one object store.** The data model is a single `transactions` table backed by a single object store. New features should fit that shape rather than expand it.
- **Validation belongs to the data layer.** Field rules exist only in `src/db/validate.js`. The form shows that module's `fieldErrors()` inline, and everything else surfaces the errors thrown from `src/db/`.
- **Currency is presentation, not data.** An amount is a bare number everywhere it is stored or written to a file. The selected currency only decides which symbol is rendered; it never converts a value and must not leak into the object store or the export formats, so any export imports cleanly under any currency setting.
- **Updates wait for the user.** A new version installs in the background and announces itself; it never reloads the page on its own, because that could discard a half-filled form. That holds for every open tab: only the tab where you click **Reload** reloads.

## Repository layout

```
index.html               Page shell, meta tags, icon links
vite.config.js           Vue, Tailwind, PWA manifest / service worker, build-only CSP
pwa-assets.config.js     Settings for regenerating the icons from favicon.svg
public/                  Icons, copied to the site root (see "Icons" below)
src/
  App.vue                Page shell, wires the store and modal
  api.js                 The data layer's public interface, used by the store
  components/            SummaryCards, FilterBar, TransactionTable,
                         TransactionFormModal, ConfirmDialog, AboutPage,
                         UpdateBanner, BaseButton
  composables/
    useTransactions.js   Reactive store: filters, items, summary, CRUD, import / export
  db/
    index.js             IndexedDB connection (idb), schema, version, storage
                         errors in plain words
    transactions.js      list/create/update/remove/listAll/replaceAll
    validate.js          Field rules and messages (hand-rolled)
    csv.js               CSV encode / decode for export-import
    encoding.js          Strict UTF-8 decoding of imported files
  lib/
    amount.js            Strict reading of a typed or imported amount
    group.js             Totals, and grouping by day / month / year
    format.js            Currency / date formatting
    currency.js          Selected display currency (localStorage)
    confirm.js           Imperative confirm() backed by ConfirmDialog
  **/*.test.js           Vitest unit tests, next to the module they cover
scripts/check-build.mjs  Fails the build if an icon the page or manifest needs is missing
.github/workflows/       Test and build every push; publish main to the web server
import-export-sample/    Reference JSON and CSV files for the import flow
```

## How it works

### Data model

A single `transactions` object store in IndexedDB:

| Field         | Type   | Notes                                                     |
| ------------- | ------ | --------------------------------------------------------- |
| `id`          | number | Primary key, auto-incremented by IndexedDB                |
| `date`        | string | `YYYY-MM-DD`. New and imported dates must fall in 1900-2100 |
| `amount`      | number | Must be `> 0` and `<= 1e9`, with at most 2 decimals; never rounded |
| `description` | string | Non-empty after trim, max 200 chars                       |
| `type`        | string | `income` or `expense`                                     |

One index, `by_date`, serves the date-range query; the type filter is applied to the rows it returns.

### Data layer

All persistence lives under `src/db/`. The public surface is the `api` object exported by `src/api.js`, which the store imports:

| Method                        | What it does                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------ |
| `list({from, to, type})`      | Range query on `date`, optional `type` filter, sorted `date desc, id desc`                       |
| `create(input)`               | Validates, inserts a new record                                                                  |
| `update(id, input, opened)`   | Validates, replaces an existing record by id. Refuses if the stored record no longer matches `opened`, the record as it was when editing began |
| `remove(id)`                  | Deletes by id                                                                                    |
| `onDbEvent(listener)`         | Reports `blocked` (an older tab holds up a database upgrade) and `outdated` (this tab is the older one) |
| `exportAll(format)`           | Returns a `Blob` of every record as `json` (pretty-printed) or `csv` (UTF-8 with a byte-order mark; formula-like values get a leading apostrophe): `[{date, amount, description, type}]` |
| `parseImport(format, bytes)`  | Decodes the file's bytes as UTF-8, rejecting any other encoding, then parses `json` or `csv` and validates every record. A file without records is refused. Touches no stored data |
| `importAll(records)`          | Validates the array and replaces all transactions in a single IndexedDB transaction              |

Import is two steps on purpose: the UI parses and validates the whole file first, then asks for confirmation showing the exact number of records, and only then replaces the data. A bad file is rejected before anything is deleted, and the replace itself is atomic.

Errors thrown by the data layer are surfaced to the UI through the store's `error` ref, or next to the control that triggered them.

### App data flow

1. `App.vue` creates a single store via `createTransactionsStore()` and `provide`s it under `transactionsKey`. Children consume it through `useTransactions()`.
2. The store holds `filters` (`from`, `to`, `type`, `grouping`), `items`, `loading`, and `error`. It defaults the date range to the current calendar month. While the user has not picked other dates, the range moves to the new month when one starts.
3. A `watch` on `[filters.from, filters.to, filters.type]` calls `refresh()`, which loads the filtered list. `summary` (income, expense, balance, count) is computed from those same rows, so the cards and the table always describe the same set. If a newer refresh starts before an older one finishes, the older result is discarded. `grouping` only changes how the loaded rows are displayed and does not trigger a refetch.
4. `TransactionTable` runs `groupTransactions(items, grouping)` from `lib/group.js` to produce per-day, per-month, or per-year buckets with income / expense / net subtotals.
5. Create / edit happen in `TransactionFormModal`; on submit the store calls the data layer and refreshes. If the filters hide the saved entry, a notice says so and offers **Show it**. Delete is gated by a global `confirm()` (`lib/confirm.js`) backed by `ConfirmDialog`.
6. The store exposes `rangeInvalid` (`from > to`). `refresh()` returns early when it is set, so an inverted range issues no query. The rows are cleared and the cards show a dash, as they also do when loading fails, so old totals never pass for current ones. `FilterBar` derives its error message from the same flag. The user's input is never rewritten.

### Several tabs

- After every change the store sends a message on a `BroadcastChannel`, and the other open tabs read their rows again. A tab also reads them again when it becomes visible. An open form is never touched.
- An edit is saved only if the stored entry is still the one the form was opened with. If another tab changed or deleted it, nothing is saved, a message says why, and the form keeps what was typed.

### Persistence

On first DB open, the app calls `navigator.storage.persist()` to request that the browser not evict the store under quota pressure. The call is fire-and-forget; data still persists best-effort if the browser denies it.

If opening the database fails, or the browser closes the connection, the next action (or **Retry**) opens a new one. When the browser refuses to save, for example because storage is full, the message gives the reason and the form keeps what was typed.

When a newer version of the app needs to upgrade the database, tabs with the older version close their connection so the upgrade can go ahead. They then ask to be reloaded, and can't save until that is done.

### Offline and updates

- The production build includes a Workbox service worker that precaches `index.html`, the JS and CSS bundles, the manifest, and the icons. After one visit, the app loads with no network at all.
- The service worker is registered from `UpdateBanner.vue` (`registerType: 'prompt'`). When a deploy changes it, the new version installs in the background and a notice offers **Reload**. **Later** hides the notice; the new version then takes over once every tab of the app is closed.
- **Reload** switches the app to the new version but reloads only that tab. The other tabs keep running the old version, show the notice, and wait for their own **Reload**. They can do that because the build puts all JavaScript in one file (`codeSplitting: false` in `vite.config.js`), so nothing is left to load after the old files are gone.
- Browsers check for a new service worker on navigation; the app also checks hourly while it is open and visible, because an installed app can stay open for days.
- The service worker is not active under `npm run dev`. Use `npm run build && npm run preview` to try offline mode and updates locally.

### Content Security Policy

Production builds carry `default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'` as a `<meta>` tag, injected by a small plugin in `vite.config.js`. The dev server is left without it, because hot reload relies on inline styles and scripts. Anything that loads from another origin or adds inline script will be blocked in production, by design.

The web server sends no header against framing, and `frame-ancestors` has no effect in a `<meta>` tag, so nothing stops another site from showing the app in a frame. The risk is low: browsers partition storage, so a copy framed by another site gets its own empty storage and cannot reach the visitor's data.

## Prerequisites

- Node.js 22.12 or newer (enforced via `engines.node` in the root `package.json`).

## Install, develop, test, build

```
npm install     # one-time
npm run dev     # Vite on http://localhost:5173/
npm test        # unit tests (Vitest)
npm run build   # outputs dist/ (static, deployable as-is), then checks it
npm run preview # serve the production build locally
```

`dist/` is a fully static bundle - there is no server to run. It must be served from the root of
its address (`/`). To serve it under a path instead, change `BASE` in `vite.config.js`.

### Icons

The icon is a ledger on an emerald tile, drawn for this project in `public/favicon.svg`. The PNG and ICO versions next to it are generated from that file and committed; the build does not create them. The page and the manifest expect exactly these files:

```
favicon.ico                   48x48
favicon.svg                   any size
apple-touch-icon-180x180.png
pwa-64x64.png
pwa-192x192.png
pwa-512x512.png
maskable-icon-512x512.png     safe-zone padded, solid background
```

After changing `favicon.svg`, regenerate the rest with:

```
npx @vite-pwa/assets-generator
```

It reads `pwa-assets.config.js`, which keeps the tile edge to edge for browser icons and puts the symbol on the solid tile colour for the Apple and maskable icons. If you change the tile colour in the SVG, change `TILE` there too.

`npm run build` fails while any of them is missing.

## Deployment

The app is published to our own web server at https://local-ledger.konjevicante.com/ by the workflow in `.github/workflows/deploy.yml`:

- Every push and pull request runs `npm ci`, `npm test` and `npm run build`. The build also fails if an icon that the page or the manifest needs is missing from `public/` (`scripts/check-build.mjs`).
- Every push to `main` that passes is then published: the build that was tested is sent to the server over SSH as one release. A deploy that has started is left to finish.
- To roll back, revert the commit and push. The server switches to a release as a whole, so the site is never a mix of two, and it keeps the previous releases.

The workflow reads four secrets from the repository's `production` environment, which only runs on `main` can use: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` and `DEPLOY_KNOWN_HOSTS`. The key can do nothing on the server but publish this site.

The site is served from the root of its address, which is `BASE` in `vite.config.js`. Routing is hash-based (`#/about`), so the server needs no fallback page.

The server tells browsers to check the page itself on every visit, to keep the fingerprinted files in `assets/` for a year, and to reuse the other files for up to 10 minutes.

## Using the app

1. The page opens with the date range set to the current month, type set to `All`, and grouping by `Day`.
2. Use the filter bar to change the range, restrict to income or expense, and switch grouping to `Day`, `Month`, or `Year`. `Reset` returns to the defaults.
3. The summary cards show `Income`, `Expense`, `Avg expense / day (range)`, and `Balance`. All four reflect the same filtered set, so restricting the type to `Income` zeroes both the expense card and the average.
4. The currency selector in the header changes how amounts are rendered. It is display only: no amount is converted, and neither the stored record nor an exported file carries a currency.
5. `Add transaction` opens the modal. Required fields: date, amount (`> 0`), description (1-200 chars), and type. The same modal is used to edit a row. See [Writing amounts](#writing-amounts).
6. Each row has edit and delete actions. Delete asks for confirmation and cannot be undone.
7. Subtotals appear per group (per day / month / year) directly in the table.
8. `Import` and `Export` in the filter bar support JSON and CSV (comma-separated). Files must be UTF-8: a file in another encoding is rejected rather than imported with garbled characters. CSV exports start with a UTF-8 byte-order mark so that Excel displays accented and non-Latin characters correctly. A CSV value that a spreadsheet would run as a formula (one starting with `=`, `+`, `-` or `@`) is written with a leading apostrophe so it opens as text. Import removes that apostrophe, so the file still round-trips exactly. Reference files are in `import-export-sample/`. Importing replaces all existing transactions: the file is checked first, then the app asks for confirmation with the number of records it will write. See [What an import refuses](#what-an-import-refuses).
9. When a new version has been deployed, a notice at the bottom offers to reload. Other open tabs are not reloaded.

### Writing amounts

You can use a point or a comma for the decimals. When you leave the field, the app shows the exact amount it will save.

| You write                              | Saved as                                                            |
| -------------------------------------- | ------------------------------------------------------------------- |
| `12.50`, `12,50` or `12,5`             | 12.50                                                               |
| `1200`, `1200.00` or `1 200`           | 1200.00                                                             |
| `1.200,00` or `1,200.00`               | 1200.00. With both signs, the last one marks the decimals           |
| `1.200` or `1,200`                     | Not accepted, because it could mean two amounts. Write `1200` or `1200.00` |
| `12.345`                               | Not accepted, for the same reason                                   |
| `0.125`                                | Not accepted. An amount has at most two decimals                    |

An amount must be more than 0 and at most 1,000,000,000.

### What an import refuses

The whole file is checked before the app asks you to confirm. If anything is wrong, nothing is changed, and the message names the row (CSV, counted as in a spreadsheet) or the record (JSON). A file is refused when:

- it has no transactions;
- an amount breaks the rules above, or is not a number;
- a date is not real, or a type is not `income` or `expense`;
- a description is empty or longer than 200 characters;
- it has more than 100,000 transactions;
- a CSV row has more values than the header has columns. This happens when a description contains a comma. Put double quotes around it: `"Rent, May"`.

The form accepts years from 1900 to 2100. This catches a year typed as `26`, which a date field stores as `0026`. An older version of the app saved such entries, so an import accepts them, and warns you before you confirm. To correct one, clear the "From" and "To" dates to see it, then edit it.

## Data and configuration

- Data lives in the browser's IndexedDB under the database `local-ledger`. Open DevTools -> Application -> IndexedDB to inspect it.
- The export buttons are the only durable backup. Export regularly.
- Currency: chosen in the app from the header selector, stored in `localStorage` under `local-ledger:currency`, and defaulting to `EUR`. It is a per-device display preference, deliberately kept out of IndexedDB and out of the export formats. Extend the list in `src/lib/currency.js`. The number and date locale is taken from the browser (`navigator.language`).

### Caveats of browser-local storage

These follow directly from the design decisions above and are not bugs:

- Data is per browser profile per device. There is no cross-device sync.
- Clearing site data wipes the database.
- Incognito / private windows do not persist between sessions.
- Different browsers on the same machine have separate databases.
- On iPhone and iPad, an app added to the Home Screen keeps its data separately from Safari.
- Safari may evict data after extended periods of inactivity. Keeping a recent export on disk is the recommended backup.

## License

MIT - see [LICENSE](LICENSE).
