# Spec: the Accountable MVP

This spec covers the requirements and design of the MVP described in `docs/intent.md`. The look follows the brand skill (`.claude/skills/brand/`), which comes before any general design guidance. Where this spec and the intent disagree, the intent wins. Report the disagreement so this spec gets fixed.

## Concerns

These were raised when the spec was written. The owner accepted every proposed answer on Dec 24, 2026, so each one below is now a decision. The rest of the spec refers to them by number.

### Decided by the owner

1. **Stage colors.** The brand has five colors and the pipeline has six stages. Won and Lost also mean something on their own. The stages use these colors:

   | Stage | Color |
   |---|---|
   | New | Marigold |
   | Qualified | Cerulean |
   | Proposal | Coral |
   | Negotiation | a deeper Raspberry |
   | Won | Sea Green |
   | Lost | grey |

   The brand colors were run through a palette checker. Coral looks too much like Marigold and like Raspberry when they sit side by side, so this order keeps Coral away from both. Every stage color always appears next to the stage's name, so nobody has to tell stages apart by color alone.
2. **How money is written.** The brand says money is always shown with its currency. The MVP only uses US dollars, so the $ sign counts as the currency: "$12,500" in tables, and "$1.2M" or "$84K" in dashboard figures. The "USD" code isn't written out.
3. **What the funnel shows.** "How much value reaches each stage" means: each bar is the value of the deals at that stage or a later one, counting open deals plus deals won in the last 12 months. That way the funnel always narrows from New to Won. Lost deals are left out because the app doesn't record how far they got before they were lost. A plain bar of the open value in each stage was turned down, because it doesn't always narrow like a funnel.
4. **Contact timelines follow the current main contact.** A deal's entries show on the timeline of whoever is its main contact now. If you change a deal's main contact, its whole history moves to the new person's timeline. Keeping each entry with whoever was main contact when it was logged was turned down: it's more work, and not worth it for one user.

### Calls made in the spec, accepted by the owner

5. **Fonts are bundled with the app.** The brand fonts come from npm packages (Fontsource) instead of the Google Fonts website, because the intent says the app needs no internet connection. They're the same fonts.
6. **The first start needs some setup and an internet connection.** Node 24 or later and uv have to be installed once. The first `npm run dev` downloads the packages, which needs the internet. After that, the app works offline. `docs/STATUS.md` will explain both steps in plain words.
7. **Automatic entries can't be edited or deleted.** These are the stage changes and "Became a customer", and locking them keeps the history true. They're removed only when their deal or contact is deleted.
8. **A contact set to Customer by hand also gets a "Became a customer" entry,** the same as when a won deal does it.
9. **A deal needs a close date.** A new deal gets a close date 30 days from today, or today if it's added in the Won or Lost column.
10. **Contacts have one Name field,** with no separate first and last name. Sorting by name therefore sorts by first name.
11. **Deal values are whole dollars,** with no cents.
12. **Any contact can be a deal's main contact.** The picker lists the contacts of the deal's organization first.
13. **Small text uses deeper versions of Cerulean and Raspberry.** White text on the brand's Cerulean has a contrast ratio of 3.96:1, and on Raspberry 3.62:1. Small text needs 4.5:1. So small text on those colors, and links, use deeper versions that reach 5:1. Large text and filled shapes keep the brand values. Sea Green, Marigold and Coral text are darkened as the brand asks.
14. **The board might be slow with a lot of data.** The board shows every open deal. With the large data set, that's several hundred cards, which may take a while to draw. If it misses the one-second target, columns will load their cards as you scroll.

## Requirements

### Records

**Organization**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Website | Optional. If it has no `https://`, one is added. Shown as a link that opens in a new tab |
| Industry | Optional free text. The field suggests industries already in use |
| Notes | Optional, several lines |

**Contact**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Email | Optional, must look like an email address |
| Phone | Optional free text |
| Job title | Optional |
| Organization | Optional |
| Status | Lead, Qualified or Customer. Lead to begin with |

**Deal**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Organization | Required |
| Main contact | Optional |
| Stage | New, Qualified, Proposal, Negotiation, Won or Lost. Starts as New, or as the stage of the column it was added in |
| Value | Required, whole US dollars, from 0 to 100,000,000 |
| Probability of close | Whole percent from 0 to 100. Starts at the stage's usual figure |
| Close date | Required. 30 days from today for a new open deal. Today for a new Won or Lost deal |
| Place on the board | Kept for each deal, and set by dragging |

