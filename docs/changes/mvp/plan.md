# Plan: the Accountable MVP

How to build what `docs/spec.md` describes. If this plan and the spec disagree, the spec wins. `docs/mockups/2-compact.html` is the reference for the look. The libraries are the ones in the spec's Frontend table, and anything under the spec's "Not in the MVP" stays out.

## Files that change

Apart from `docs/STATUS.md`, everything here is new. `README.md` is the course's guide and stays as it is. `.gitignore` already covers the database, the packages and the test output.

**Repo root**

| File | What it's for |
|---|---|
| `package.json`, `package-lock.json` | The `dev`, `seed` and `test` commands, with `frontend/` as an npm workspace. `seed` and `test` are plain one-line commands, so they need no scripts of their own |
| `pyproject.toml`, `uv.lock`, `.python-version` | The backend's packages, on Python 3.12 |
| `playwright.config.ts` | End-to-end test setup: installed Chrome, its own ports and database |
| `scripts/dev.mjs` | Installs what's missing, starts both halves, waits, prints the address and opens the browser |

**Backend** (`backend/`)

`app/` holds the few things every part of the business will need. The CRM is one package inside it.

| File | What it's for |
|---|---|
| `app/main.py` | The FastAPI app, error responses, the health check and the host checks |
| `app/db.py` | Connections, foreign keys, write-ahead logging, and how times are stored |
| `app/clock.py` | The one place that reads "today" and "now", so tests can replace it |
| `app/listing.py` | The search, sort and paging shared by every table |
| `app/crm/tables.py` | The four CRM tables, with their constraints and indexes |
| `app/crm/stages.py` | The stage-change rules, becoming a customer, late deals and board order. No web code |
| `app/crm/organizations.py`, `contacts.py`, `deals.py` | One file per kind of record, with its Pydantic models, queries and routes |
| `app/crm/activities.py` | The same for activities, plus the three timelines |
| `app/crm/pipeline.py`, `app/crm/dashboard.py` | The board and the dashboard figures, with their routes |
| `app/crm/sample_data.py` | The sample data and the large data set |
| `tests/` | The pytest tests |

**Frontend** (`frontend/`)

| File | What it's for |
|---|---|
| `index.html`, `package.json`, `vite.config.ts`, `tsconfig.json` | Setup, and passing `/api` to the backend |
| `src/main.tsx`, `src/App.tsx` | Startup, the page addresses and the sidebar |
| `src/styles/theme.css` | Every brand color, size and font as a named variable |
| `src/lib/` | The API client, money and date formatting, and table state kept in the address |
| `src/components/` | Building blocks that know nothing about the CRM: page header, data table, dialogs, delete dialog, form fields, searchable picker, loading and empty states |
| `src/features/` | One folder each for `dashboard`, `organizations`, `contacts`, `deals`, `pipeline` and `activities`, with its pages, forms, API calls and types. Stage chips and the Late mark are in `deals`, and the timeline and activity box are in `activities` |
| `src/**/*.test.ts(x)` | The Vitest tests, beside the code they test |

**Rules for keeping this tidy**

- A new business area, such as invoices or the books, gets its own package beside `crm/`, and its own folders in `src/features/`.
- Shared code never imports from `crm/` or `features/`. The only exceptions are `main.py` and `App.tsx`, which put the parts together.
- Code moves into the shared part once two features use it, and not before.
- No extra layers: no repository or service classes, no base classes for records, and no general helpers file. Routes call plain functions.
- A file is split when it gets hard to follow. For example, `deals.py` would become a `deals/` folder without the rest of the code changing.

**End-to-end tests** (`e2e/`): one file per area, listed under Proof, plus a helper that prepares the test database.

**Docs:** `docs/STATUS.md` is updated after each phase, and explains the first-time setup and the commands.

## Order of work

Each phase ends with something that works, its tests passing, a status update and a commit on `mvp`. A phase starts only when the one before it passes.

### Phase 1: The app starts

1. Set up the root, backend and frontend projects, with the health check and an empty page.
2. Write `scripts/dev.mjs`: install, start, wait, print, open, stop both on Ctrl+C, and name a port that's already in use.
3. Set up all three test suites, with one small test each, behind `npm test`.

