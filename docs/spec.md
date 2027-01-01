# Spec: Accountable

This spec describes the whole product as it is today: what it's for, what it does and how it's built. It's the authority on what Accountable should do. If the code and this spec disagree, one of them is wrong: report it so it gets fixed.

A change to the product updates this spec on the same branch, so that it always describes the product as it will be once that branch is merged. The reasons for a change and the steps to build it are in its folder, `docs/changes/<branch name>/`.

The look follows the brand skill (`.claude/skills/brand/`), which comes before any general design guidance.

## Purpose

### The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### The product

Accountable is a business management system. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday essentials really well. It will grow into a full Business OS, including ERP. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections: a dashboard, organizations, contacts, deals and a pipeline board. It keeps four kinds of record:

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with. A lead is a contact with the Lead status, so there's no separate list of leads.
- **Deal:** a potential sale to an organization.
- **Activity:** something that happened, or needs to happen, with a contact or deal.

### Who uses it

One salesperson at a small B2B software company, every day, on a laptop or desktop. No other systems are connected to it.

### What it doesn't do

- Sign-in, user accounts, several users, or a record of who did what.
- Access from any computer other than the one it runs on.
- A layout for phones.
- Following the device's own dark mode setting. Dark mode is chosen in the app.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.

## Decisions

Choices that aren't obvious, with their reasons. The rest of the spec refers to them by number. Older documents call them concerns, with the same numbers, so keep the numbers as they are and add new decisions at the end.

1. **Stage colors.** The brand has five colors and the pipeline has six stages, and Won and Lost also mean something on their own. The stages use these colors:

   | Stage | Color |
   |---|---|
   | New | Marigold |
   | Qualified | Cerulean |
   | Proposal | Coral |
   | Negotiation | a deeper Raspberry |
   | Won | Sea Green |
   | Lost | grey |

   Coral looks too much like Marigold and like Raspberry when they sit side by side, so this order keeps it away from both. A stage color always appears next to the stage's name, so nobody has to tell stages apart by color alone.
2. **How money is written.** The $ sign counts as the currency the brand asks for, because US dollars are the only one: "$12,500" in full, and "$1.2M" or "$84K" in dashboard figures. The "USD" code isn't written out.
3. **What the funnel shows.** Each bar is the value of the deals at that stage or a later one, counting open deals plus deals won in the last 12 months. That way the funnel never widens from New to Won. Lost deals are left out, because a deal doesn't keep how far it got before it was lost. A plain bar of the open value in each stage was turned down, because it doesn't always narrow like a funnel.
4. **Contact timelines follow the current main contact.** If you change a deal's main contact, its whole history moves to the new person's timeline. Keeping each entry with whoever was main contact at the time was turned down: it's more work, and not worth it for one user.
5. **Fonts are bundled with the app.** They come from npm packages (Fontsource) instead of the Google Fonts website, because the app has to work without an internet connection.
6. **The first start needs some setup and an internet connection.** Node 24 or later and uv are installed once, and the first `npm run dev` downloads the packages. After that, the app works offline. `docs/STATUS.md` has the steps.
7. **Automatic entries can't be edited or deleted.** These are the stage changes and "Became a customer", and locking them keeps the history true. They're removed only when their deal or contact is deleted.
8. **A contact set to Customer by hand also gets a "Became a customer" entry,** the same as when a won deal does it. So does a contact added as a Customer.
9. **A deal needs a close date.** A new deal starts with one 30 days from today, or today if it's added as Won or Lost.
10. **Contacts have one Name field,** with no separate first and last name. Sorting by name therefore sorts by first name.
11. **Deal values are whole dollars,** with no cents.
12. **Any contact can be a deal's main contact.** The picker lists the contacts of the deal's organization first.
13. **Small text uses deeper versions of the brand colors.** White text on the brand's Cerulean has a contrast ratio of 3.96:1, and on Raspberry 3.62:1. Small text needs 4.5:1. Large text and filled shapes can keep the brand values.
14. **The board draws all of its cards at once.** With the large data set that's several hundred cards, and it still takes under a second, so columns don't load their cards as you scroll.
15. **A click outside a dialog doesn't close it,** so nothing typed is lost by accident.
16. **A finished follow-up that gets a new date is no longer done,** so it returns to the dashboard. A new date is something new to do.
17. **The choice of light or dark mode is kept in the browser,** and not in the database. The page can then open in the right mode straight away, with no flash of the other one. A different browser starts in light mode, and `npm run seed` doesn't change the choice.
18. **In dark mode, menus are Midnight.** The brand's dark panels are black, and a shadow can't be seen on black, so a black menu over a black panel would have no visible edge. Dialogs stay black, because the page behind them is covered with see-through Midnight.