The open stages are New, Qualified, Proposal and Negotiation. Won and Lost are the closed stages.

**Activity**

| Field | Rules |
|---|---|
| Type | Note, Call or Email. The app also adds two automatic types: Stage change and Became a customer |
| Logged on | Exactly one contact or one deal |
| Description | Required for notes, calls and emails, up to 5,000 characters |
| When it happened | Date and time. Now, unless changed |
| Follow-up date | Optional, a date with no time |
| Done | Applies only to follow-ups. Not done to begin with |

### Rules

**Changing a deal's stage.** These rules apply however the stage changes: by dragging a card, in the edit form or with the stage control on the deal's page.

1. The deal takes the new stage's usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. If the same save also sets the probability by hand, the hand-set figure is used. A hand-set probability is kept until the stage next changes.
2. If the new stage is Won or Lost, the close date becomes today, unless the same save sets a close date. Moving a deal back to an open stage leaves its close date alone.
3. An entry reading "Moved from Proposal to Negotiation" is added to the deal's timeline. It appears in the dashboard's recent activity too.
4. If the new stage is Won and the main contact isn't a customer yet, they become one, and "Became a customer when Acme renewal was won" is added to their timeline. Moving the deal out of Won doesn't change them back.
5. A deal created straight into Won follows rules 2 and 4. Creating a deal doesn't add a stage-change entry, since nothing moved.
6. Dragging a card within its own column changes only its place in the column.

**Late deals.** A deal is late when it's in an open stage and its close date is before today. A late deal is marked "Late" in the Deals table, on its pipeline card and on its page.

**Customers.** Whenever a contact becomes a customer, whether by a won deal or by hand, "Became a customer" is added to their timeline.

**Timelines.** Entries are listed newest first, by when they happened. Each entry says what it was logged on ("Call with Dana Reyes" or "Note on Acme renewal"). An entry never appears twice in one timeline.

- A deal's timeline has the entries logged on that deal, including its stage changes.
- A contact's timeline has the entries logged on them, plus the entries of every deal they're the main contact on now.
- An organization's timeline has the entries of its deals, plus the entries logged directly on its contacts.
- Notes, calls and emails can be edited and deleted from any timeline they appear in. Automatic entries can't (concern 7).

**Follow-ups.** A follow-up is an activity that has a follow-up date and isn't done.

- The dashboard sorts follow-ups into three groups: overdue (date before today), due today, and due in the next 7 days (tomorrow up to 7 days from today). Later ones aren't shown until they're within those 7 days.
- A follow-up can be marked done on the dashboard or in a timeline, and marked not done again in a timeline. Once it's done, it leaves the dashboard.
- Automatic entries can't have follow-ups.

**Deleting.** Every delete asks first. The dialog names the record and says what will happen to the records linked to it, with counts.

- Deleting an organization also deletes its deals and their activities. Its contacts are kept, with no organization. The dialog reads, for example: "Delete Northwind Logistics? This also deletes its 3 deals and their 14 activities. Its 5 contacts are kept, with no organization."
- Deleting a contact also deletes the activities logged on them. Deals they were the main contact on are kept, with no main contact.
- Deleting a deal also deletes its activities.
- Deleting an activity asks first too.

**The board.**