**Done when:** `npm run dev` on a fresh copy opens the page, and `npm test` passes.

### Phase 2: Data and rules

1. Create the tables, constraints, foreign-key rules and indexes, using only SQLAlchemy Core features that Postgres also supports.
2. Write the rules: stage changes, probabilities, close dates, customers, late deals and board order.
3. Write the sample data and the large data set, using those rules so each deal's history is consistent.
4. Add `npm run seed` and `npm run seed -- --large`.

**Done when:** every rule in the spec has a passing test, and the sample data has the mix the spec asks for.

### Phase 3: The API

1. Organizations, contacts and deals: list, add, read, change, delete and delete counts.
2. Activities and the three timelines.
3. The pipeline and moving a deal.
4. The dashboard.
5. A first speed check of every request against the large data set, while the queries are still easy to change.

**Done when:** every address in the spec's API table works and is tested, and each request takes well under a second with the large data set.

### Phase 4: App shell and tables

1. Theme, fonts, page header, browser tab titles, and the loading, empty and error states, including the page for a record that no longer exists. The sidebar highlights the current section and folds into icons below 1280px.
2. One shared data table, form dialog, picker and delete dialog, built first for Organizations. This includes the row menu, page sizes, clearing a search, industry suggestions, Escape and Cancel, and the short message after each save and delete.
3. Contacts, with the status filter and its counts (a contact added under a filter starts with that status), and Deals, with the stage and Late marks and the starting close date.

**Done when:** all three kinds of record can be added, searched, sorted, paged, edited and deleted in the browser.

### Phase 5: Record pages and timelines

1. The organization, contact and deal pages, including the deal's stage control, and "Add contact" and "Add deal" on the organization page with the organization filled in.
2. The timeline and the box for logging an activity, with follow-ups, editing, deleting and marking done.

**Done when:** an activity logged on a deal shows on the deal, its main contact and its organization, once in each.

### Phase 6: Pipeline

1. The board, columns, cards and totals, matching the mockup.
2. Dragging by mouse and keyboard, with the totals updating at once and the card going back if the save fails.
3. Adding a deal in a column, opening a deal by clicking its card, and columns that scroll on their own.
4. A speed check with the large data set. If the board takes over a second, columns load their cards as you scroll (concern 14).

**Done when:** a card stays where it was dropped after a refresh, and the totals are right before and after the save.

### Phase 7: Dashboard

1. The four figures, the line and bar charts, and the funnel.
2. Follow-ups, with their checkboxes, and recent activity, with links to the records and the full date on hover.

**Done when:** every figure matches the data, winning a deal changes them, and the page compares well with the mockup side by side.

### Phase 8: Final checks

1. Finish the end-to-end tests, including speed, offline use, restart and reset.
2. Use the whole app in Chrome with Playwright as a salesperson would, checking every screen by eye at 1280x800 and 1440x900. Fix what turns up.
3. Finish the instructions in `docs/STATUS.md`, and follow them on a fresh copy of the repo.
4. Report what was found. The owner then tries the app and gives the final OK.

## Risks

| Risk | What we'll do |
|---|---|
| **Board order goes wrong.** Quick drags can overlap, and Won and Lost hide older cards | The server sets the order in one transaction, using "just above that deal". The browser sends moves one at a time. Tests cover hidden cards and quick repeated moves |
| **Rules differ between the board, the form and the deal page** | Every stage change goes through one backend function, and the tests run each rule through all three routes |
| **The totals shown while a card moves differ from the saved ones** | The browser replaces its figures with the server's after each save, and a test compares them |
| **Pages are slow with the large data set.** The board and an organization's timeline are the most likely | Speed is checked in phases 3 and 6 as well as at the end. Timelines load 50 entries at a time |
| **Dates are off by a day** around midnight, month ends or time zones | One clock in the backend, dates without times stored as plain dates, and tests at those edges |
| **`npm run dev` fails on Windows or Linux,** which can't be tested on this Mac | Keep the scripts to plain Node, avoid shell features, and handle Windows' different way of starting and stopping programs. This stays unproven until someone runs it there, and the final report will say so |
| **Tests touch the real data** | Tests always set `ACCOUNTABLE_DB_PATH` and refuse to run without it. A test checks that the real file is unchanged |
| **Deleting removes too much or too little** | Foreign keys are switched on for every connection, the dialog's counts come from the same links, and tests check what is left |
| **Another website open in the browser sends requests to the app,** since it has no sign-in | The backend listens only on this computer, refuses unknown host names, accepts only JSON for changes, and doesn't allow other sites |
| **Something needs the internet after setup,** such as a font | Everything is bundled, and an end-to-end test blocks all outside requests |
| **The look drifts from the mockup** | Colors and sizes come only from `theme.css`, and each screen is compared with the mockup as it's built |