## Requirements

### Records

**Organization**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Website | Optional, must look like a web address. If it has no `https://`, one is added. Shown without it, as a link that opens in a new tab |
| Industry | Optional free text. The field suggests industries already in use |
| Notes | Optional, several lines |

**Contact**

| Field | Rules |
|---|---|
| Name | Required, up to 200 characters |
| Email | Optional, must look like an email address |
| Phone | Optional free text |
| Job title | Optional |
| Organization | Optional, for people who work for themselves |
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
| Close date | Required, expected or actual. Starts as decision 9 says |
| Place on the board | Kept for each deal, and set by dragging |

The open stages are New, Qualified, Proposal and Negotiation. Won and Lost are the closed stages.

**Activity**

| Field | Rules |
|---|---|
| Type | Note, Call or Email. The app also adds two automatic types: Stage change and Became a customer |
| Logged on | Exactly one contact or one deal |
| Description | Required, up to 5,000 characters |
| When it happened | Date and time. Now, unless changed |
| Follow-up date | Optional, a date with no time |
| Done | Applies only to follow-ups. Not done to begin with |

### Rules

**Changing a deal's stage.** These rules apply however the stage changes: by dragging a card, in the edit form or with the stage control on the deal's page.

1. The deal takes the new stage's usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. If the same save also sets the probability by hand, the hand-set figure is used. A hand-set probability is kept until the stage next changes.
2. If the new stage is Won or Lost, the close date becomes today, unless the same save sets a close date. Moving a deal back to an open stage leaves its close date alone.
3. An entry reading "Moved from Proposal to Negotiation" is added to the deal's timeline.
4. If the new stage is Won and the main contact isn't a customer yet, they become one, and "Became a customer when Acme renewal was won" is added to their timeline. Moving the deal out of Won doesn't change them back.
5. A deal created straight into Won follows rule 4. Creating a deal doesn't add a stage-change entry, since nothing moved.
6. Dragging a card within its own column changes only its place in the column.

**Late deals.** A deal is late when it's in an open stage and its close date is before today. A late deal is marked "Late" in the Deals table, on its pipeline card, on its own page, and in the deals listed on its organization's and main contact's pages.

**Customers.** Whenever a contact becomes a customer, whether by a won deal or by hand, an entry is added to their timeline (decision 8).

**Timelines.** Entries are listed newest first, by when they happened. Each entry links to what it was logged on ("Call with Dana Reyes" or "Note on Acme renewal"). An entry never appears twice in one timeline. The newest 50 are shown, and a button shows older ones.

- A deal's timeline has the entries logged on that deal, including its stage changes.
- A contact's timeline has the entries logged on them, plus the entries of every deal they're the main contact on now (decision 4).
- An organization's timeline has the entries of its deals, plus the entries logged directly on its contacts.
- Notes, calls and emails can be edited and deleted from any timeline they appear in. Automatic entries can't (decision 7).

**Follow-ups.** A follow-up is an activity that has a follow-up date and isn't done.

- The dashboard sorts follow-ups into three groups: overdue (date before today), due today, and due in the next 7 days (tomorrow up to 7 days from today). Later ones aren't shown until they're within those 7 days.
- A follow-up can be marked done on the dashboard or in a timeline, and marked not done again in a timeline. Once it's done, it leaves the dashboard.
- A new date makes a finished follow-up not done again (decision 16). Removing the date removes the follow-up.
- Automatic entries can't have follow-ups.

**Deleting.** Every delete asks first. The dialog names the record and says what will happen to the records linked to it, with counts.

- Deleting an organization also deletes its deals and their activities. Its contacts are kept, with no organization. The dialog reads, for example: "Delete Northwind Logistics? This also deletes its 3 deals and their 14 activities. Its 5 contacts are kept, with no organization."
- Deleting a contact also deletes the activities logged on them. Deals they were the main contact on are kept, with no main contact.
- Deleting a deal also deletes its activities.
- Deleting an activity asks first too.
- Deleting a record from its own page goes back to its table.

**The board.**

