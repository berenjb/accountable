The MVP is built and waiting for the owner's try-out and final OK.

## Running Accountable

**The first time only,** with an internet connection:

1. Install Node 24 or later from https://nodejs.org.
2. Install uv from https://docs.astral.sh/uv/getting-started/installation.
3. Open a terminal in this folder.

To run the checks, also install Google Chrome and gitleaks 8.30 or later: `brew install gitleaks` on Mac, `winget install gitleaks` on Windows, or a download from https://github.com/gitleaks/gitleaks/releases for any system. Running the app needs neither.

**Every time:** run `npm run dev`. It opens http://localhost:5173 in your browser once the app is ready. The first start also downloads the packages and creates the sample data. After that, no internet connection is needed. Press Ctrl+C in the terminal to stop.

| Command | What it does |
|---|---|
| `npm run dev` | Starts Accountable |
| `npm run seed` | Resets the data to the sample data. **Your own changes are lost** |
| `npm run seed -- --large` | Loads the large data set for checking speed. Your own changes are lost here too |
| `npm run check` | Runs every check and every test, then lists which passed. Needs Google Chrome and gitleaks |
| `npm run check:quick` | The same without the end-to-end tests |
| `npm run format` | Fixes the formatting |
| `npm test` | Runs every unit and end-to-end test, and fails if any of them fail or if unit test coverage is below 80%. Needs Google Chrome, takes about a minute and never touches your data |

Your data is in the `data/` folder. To keep a copy, stop the app and copy the whole folder, because the newest changes can be in a second file beside `accountable.db`.

## Done

- **Plan and design of the MVP:** `docs/changes/mvp/intent.md`, `docs/spec.md`, the mockups in `docs/mockups/` (number 2 was chosen) and `docs/changes/mvp/plan.md`.
- **Build, all eight phases of `docs/changes/mvp/plan.md`:** the dev command, the database and rules, the sample data, the API, the tables, the record pages, the pipeline and the dashboard.
- **Tests:** 280 backend tests, 264 frontend tests and 54 end-to-end tests in Chrome. Unit test coverage is 98% for the backend and at least 95% on each measure for the frontend.
- **Speed:** with the large data set, every page, search, sort and page change took under 0.3 seconds. The board draws all of its cards within that time, so it doesn't need to load them as you scroll (decision 14 in the spec).
- **Compared with the chosen mockup:** with the mockup's own data in the app, the text on the pipeline matches it to within 1px. The dashboard does too, apart from 1-3px in the row of figures, where the app keeps the four labels level.
- **Checked in Chrome:** every section at 1280x800 and 1440x900, and the setup on a fresh copy of the repo.
- **Docs reorganized for future changes:** `docs/spec.md` now describes the whole product as it is today, and each change has its own folder in `docs/changes/`.
- **One command for every check:** `npm run check`. `docs/TECH_STACK.md` lists the tools. Everything they found is fixed, with no rule turned off. One finding was a real bug: letters typed into a search box just after a search was sent could be lost.
- **Hooks:** lefthook checks each commit, and Claude Code runs the quick checks after each turn and can't edit `.env`. `docs/TECH_STACK.md` describes them. In a copy of the repo from before they were added, run `npm install`, then `npx lefthook install`.
- **Subagents:** `reviewer` reviews a change and `ui-check` checks the running app in the browser. `docs/TECH_STACK.md` describes them.
- **CI:** GitHub runs `npm run check:quick` on every push to any branch (`.github/workflows/ci.yml`). The end-to-end tests only run on your own computer, with `npm run check`.
- **Dark mode:** built from `docs/changes/dark-mode/plan.md`, with a button at the bottom of the sidebar. Screenshots of every page in both modes are in the same folder, with three side-by-side sheets (`compare-1.png` to `compare-3.png`). Light mode was compared with pictures from before the change, at 1440x900 and 1280x800, and only the button is new. The calendar that opens from a date field follows the device's setting and not the app's, which the owner accepted.

## Decisions made while building

- A contact added as a Customer gets a "Became a customer" entry, the same as one changed to Customer by hand.
- The counts on the contact status filter follow the search.
- A click outside a form doesn't close it, so nothing typed is lost by accident.
- Two files the plan didn't list: `backend/app/errors.py` (error responses) and `backend/app/crm/fields.py` (the checks on each field).
- Giving a finished follow-up a new date makes it not done again, so it returns to the dashboard.
- To run two sets of end-to-end tests at once, give each its own `E2E_SLOT` number.

## Review findings

From the review of `mvp` against `main` with `docs/REVIEW.md`, on Dec 31, 2026. All are fixed, and the first four have tests or are part of one. The last was a change to the instructions above.

| Finding | Level | Status |
|---|---|---|
| After a record is deleted, the Back button shows its page as if it still existed | Important | Fixed |
| A finished follow-up that gets a new date stays finished, so it never shows on the dashboard | Nit | Fixed |
| The test that the real database is untouched doesn't look at `accountable.db-wal`, where new changes go first | Nit | Fixed |
| An address such as `/deals/abc` says "Some details need fixing" in place of "Deal not found" | Nit | Fixed |
| Copying only `accountable.db` can miss recent changes if the app was stopped by force, as it is on Windows | Nit | Fixed |

From a second review of the same branch, also on Dec 31, 2026. All are fixed and have tests:

| Finding | Level | Status |
|---|---|---|
| `npm test` fails in the first days of a month: a test in `e2e/dashboard.spec.ts` expects "1 deals" when the page says "1 deal" | Important | Fixed |
| On the board, a refresh after a failed move can arrive late and undo a later move on the screen, though it was saved | Nit | Fixed |
| A website with another address inside it, such as `example.com/?u=http://x.com`, is refused | Nit | Fixed |
| A very long number in the address, such as `/deals/99999999999999999999`, says the app isn't responding | Nit | Fixed |
| An unknown sort in the address leaves the table on an error that "Try again" can't fix | Nit | Fixed |

From a third review, also on Dec 31, 2026. All are fixed and have tests:

| Finding | Level | Status |
|---|---|---|
| Typing a day or month that starts with 0 into "When it happened" can save a different date, with no warning | Important | Fixed |
| A test in `backend/tests/test_timelines.py` fails in time zones from India eastwards | Nit | Fixed |
| A very long negative number in the address, such as `/deals/-99999999999999999999`, says the app isn't responding | Nit | Fixed |

From a fourth review, also on Dec 31, 2026. Both are fixed and have tests:

| Finding | Level | Status |
|---|---|---|
| A half-typed follow-up date is saved as no follow-up, with no warning. Editing an activity can remove its follow-up the same way | Important | Fixed |
| A deal's value typed with a comma for cents, such as `12,50`, is saved as $1,250 | Nit | Fixed |

From the review of `dark-mode` against `main`, on Jan 1, 2027:

| Finding | Level | Status |
|---|---|---|
| In dark mode, a card being dragged on the board has no visible edge over other cards, because both are black | Nit | Open |

From trying out the `ui-check` and `reviewer` subagents, on Jan 1, 2027:

| Finding | Level | Status |
|---|---|---|
| When revenue falls to a low figure this month, the line on the dashboard runs through its "so far" label | Nit | Fixed |
| The rule in `docs/REVIEW.md` about typed input doesn't allow for intended tidying, such as removing spaces | Nit | Fixed |

## Not proven

- `npm run dev` on Windows and Linux. It was written to work there, but has only been run on a Mac. The same goes for `npm run check`.

## Next

- The owner tries the app and gives the final OK (success criterion 9 in `docs/changes/mvp/intent.md`).