**Small gaps in the spec, and what this plan assumes:**

- The API table has no way to list a chosen organization's contacts first in the main contact picker (concern 12). The contacts list gets an optional `organization_first` setting.
- "Within the last 30 days" includes the day exactly 30 days ago.
- The one-second target is measured on pages after the app has started, because the development server prepares files the first time they're opened.

## Proof

`npm test` runs everything below and fails if any test fails. "Today" is fixed in the unit tests.

### Backend unit tests (pytest)

| File | What it proves |
|---|---|
| `test_database.py` | The database itself refuses bad stages, statuses, kinds, values and probabilities, and an activity with no record or two; foreign keys are on; every index in the spec exists |
| `test_api.py` | Every address in the spec's API table; a missing record returns 404, and a rejected request returns 422 with a message for each field; industry suggestions; the organization's contacts listed first for the picker |
| `test_stage_rules.py` | Each stage's usual probability; a hand-set probability kept until the stage changes; close dates on Won and Lost, including one set in the same save; reopening leaves the date alone; the timeline entry; no entry for a new deal or a move within a column. Each rule is tested through the board, the edit form and the stage control |
| `test_customers.py` | A won deal makes its main contact a customer, with one timeline entry; the same by hand; a deal created as Won; no main contact; already a customer; leaving Won doesn't undo it |
| `test_late.py` | Late yesterday, not late today, never late when closed |
| `test_board.py` | Drops at the top, middle and bottom; moves within and between columns; order kept after reloading; hidden Won and Lost cards; the 30-day edge; new deals, and deals whose stage changed elsewhere, at the top; column and board totals |
| `test_timelines.py` | Each entry says what it was logged on; deal entries appear for the main contact and the organization; nothing appears twice; newest first; loading older entries; changing the main contact moves the history |
| `test_followups.py` | Yesterday, today, tomorrow, 7 days and 8 days from today; done and not done again |
| `test_activities.py` | Exactly one contact or deal; automatic entries can't be edited, deleted or given follow-ups |
| `test_deletes.py` | What each delete removes and keeps, and that the counts shown match |
| `test_dashboard.py` | Every figure, worked out by hand from a small data set; months with no sales; the change of year; the funnel always narrows and leaves out Lost |
| `test_tables.py` | Search in every listed field, ignoring case and treating `%` and `_` as plain text; sorting each column both ways, with blanks and ties; paging; status filter and counts |
| `test_fields.py` | Required fields, lengths, limits, whole dollars, email, adding `https://` to a website, and the plain-word messages; starting values: Lead, New, the stage's probability, and a close date 30 days away, or today for Won and Lost |
| `test_security.py` | Unknown host names and other sites' requests are refused |
| `test_seed.py` | The same data every time; the amounts and mix in the spec; dates relative to today; a reset removes earlier changes |

### Frontend unit tests (Vitest)

| Area | What it proves |
|---|---|
| Formatting | Money in full and short form, including rounding up from $999,999; dates; "2 hours ago" |
| Forms | Field messages; changing the stage fills in probability and date; server messages appear under the right field; the picker can be searched; Escape and Cancel don't save |
| Marks | Stage, status, Late, Overdue and Today always show their word |
| Table state | Search, sort, page and filter are written to the address and read back; a new search returns to page 1 |
| Board | Totals and order after a move, and both restored, with a message, when a save fails |
| States | Loading placeholders, empty states, an error with "try again", and a record that no longer exists |
| Colors | Each text and background pair in `theme.css` meets the contrast the spec asks for |

