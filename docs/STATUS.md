The MVP is built and waiting for the owner's try-out and final OK.

## Running Accountable

**The first time only,** with an internet connection:

1. Install Node 24 or later from https://nodejs.org.
2. Install uv from https://docs.astral.sh/uv/getting-started/installation.
3. Open a terminal in this folder.

**Every time:** run `npm run dev`. It opens http://localhost:5173 in your browser once the app is ready. The first start also downloads the packages and creates the sample data. After that, no internet connection is needed. Press Ctrl+C in the terminal to stop.

| Command | What it does |
|---|---|
| `npm run dev` | Starts Accountable |
| `npm run seed` | Resets the data to the sample data. **Your own changes are lost** |
| `npm run seed -- --large` | Loads the large data set for checking speed. Your own changes are lost here too |
| `npm test` | Runs every unit and end-to-end test, and fails if any of them fail. Needs Google Chrome, takes about a minute and never touches your data |

Your data is in one file, `data/accountable.db`. To keep a copy, stop the app and copy that file.

## Done

- **Plan and design:** `docs/intent.md`, `docs/spec.md`, the mockups in `docs/mockups/` (number 2 was chosen) and `docs/plan.md`.
- **Build, all eight phases of `docs/plan.md`:** the dev command, the database and rules, the sample data, the API, the tables, the record pages, the pipeline and the dashboard.
- **Tests:** 269 backend tests, 127 frontend tests and 44 end-to-end tests in Chrome.
- **Speed:** with the large data set, every page, search, sort and page change took under 0.3 seconds. The board draws all of its cards within that time, so it doesn't need to load them as you scroll (concern 14 in the spec).
- **Compared with the chosen mockup:** with the mockup's own data in the app, the text on the pipeline matches it to within 1px. The dashboard does too, apart from 1-3px in the row of figures, where the app keeps the four labels level.
- **Checked in Chrome:** every section at 1280x800 and 1440x900, and the setup on a fresh copy of the repo.

## Decisions made while building

- A contact added as a Customer gets a "Became a customer" entry, the same as one changed to Customer by hand.
- The counts on the contact status filter follow the search.
- A click outside a form doesn't close it, so nothing typed is lost by accident.
- Two files the plan didn't list: `backend/app/errors.py` (error responses) and `backend/app/crm/fields.py` (the checks on each field).
- To run two sets of end-to-end tests at once, give each its own `E2E_SLOT` number.

## Not proven

- `npm run dev` on Windows and Linux. It was written to work there, but has only been run on a Mac.

## Next

- The owner tries the app and gives the final OK (success criterion 9 in `docs/intent.md`).