- There's one column per stage, in order from New to Lost.
- The open columns show every deal in their stage. The Won and Lost columns show only deals whose close date is 30 days ago or later. Older ones are still in the Deals table and on the dashboard.
- Within a column, cards are in the order you left them. A dropped card stays exactly where you dropped it, including after a refresh.
- A new deal, or a deal whose stage was changed somewhere other than the board, goes to the top of its column.
- Each column shows how many cards it has, their total value and their expected revenue (each deal's value times its probability).
- The board's header shows the same three figures for all open deals.
- All of these figures update as soon as a card is dropped, before the save finishes. If the save fails, the card goes back to where it was and a message says why.

**"Today".** "Today" means the date on the computer running the app, in its time zone.

### Screens

**App shell.** A sidebar with the Accountable wordmark and links to the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The current section is highlighted. Each page has a header with its title and its main action (such as "Add contact"). The browser tab reads "Contacts - Accountable" and so on. An address that doesn't exist shows "Page not found", with a link to the dashboard.

**Light and dark mode.** The app starts in light mode. A button at the bottom of the sidebar, on every page, switches the mode.

- The button names the mode it switches to: a moon icon and "Dark mode" in light mode, a sun icon and "Light mode" in dark mode. When the sidebar is folded, only the icon shows, and the name is still there for screen readers and on hover.
- The whole app changes at once, without reloading: every page, chart, menu, dialog and message, and the browser's own parts such as scrollbars and date fields. Anything half-typed stays. The one exception is the calendar that opens from a date field: Chrome colors it by the device's own light or dark setting, which the app can't change.
- The choice is remembered after a refresh or a restart (decision 17). The page opens in the chosen mode, with no flash of the other one.

**Dashboard** (`/`). The landing page: how sales are going at a glance. All figures come from the data, and "last 12 months" means this month and the 11 before it. The header has a greeting that fits the time of day, and an "Add deal" button.

- **Four figures across the top.** The money figures are short, with the exact amount on hover.
  - Won this month: revenue won (the value of Won deals with a close date this month), the number of deals, and the change from last month.
  - Open pipeline: the total value of the open deals, and how many there are.
  - Expected revenue: the sum of each open deal's value times its probability.
  - Follow-ups: how many are overdue or due today, then each of those counts.
- **Line chart:** revenue won each month over the last 12 months. The current month is marked "so far".
- **Bar chart:** the number of deals won each month over the same 12 months.
- **Funnel:** for each stage from New to Won, the value and the number of deals that reached it (decision 3).
- **Follow-ups:** overdue, today and next 7 days, each with its count. Each follow-up shows its description, its date and the contact or deal it's on (as a link), and has a checkbox to mark it done. A group shows 8 to begin with, and a button shows the rest.
- **Recent activity:** the 10 newest timeline entries from across the app, with links to their records.

**Tables** (Organizations, Contacts and Deals). They all work the same way.

- Search covers the listed text fields, ignores case and matches any part of a word. It runs as you type, after a short pause.
- Click a column heading to sort by it, and click again to reverse the order. Each table is sorted by name to begin with. Blanks always come last. Stages and statuses sort in the order a deal or contact goes through them.
- 25 rows per page, which can be changed to 50 or 100. The page shows "1-25 of 1,240", with previous and next buttons.
- The search, sort, page and filter are kept in the address, so a refresh or the back button returns to the same view. A new search, sort or filter starts again from page 1.
- Clicking a row opens the record's page. Each row also has Edit and Delete in a row menu.
- The page header has an Add button.
- If nothing matches the search, the table says so and offers to clear it.

| Table | Columns | Searches |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name, industry, website |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name, email, phone, job title, organization name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization name, main contact name |

The Contacts table also has a status filter: All, Lead, Qualified and Customer, each with its count. The counts follow the search. A contact added while the filter is on starts with that status.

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
- Saving adds the entry to the timeline, in its place by when it happened.
- Editing an entry opens the same fields in place.
- A half-typed follow-up date is pointed out, and never saved as no follow-up.

**Pipeline** (`/pipeline`):

- The board described in the board rules. The header shows the totals for the open deals, and has an "Add deal" button.
- Each column header shows the stage name with its color, the count, the total value and the expected revenue, and has a "+" for adding a deal at that stage.
- Each card shows the deal's name, organization, value, close date and the main contact's name, plus a Late mark when it applies.
- Clicking a card opens the deal. With the keyboard, Enter opens it, Space picks it up and drops it, the arrow keys move it and Escape puts it back.
- Columns scroll on their own when they're longer than the screen.

**Forms.** Adding and editing records open in a dialog over the page.

- Required fields are marked. Problems are shown under the field they belong to, in plain words ("Enter a name").
- Spaces at the start and end of a text field are removed. If nothing is left, an optional field is saved as empty, and a required one is pointed out.
- The organization and main contact pickers can be searched by typing.
- A deal's value can be typed with a $ sign and commas, such as "$12,500". "12,50" is refused, because it may mean cents.
- In the deal form, changing the stage fills in that stage's probability and, for Won or Lost, today's date. You can still change both before saving. Going back to the stage the deal was saved with brings back its saved figures.
- Escape, Cancel or the close button closes the dialog without saving. A click outside does nothing (decision 15).
- A short message confirms each save and each delete.

### Sample data

The sample data is for a small B2B software company that sells annual subscriptions and onboarding to mid-sized businesses, so every screen looks alive the first time the app starts. It's generated from a fixed seed. Its dates are set relative to the day it's loaded, so it's never out of date when it's loaded.

- 40 organizations in 8 industries. The names are made up, and their addresses end in `.example`, which can't belong to a real company.
- 120 contacts, with leads, qualified contacts and customers.
- 90 deals, worth between $5,000 and $120,000:
  - Open deals at every stage, most due in the months ahead and a few late.
  - Won and lost deals spread over the past 12 months, some of them within the last 30 days.
  - A believable stage history in each deal's timeline.
- 400 activities, with some follow-ups overdue, some due today and some due in the next 7 days.
- A large data set, loaded on request, for checking speed: 2,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities.

### Running it

- `npm run dev` does the following:
  1. Installs any missing packages.
  2. Starts the backend and the frontend. The backend creates the database and fills it with the sample data if it doesn't exist yet.
  3. Waits until both respond, then prints "Accountable is running at http://localhost:5173" and opens that address in the default browser.

  Ctrl+C stops both. If a port is already in use, it says which one and stops.
- `npm run seed` resets the database to the sample data. `npm run seed -- --large` loads the large data set instead.
- `npm test` runs every test, using a database of its own.
- These commands are written to work the same way on Mac, Linux and Windows. `docs/STATUS.md` says where they've been run.
- After the first start, the app needs no internet connection.
- Every change is saved as soon as it's made, and is still there after a refresh or a restart.

### Security

There is no sign-in, so the app only answers the computer it runs on.

- The backend and the frontend listen only on `127.0.0.1`.
- The backend refuses unknown host names and requests sent by other websites, and accepts new records and changes only as JSON.

### Speed

With the large data set loaded, every page opens, and every search, sort and page change responds, in under one second on a typical laptop. An end-to-end test checks this. On GitHub's slower machines the test allows two seconds.

## Design

### Architecture

`docs/TECH_STACK.md` has the stack. This is how the parts fit together.

- **Backend:** FastAPI in `backend/`, run with `uv run`.
  - It serves a JSON API under `/api` on `127.0.0.1:8000`.
  - It uses SQLAlchemy Core with no raw SQL, and Pydantic models for requests and responses.
  - `app/` holds what every part of the business needs. The CRM is one package inside it, `app/crm/`.
  - The rules for stages, customers, late deals and board order live in one place, `app/crm/stages.py`. Every route that changes a stage goes through the same function.
  - `app/clock.py` is the one place that reads the time, so tests can fix the date.
- **Database:** a SQLite file at `data/accountable.db`, which git ignores.
  - Every connection turns foreign keys on, and uses write-ahead logging, so the newest changes can be in a second file beside it.
  - Each request that changes data is one transaction: saved if all goes well, undone if anything fails.
  - Tables are created from the SQLAlchemy metadata. The design sticks to what Postgres also supports, so moving to Supabase later is straightforward.
- **Frontend:** React, TypeScript and Vite in `frontend/`, served on `127.0.0.1:5173`. Vite passes `/api` requests to the backend.
  - `src/components/` and `src/lib/` hold shared parts that know nothing about the CRM. `src/features/` has one folder for each area.
- **Dev script:** `scripts/dev.mjs` is a Node script that uses only what comes with Node, so it works on a fresh checkout.
- **Settings,** all optional environment variables, used mostly by the tests:

  | Variable | What it changes |
  |---|---|
  | `ACCOUNTABLE_DB_PATH` | The database file |
  | `ACCOUNTABLE_PORT` | The frontend's port |
  | `ACCOUNTABLE_API_PORT` | The backend's port |
  | `ACCOUNTABLE_NO_OPEN` | If set, `npm run dev` doesn't open the browser |

**Rules for keeping the code tidy**

- A new business area, such as invoices or the books, gets its own package beside `crm/`, and its own folders in `src/features/`.
- Shared code never imports from `crm/` or `features/`. The only exceptions are `main.py` and `App.tsx`, which put the parts together.
- Code moves into the shared part once two features use it, and not before.
- No extra layers: no repository or service classes, no base classes for records, and no general helpers file. Routes call plain functions.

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
- **Ids:** the id of a deleted record is never given to a new one.
- **Deletes:** linked records are handled by these foreign-key rules, and tests check each one.
- **Indexes** on:
  - every foreign key
  - the name columns
  - `contacts.status`
  - `deals (stage, position)` and `deals.close_date`
  - `activities.occurred_at`
  - follow-ups that aren't done, by `follow_up_date`
- **Dates and times:** `occurred_at` is stored in UTC and shown in local time. Dates with no time are stored as dates.
- **Board order:** `position` is a whole number within each stage. A move is sent as "put this deal in this stage, just above that deal" (or at the bottom). The server then renumbers that stage's deals in one transaction. Describing a move this way still works when the Won and Lost columns are hiding older cards. The browser sends moves one at a time, in order.

### API

| Method and path | What it does |
|---|---|
| `GET /api/health` | Says the backend is ready, for the dev script and the tests |
| `GET /api/dashboard` | Every dashboard figure in one response |
| `GET /api/organizations` | `search`, `sort`, `dir`, `page`, `page_size`. Returns `{items, total, page, page_size}` |
| `POST /api/organizations` | Creates an organization |
| `GET /api/organizations/{id}` | The organization, with its contacts and deals |
| `PATCH /api/organizations/{id}` | Changes an organization. Only the fields that are sent change |
| `DELETE /api/organizations/{id}` | Deletes an organization |
| `GET /api/organizations/{id}/delete-impact` | The counts the delete dialog shows |
| `GET /api/organizations/{id}/timeline` | `{items, next}`, 50 entries at a time. Send `next` back as `before` for older ones |
| `GET /api/industries` | The industries in use, for suggestions |
| `/api/contacts...` | The same as organizations, with their deals. The list also takes a `status` filter, returns `status_counts`, and takes `organization_first` to list one organization's contacts before the rest |
| `/api/deals...` | The same as organizations, without linked lists |
| `GET /api/pipeline` | The columns, with their cards and totals, and the totals for the open deals |
| `POST /api/deals/{id}/move` | `{stage, before_id}`. Returns the whole board |
| `POST /api/activities` | Logs an activity on a contact or a deal |
| `PATCH /api/activities/{id}` | Changes an activity, including marking it done |
| `DELETE /api/activities/{id}` | Deletes an activity |

- A rejected request returns a 422 with a message, and one for each field at fault. The form shows each message under its field.
- A missing record, or an address that can't belong to one, returns a 404. The page then says so and links back to its table.

### Frontend

These are mature, widely used libraries:

| Job | Library |
|---|---|
| Pages and addresses | React Router |
| Loading data, caching, and refreshing it after a save | TanStack Query |
| Tables, with sorting and paging done on the server | TanStack Table |
| Charts | Recharts |
| Dragging on the board, by mouse, touch and keyboard | dnd-kit |
| Forms and checking their fields | React Hook Form with Zod |
| Dialogs, menus, select boxes and tooltips that work well with a keyboard and screen readers | Radix UI |
| Save and error messages | Sonner |
| Icons | Lucide |
| Styling, with the brand's colors and sizes as CSS variables | Tailwind CSS |
| Fonts | Fontsource |

The brand's colors and sizes are named variables in one file, `frontend/src/styles/theme.css`. Dark mode swaps their values in that same file, so no component has colors of its own for dark mode.

### Look

The look came from three mockups in `docs/mockups/`. The owner chose number 2 (`2-compact.html`), with the board colors from number 3, because the whole dashboard fits on one 1440x900 screen, which suits someone who uses it all day.

**Fonts.** All three are bundled with the app.

- **Instrument Sans** for headings and body text:

  | Use | Size and weight |
  |---|---|
  | Page titles | 28px, 600 |
  | Board column names, and the current stage on a deal's page | 19px, 700 |
  | Section headings | 16px, 600 |
  | Body text | 14px, 400 |
  | Small labels | 12px, 500 |

- **JetBrains Mono** for money, counts, percentages and dates in tables and figures, using its fixed-width digits so columns of numbers line up.
- **Instrument Serif** for one accent only: the dashboard's short greeting line, such as "Good morning. Here's where sales stand."

**Colors in light mode**

| Name | Hex | Used for |
|---|---|---|
| Midnight | `#073B4C` | Main text, headings, tooltips, and the text on Sea Green, Marigold and Coral |
| Muted ink | `#4A707C` | Secondary text and labels. 5.4:1 on white |
| Page | `#F0F4F5` | Page background, and the fill of input fields on white panels |
| White | `#FFFFFF` | Panels, cards and dialogs |
| Sea Green | `#06D6A0` | Main buttons (with Midnight text), Won, and the revenue charts |
| Marigold | `#FFC145` | New stage |
| Coral | `#F78C6B` | Proposal stage |
| Cerulean | `#118AB2` | Qualified stage and the focus ring |
| Raspberry | `#EF476F` | The brand's alert color. Marks use its deeper version, because their text is small |
| Lost grey | `#7F979F` | Lost stage |

**Deeper versions, for small text and for white text on a color.** Each reaches at least 4.5:1 on the page background.

| Color | Deeper version |
|---|---|
| Sea Green | `#047E5E`, also used for the revenue line |
| Marigold | `#8C6A26` |
| Coral | `#A35C47` |
| Cerulean | `#0F789B`, also used for links |
| Raspberry | `#C63B5C`, also used for the Negotiation stage, the Late mark and the Delete button |

**Light tints, for chips and board columns with Midnight text on them** (above 9:1, and above 7:1 on the grey):

| Color | Tint |
|---|---|
| Sea Green | `#D2F8EE` |
| Marigold | `#FFF4DE` |
| Coral | `#FEEAE4` |
| Cerulean | `#D4EAF1` |
| Raspberry | `#FCDEE5` |
| Lost grey | `#E1E8EA` |

**Colors in dark mode**

The brand colors keep their values, and so do the text colors on them. This covers the main and Delete buttons, the Late mark, the board's column headers, the bars in the charts and the focus ring. The rest change.

The white and Midnight text on a brand color have color names of their own in `theme.css`, separate from white panels and Midnight main text. That way they stay the same when panels turn black and the main text turns Sea Mist.

| Used for | Light mode | Dark mode |
|---|---|---|
| Main text and headings | Midnight | Sea Mist `#CDD8DB` |
| Secondary text and labels | Muted ink | `#93ADB6`. 8.9:1 on black |
| Page background, input fields on panels, and the fill of a row under the pointer | Page | `#04232E` |
| Panels, cards and dialogs | White | Black `#000000` |
| Menus and the lists of select boxes and pickers (decision 18) | White | Midnight `#073B4C` |
| A board card under the pointer | `#F7F9FA` | `#0B1A20` |
| Grid lines in charts | `#E4EBED` | `#1B3640` |
| Scrollbars in lists, board columns and long text fields | `#B9C8CD` | `#3B5661` |
| Tooltips and save messages | Midnight, with white text | Sea Mist, with Midnight text |
| Icons in save messages | Sea Green for success, Marigold for an error | Deep Sea Green for success, deep Marigold for an error |
| The cover over the page behind a dialog | Midnight at 40% | Midnight at 70% |

Small colored text, links and the revenue line use lighter versions of the brand colors in place of the deeper ones. Each reaches at least 4.5:1 on the page background, on panels and on menus.

| Color | Lighter version |
|---|---|
| Sea Green | `#5FE6C2` |
| Marigold | `#FFD47F` |
| Coral | `#FAAE96` |
| Cerulean | `#5BBEDD` |
| Raspberry | `#F68CA3` |

Chips, board columns and quiet buttons use dark tints with Sea Mist text on them, to the same contrast as the light ones (above 9:1, and above 7:1 on the grey):

| Color | Dark tint |
|---|---|
| Sea Green | `#003829` |
| Marigold | `#402D00` |
| Coral | `#53200E` |
| Cerulean | `#00344C` |
| Raspberry | `#5A0F2A` |
| Lost grey | `#2F4148` |

The rest of this section gives the light mode colors. In dark mode, each is replaced as these tables say.

**Contact statuses** are shown as chips with their name always written on them:

| Status | Chip |
|---|---|
| Lead | Cerulean tint |
| Qualified | Marigold tint |
| Customer | Sea Green tint |

**Warnings** always come with an icon and a word as well as a color:

| Warning | Color | Icon and word |
|---|---|---|
| Late | White on deep Raspberry | Alert icon and "Late" |
| Overdue | Deep Raspberry text | Alert icon and "Overdue" |
| Due today | Deep Marigold text | Clock icon and "Today" |

**Layout**

- **Sidebar:** white, 176px wide. The current section has a Cerulean tint behind it. The layout is designed for screens from 1280px wide. Below that, the sidebar folds into icons. The button for light and dark mode is at the bottom.
- **Dashboard:** the four figures share one panel. Below are three columns: the charts and funnel, the follow-ups, and recent activity. The line chart sits above the bar chart and they share one month axis.
- **Board:** each column has a header filled with its stage color, over a column in that color's light tint, with compact white cards. Column names are white on Cerulean and deep Raspberry, and Midnight on the rest, in both modes. The figures below them are Midnight on the tint.

**Surfaces and shapes**

- The page background is `#F0F4F5`, with white panels on it.
- Corners are rounded: 12px on panels and dialogs, 8px on buttons, input fields and board cards, and 6px on chips and marks.
- Panels have no outline and no shadow. Only things that float get a soft shadow: menus, dialogs, tooltips, messages and a card being dragged.
- There are no borders on one edge of a panel, and no line across the top of the page.
- Input fields are shown by their fill. When one has focus, it gets a 2px Cerulean ring.
- Tables have no lines between rows. Rows are spaced out, and a row gets a light fill when the pointer is over it.
- No gradient fills.
- Animations are off for people whose computer asks for reduced motion.

**Charts**

- **Line chart:** a 2px line in deep Sea Green, with a 10% flat Sea Green fill under it. The line to the current month is dashed.
- **Bar chart:** Sea Green bars with rounded tops (4px) and a 2px gap between bars.
- **Funnel:** left-aligned bars in their stage colors, with each stage's name, value and number of deals beside its bar.
- **All charts:**
  - Grid lines and axes stay faint.
  - Hovering shows a tooltip with the exact figure, and its month or stage.
  - There's never a second y-axis.
  - Each chart shows one series, so it needs no legend.
  - Labels use the text colors, never the series color.

**States**

- While data loads, its panel shows a light placeholder in the shape of the content. Nothing jumps when the data arrives.
- Empty states say what's missing in one line and offer the next step.
- If something fails, a message says what went wrong in plain words and offers to try again.

**Writing**

- Labels are short and in sentence case.
- Plain business English, with no jargon and no exclamation marks.
- Dates read "Mar 12, 2026". Recent activity says "2 hours ago", with the full date and time on hover, and switches to the date after 30 days.
- Money is written as in decision 2.

### Testing

`npm test` runs all three suites, and stops at the first one that fails. None of them touch the real database.

- **pytest (backend),** in `backend/tests/`:
  - every rule in this spec, with "today" fixed
  - every delete and what it does to linked records
  - the timelines: deal entries mirrored on the main contact, and the organization's timeline with nothing repeated
  - the follow-up windows
  - each dashboard figure, worked out from a small known data set
  - board moves and the order they leave
  - search, sort and paging
  - checks on each field
  - refusing unknown host names and other websites
- **Vitest (frontend),** beside the code it tests, after a type check:
  - money and date formatting
  - form checks
  - the stage, status and Late marks
  - keeping the table's state in the address
  - the board's totals and order after a move, and after a failed save
  - the contrast of the colors in `theme.css`, in both modes
- **Playwright Test (end to end),** in `e2e/`:
  - Runs in the installed Chrome. Starts its own backend and frontend on other ports, with its own database.
  - Covers what a salesperson does: adding, searching, sorting, editing and deleting in each table; the delete dialogs; dragging on the board and the totals changing; timelines; follow-ups on the dashboard; a won deal making its contact a customer; and changes surviving a refresh and a restart. It also covers switching to dark mode and finding it still on after a reload, the reset, and using the app offline.
  - The speed test loads the large data set and times each page, search and sort.
  - Every test fails if the browser's console shows an error.