### End-to-end tests (Playwright, in Chrome)

Every test fails if the browser console shows an error, as the spec asks. Chrome logs an error whenever a request fails, so failed saves, rejected forms and missing records are tested in Vitest and pytest instead.

| File | What it proves | Success criterion |
|---|---|---|
| `start.spec.ts` | The dev command prints the address and both halves respond; every section shows sample data, with the right tab title and highlighted link; the sidebar folds below 1280px; a port in use is named | 1 |
| `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` | Add, search, sort, page, edit and delete; delete dialogs and their effect; 25, 50 and 100 rows; no matches and clearing the search; the row menu; the message after each save and delete; changes kept after a refresh; the back button; the status filter, its counts, and adding under a filter; Late in the Deals table | 2, 3 |
| `records.spec.ts` | Each record's page and links, including website and email; Late on the deal page; "Add contact" and "Add deal" with the organization filled in; an organization's timeline covers its contacts and deals | 3 |
| `pipeline.spec.ts` | Drag between and within columns, by mouse and keyboard; totals change before the save finishes; order kept after a refresh; add in a column; clicking a card opens the deal; Late marks; Won and Lost limits | 4 |
| `activities.spec.ts` | Log, edit in place and delete, which asks first; shown for the deal and its main contact; stage changes appear by themselves; follow-ups on the dashboard until done, and marked not done again in a timeline | 5 |
| `dashboard.spec.ts` | Figures match the data; winning a deal updates them and makes the contact a customer; chart tooltips; "so far" on the current month; links in recent activity | 6, 7 |
| `persistence.spec.ts` | Changes survive a restart; the reset brings back the sample data; the real database is untouched | 1, 2 |
| `offline.spec.ts` | Every page works with outside requests blocked | Constraint in the intent |
| `speed.spec.ts` | With the large data set, every page, search, sort and page change responds in under a second | 8 |

### Checked by hand

- Every screen compared with the brand and the mockup, at both screen sizes, including the wording, keyboard focus and nothing jumping as data loads (criterion 7).
- Opening the default browser, stopping with Ctrl+C, and the first-time setup on a fresh copy (criterion 1).
- The full walk-through in Chrome, with a report, then the owner's own try-out and final OK (criterion 9).

### Where each part of the spec is covered

| Spec | Phase | Main proof |
|---|---|---|
| Fields, limits and starting values | 2, 3 | `test_fields.py`, `test_database.py` |
| Changing a deal's stage, and board order | 2, 6 | `test_stage_rules.py`, `test_board.py`, `pipeline.spec.ts` |
| Late deals and customers | 2, 4, 5 | `test_late.py`, `test_customers.py`, `deals.spec.ts`, `records.spec.ts` |
| Timelines, activities and follow-ups | 3, 5, 7 | `test_timelines.py`, `test_activities.py`, `test_followups.py`, `activities.spec.ts` |
| Deleting | 3, 4, 5 | `test_deletes.py`, the table specs, `activities.spec.ts` |
| App shell and tables | 4 | `start.spec.ts`, `test_tables.py`, the table specs |
| Record pages | 5 | `records.spec.ts` |
| Pipeline | 6 | `test_board.py`, `pipeline.spec.ts`, Vitest board tests |
| Dashboard | 7 | `test_dashboard.py`, `dashboard.spec.ts` |
| Forms and states | 4 | Vitest forms and states tests, the table specs |
| Sample data and reset | 2 | `test_seed.py`, `persistence.spec.ts` |
| Running it | 1, 8 | `start.spec.ts`, `offline.spec.ts`, by hand |
| Speed | 3, 6, 8 | `speed.spec.ts` |
| API and data model | 2, 3 | `test_api.py`, `test_database.py`, `test_security.py` |
| Look and writing | 4 to 8 | Vitest color tests, by hand |