- There's one column per stage, in order from New to Lost.
- The open columns show every deal in their stage. The Won and Lost columns show only deals whose close date is within the last 30 days, or later.
- Within a column, cards are in the order you left them. A dropped card stays exactly where you dropped it, including after a refresh.
- A new deal, or a deal whose stage was changed somewhere other than the board, goes to the top of its column.
- Each column shows how many cards it has, their total value and their expected revenue (each deal's value times its probability).
- The board's header shows the same three figures for all open deals.
- All of these figures update as soon as a card is dropped, before the save finishes. If the save fails, the card goes back to where it was and a message says why.

**"Today".** "Today" means the date on the computer running the app, in its time zone.

### Screens

**App shell.** A sidebar with the Accountable wordmark and links to the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The current section is highlighted. Each page has a header with its title and its main action (such as "Add contact"). The browser tab reads "Contacts - Accountable" and so on.

**Dashboard** (`/`). All figures come from the data, and "last 12 months" means this month and the 11 before it.

- **Four figures across the top:**
  - Won this month: revenue won (the value of Won deals with a close date this month), the number of deals, and the change from last month.
  - Open pipeline: the total value of the open deals, and how many there are.
  - Expected revenue: the sum of each open deal's value times its probability.
  - Follow-ups: how many are overdue, and how many are due today.
- **Line chart:** revenue won each month over the last 12 months. The current month is marked "so far".
- **Bar chart:** the number of deals won each month over the same 12 months.
- **Funnel:** for each stage from New to Won, the value and the number of deals that reached it (concern 3).
- **Follow-ups:** overdue, today and next 7 days, as described above. Each one shows its description and the contact or deal it's on (as a link), and has a checkbox to mark it done.
- **Recent activity:** the 10 newest timeline entries from across the app, with links to their records.

**Tables** (Organizations, Contacts and Deals). They all work the same way.

- Search covers the listed text fields, ignores case and matches any part of a word. It runs as you type, after a short pause.
- Click a column heading to sort by it, and click again to reverse the order. Each table is sorted by name to begin with.
- 25 rows per page, which can be changed to 50 or 100. The page shows "1-25 of 1,240", with previous and next buttons.
- The search, sort, page and filter are kept in the address, so a refresh or the back button returns to the same view.
- Clicking a row opens the record's page. Each row also has Edit and Delete in a row menu.
- The page header has an Add button.
- If nothing matches the search, the table says so and offers to clear it.

| Table | Columns | Searches |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, industry, website |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, phone, job title, organization name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization name, main contact name |

The Contacts table also has a status filter: All, Lead, Qualified and Customer, each with its count. When you add a contact while the filter is on Lead, the new contact starts as a Lead.

**Organization page** (`/organizations/:id`):

- The name, industry, website and notes, with Edit and Delete.
- Its contacts (name, job title and status), with "Add contact", which fills in this organization.
- Its deals (name, stage, value, close date and a Late mark), with "Add deal", which fills in this organization.
- Its timeline.

**Contact page** (`/contacts/:id`):

- The name, status, job title, email (as a mailto link) and phone, with Edit and Delete.
- Their organization, as a link.
- The deals they're the main contact on.
- A box for logging an activity, then their timeline.

**Deal page** (`/deals/:id`):

- The name, a Late mark if it's late, and Edit and Delete.
- The value, probability, expected revenue and close date.
- The organization and the main contact, as links.
- A stage control, a row of the six stages. Clicking a stage moves the deal there, and the stage-change rules apply.
- A box for logging an activity, then its timeline.

**Logging an activity.** The box is at the top of a contact's or deal's timeline.

- A choice of Note, Call or Email, a description, when it happened (now unless changed) and an optional follow-up date.
- Saving adds the entry to the top of the timeline.
- Editing an entry opens the same fields in place.

**Pipeline** (`/pipeline`):

- The board described in the board rules. The header shows the totals for the open deals.
- Each column header shows the stage name with its color, the count, the total value and the expected revenue, and has a "+" for adding a deal at that stage.
- Each card shows the deal's name, organization, value, close date and the main contact's name, plus a Late mark when it applies.
- Clicking a card opens the deal. Cards can also be moved with the keyboard.
- Columns scroll on their own when they're longer than the screen.

**Forms.** Adding and editing open in a dialog over the page.

- Required fields are marked. Problems are shown under the field they belong to, in plain words ("Enter a name").
- The organization and main contact pickers can be searched by typing.
- In the deal form, changing the stage fills in that stage's probability and, for Won or Lost, today's date. You can still change both before saving.
- Escape or Cancel closes the dialog without saving.
- A short message confirms each save and each delete.

### Sample data

The sample data is for a small B2B software company that sells annual subscriptions and onboarding to mid-sized businesses. The data is generated from a fixed seed, so it comes out the same every time. Its dates are set relative to the day it's loaded, so it never looks out of date.

- About 40 organizations in 8 industries. The names are made up and don't belong to any real company.
- About 120 contacts, with leads, qualified contacts and customers.
- About 90 deals, mostly worth between $5,000 and $120,000:
  - Open deals at every stage, some due in the months ahead and a few late.
  - Won and lost deals spread over the past 12 months, some of them within the last 30 days.
  - A believable stage history in each deal's timeline.
- About 400 activities, with some follow-ups overdue, some due today and some due in the next 7 days.
- A large data set, loaded on request, for checking speed: about 2,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities.

### Running it

- `npm run dev` does the following:
  1. Installs any missing packages, then creates the database and fills it with the sample data if it doesn't exist yet.
  2. Starts the backend and the frontend.
  3. Waits until both respond, then prints "Accountable is running at http://localhost:5173" and opens that address in the default browser.

  Ctrl+C stops both. If a port is already in use, it says which one and stops.
- `npm run seed` resets the database to the sample data. `npm run seed -- --large` loads the large data set instead.
- `npm test` runs every test, using a database of its own.
- These commands work the same way on Mac, Linux and Windows.
- The app only accepts connections from the same computer.
- Every change is saved as soon as it's made.

### Speed

With the large data set loaded, every page opens, and every search, sort and page change responds, in under one second on a typical laptop. An end-to-end test checks this.

### Not in the MVP

As listed in the intent:

- Sign-in, user accounts or several users.
- Dark mode, or a layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.

## Design

### Architecture

- **Backend:** FastAPI in `backend/`, run with `uv run`.
  - It serves a JSON API under `/api` on `127.0.0.1:8000`.
  - It uses SQLAlchemy Core with no raw SQL, and Pydantic models for requests and responses.
  - The rules above live in one place in the backend. Every route that changes a stage goes through the same function.
  - Functions that depend on the date take "today" as a parameter, so tests can fix the date.
- **Database:** a SQLite file at `data/accountable.db`, which git ignores. An environment variable, `ACCOUNTABLE_DB_PATH`, points the app at another file, which is how the tests get their own database.
  - Every connection turns foreign keys on, and uses write-ahead logging.
  - Tables are created from the SQLAlchemy metadata. The design sticks to what Postgres also supports, so moving to Supabase later is straightforward.
- **Frontend:** React, TypeScript and Vite in `frontend/`, served on `127.0.0.1:5173`. Vite passes `/api` requests to the backend.
- **Dev script:** `scripts/dev.mjs` is a Node script that starts the backend and the frontend, waits for both, prints the address and opens the browser. Up to the point where it installs packages, it uses only what comes with Node, so it works on a fresh checkout.

### Data model

| Table | Columns |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at, updated_at |
| `contacts` | id, name, email, phone, job_title, organization_id (foreign key, set to null when the organization is deleted), status, created_at, updated_at |
| `deals` | id, name, organization_id (foreign key, required, deleted with the organization), main_contact_id (foreign key, set to null when the contact is deleted), stage, value, probability, close_date, position, created_at, updated_at |
| `activities` | id, kind, contact_id (foreign key, deleted with the contact), deal_id (foreign key, deleted with the deal), description, occurred_at, follow_up_date, done, from_stage, to_stage, created_at, updated_at |

- **Constraints in the database:**
  - Each activity has exactly one of `contact_id` and `deal_id`.
  - Stage, status and kind are limited to their allowed values.
  - Value is 0 or more, and probability is from 0 to 100.
- **Deletes:** linked records are handled by these foreign-key rules, and tests check each one.
- **Indexes** on:
  - every foreign key
  - the name columns
  - `contacts.status`
  - `deals (stage, position)` and `deals.close_date`
  - `activities.occurred_at`
  - follow-ups that aren't done, by `follow_up_date`
- **Dates and times:** `occurred_at` is stored in UTC and shown in local time. Dates with no time are stored as dates.
- **Board order:** `position` is a whole number within each stage. A move is sent as "put this deal in this stage, just above that deal" (or at the bottom). The server then renumbers that stage's deals in one transaction. Describing a move this way still works when the Won and Lost columns are hiding older cards.

### API

| Method and path | What it does |
|---|---|
| `GET /api/health` | Says the backend is ready, for the dev script and the tests |
| `GET /api/dashboard` | Every dashboard figure in one response |
| `GET /api/organizations` | `search`, `sort`, `dir`, `page`, `page_size`. Returns `{items, total, page, page_size}` |
| `POST /api/organizations` | Creates an organization |
| `GET /api/organizations/{id}` | The organization, with its contacts and deals |
| `PATCH /api/organizations/{id}` | Changes an organization |
| `DELETE /api/organizations/{id}` | Deletes an organization |
| `GET /api/organizations/{id}/delete-impact` | The counts the delete dialog shows |
| `GET /api/organizations/{id}/timeline` | 50 entries at a time, older ones with `before` |
| `GET /api/industries` | The industries in use, for suggestions |
| `/api/contacts...` | The same as organizations, plus a `status` filter and status counts |
| `/api/deals...` | The same as organizations |
| `GET /api/pipeline` | The columns, with their cards and totals |
| `POST /api/deals/{id}/move` | `{stage, before_id}` |
| `POST /api/activities` | Logs an activity on a contact or a deal |
| `PATCH /api/activities/{id}` | Changes an activity, including marking it done |
| `DELETE /api/activities/{id}` | Deletes an activity |

- A rejected request returns a 422 with a message for each field, and the form shows each message under its field.
- A missing record returns a 404. The page then says the record no longer exists and links back to its table.

### Frontend

These are mature, widely used libraries:

| Job | Library |
|---|---|
| Pages and addresses | React Router |
| Loading data, caching, and updating the board before the save finishes | TanStack Query |
| Tables, with sorting and paging done on the server | TanStack Table |
| Charts | Recharts |
| Dragging on the board, by mouse and keyboard | dnd-kit |
| Forms and checking their fields | React Hook Form with Zod |
| Dialogs, menus, select boxes and tooltips that work well with a keyboard and screen readers | Radix UI |
| Save and error messages | Sonner |
| Icons | Lucide |
| Styling, with the brand's colors and sizes as CSS variables | Tailwind CSS |
| Fonts | Fontsource |

The brand's colors and sizes are named variables in one file, so dark mode can later be added by swapping their values.

### Look

**Fonts.** All three are bundled with the app.

- **Instrument Sans** for headings and body text:

  | Use | Size and weight |
  |---|---|
  | Page titles | 28px, 600 |
  | Section headings | 18px, 600 |
  | Body text | 14px, 400 |
  | Small labels | 12px, 500 |

- **JetBrains Mono** for money, counts, percentages and dates in tables and figures, using its fixed-width digits so columns of numbers line up.
- **Instrument Serif** for one accent only: the dashboard's short greeting line, such as "Good morning. Here's where sales stand."

**Colors**

| Name | Hex | Used for |
|---|---|---|
| Midnight | `#073B4C` | Main text, headings and the text on Sea Green, Marigold and Coral |
| Muted ink | `#4A707C` | Secondary text and labels. 5.4:1 on white |
| Page | `#F0F4F5` | Page background, and the fill of input fields on white panels |
| White | `#FFFFFF` | Panels, cards and dialogs |
| Sea Green | `#06D6A0` | Main buttons (with Midnight text), Won, and the revenue charts |
| Marigold | `#FFC145` | New stage, and the "due today" mark |
| Coral | `#F78C6B` | Proposal stage |
| Cerulean | `#118AB2` | Qualified stage, the focus ring and information |
| Raspberry | `#EF476F` | Alerts: Late and Overdue marks |
| Lost grey | `#7F979F` | Lost stage |

**Deeper versions, for small text and for white text on a color.** Each reaches at least 4.5:1 on the page background.

| Color | Deeper version |
|---|---|
| Sea Green | `#047E5E` |
| Marigold | `#8C6A26` |
| Coral | `#A35C47` |
| Cerulean | `#0F789B`, also used for links |
| Raspberry | `#C63B5C`, also used for the Negotiation stage and the Delete button |

**Light tints, for chips with Midnight text on them** (above 9:1):

| Color | Tint |
|---|---|
| Sea Green | `#D2F8EE` |
| Marigold | `#FFF4DE` |
| Coral | `#FEEAE4` |
| Cerulean | `#D4EAF1` |
| Raspberry | `#FCDEE5` |

**Contact statuses** are shown as chips with their name always written on them:

| Status | Chip |
|---|---|
| Lead | Cerulean tint |
| Qualified | Marigold tint |
| Customer | Sea Green tint |

**Warnings** always come with an icon and a word as well as a color:

| Warning | Color | Icon and word |
|---|---|---|
| Late or overdue | Raspberry | Alert icon and "Late" or "Overdue" |
| Due today | Deep Marigold | Clock icon and "Today" |

**Surfaces and shapes**

- The page background is `#F0F4F5`, with white panels on it.
- Corners are rounded: 12px on panels, 10px on cards, and 8px on buttons and input fields.
- Panels have no outline and no shadow. Only things that float get a soft shadow: menus, dialogs and a card being dragged.
- There are no borders on one edge of a panel, and no line across the top of the page.
- Input fields are shown by their fill. When one has focus, it gets a 2px Cerulean ring.
- Tables have no lines between rows. Rows are spaced out, and a row gets a light fill when the pointer is over it.
- Spacing is on a 4px grid.
- No gradient fills.
- The layout is designed for screens from 1280px wide. Below that, the sidebar folds into icons.

**Charts**

- **Line chart:** a 2px line in deep Sea Green, with a 10% flat Sea Green fill under it.
- **Bar chart:** Sea Green bars with rounded tops (4px) and a 2px gap between bars.
- **Funnel:** each stage's bar in its stage color, labeled directly with its name and value.
- **All charts:**
  - Grid lines and axes stay faint.
  - Hovering shows a tooltip with the exact figure and month.
  - There's never a second y-axis.
  - Each chart shows one series, so it needs no legend.
  - Labels use the text colors, never the series color.

**States**

- While data loads, its panel shows a light placeholder in the shape of the content. Nothing jumps when the data arrives.
- Empty states say what's missing in one line and offer the next step, such as "No follow-ups due this week."
- If something fails, a message says what went wrong in plain words and offers to try again.

**Writing**

- Labels are short and in sentence case.
- Plain business English, with no jargon and no exclamation marks.
- Dates read "Mar 12, 2026". Recent activity says "2 hours ago", with the full date and time on hover.
- Money is written as in concern 2.

### Testing

- **pytest (backend):**
  - every rule in this spec, with "today" fixed
  - every delete and what it does to linked records
  - the timelines: deal entries mirrored on the main contact, and the organization's timeline with nothing repeated
  - the follow-up windows
  - each dashboard figure, worked out from a small known data set
  - board moves and the order they leave
  - search, sort and paging
  - checks on each field
- **Vitest (frontend):**
  - money and date formatting
  - form checks
  - the stage, status and Late marks
  - keeping the table's state in the address
- **Playwright Test (end to end):**
  - Runs in the installed Chrome. Starts its own backend and frontend on other ports, with its own database.
  - One test for each success criterion in the intent: adding, searching, sorting, editing and deleting in each table; the delete dialogs; dragging on the board and the totals changing; timelines; follow-ups on the dashboard; a won deal making its contact a customer; persistence after a refresh and a restart; and the reset.
  - The speed test loads the large data set and times each page, search and sort.
  - Every test fails if the browser's console shows an error.

### Mockups

Three mockups of the dashboard and the pipeline are in `docs/mockups/`, all using the same sample figures: `1-roomy` (Midnight sidebar), `2-compact` (light sidebar) and `3-wide` (navigation along the top).

**The owner chose mockup 2, with the board colors from mockup 3,** on Dec 24, 2026. `2-compact.html` now shows the combined design, and it's the one to build from.

- **What was chosen:** the owner liked mockup 2 overall and preferred mockup 3's colors on the board.
- **What mockup 2 offers:** the dashboard's figures, charts, follow-ups and recent activity all fit on one 1440x900 screen, which suits someone who uses it all day.

What this settles:

- **Sidebar:** white, 176px wide. The current section has a Cerulean tint behind it.
- **Dashboard:** the four figures share one panel. Below are three columns: the charts and funnel, the follow-ups, and recent activity. The line chart sits above the bar chart and they share one month axis.
- **Funnel:** left-aligned bars, with each stage's name, value and number of deals beside its bar.
- **Board:** each column has a header filled with its stage color, over a column in that color's light tint, with compact white cards. Lost uses the tint `#E1E8EA`.
- **Column names** are 19px bold, large enough to be read on the brand colors. They're white on Cerulean and deep Raspberry, and Midnight on the rest. The figures below them are Midnight on the tint.
- **Section headings** are 16px on this denser layout, in place of 18px.
