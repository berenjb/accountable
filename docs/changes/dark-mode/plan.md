# Plan: dark mode

How to build the dark mode in `intent.md` and `docs/spec.md`. If this plan and the spec disagree, the spec wins. It changes only the frontend and needs no new dependencies.

**Approach:** the page's `<html>` element carries `data-theme="dark"`. One block in `theme.css` swaps the color values for it, so components keep the same class names in both modes.

## Files that change

All paths are in `frontend/` unless they start with `docs/` or `e2e/`.

**New**

- `src/lib/color-mode.ts`: reads the current mode, and switches and saves it in the browser's local storage.
- `src/components/color-mode-button.tsx`: the sun or moon button.
- `src/components/color-mode-button.test.tsx` and `e2e/dark-mode.spec.ts`: the tests.
- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.

**Colors and startup**

- `src/styles/theme.css`: the split color names, the dark values, and `color-scheme: dark` for the browser's own parts. The scrollbar color, now written straight into a rule, becomes a named color.
- `src/styles/theme.test.ts`: checks contrast in both modes. It now reads every color in the file as one list, so it has to read each mode separately.
- `index.html`: a few lines of script that set the mode before anything is drawn, and a link to `theme.css`.
- `src/main.tsx`: no longer imports `theme.css`, because `index.html` links to it.
- `src/App.tsx`: the button at the bottom of the sidebar, and the colors of save messages.

**Components that use a color name with two jobs.** Only class names and color names change here.

- Text on brand colors: `components/button.tsx`, `features/deals/stages.ts`, `features/deals/marks.tsx`.
- Tooltips: `features/dashboard/charts.tsx`, `features/dashboard/funnel.tsx`.
- Menus: `components/data-table.tsx`, `components/fields.tsx`, `components/picker.tsx`.
- The cover behind dialogs: `components/dialog.tsx`.
- Small colored text: `components/states.tsx`, `features/activities/activity-form.tsx`, `features/activities/entry-parts.tsx`, and `charts.tsx`, `data-table.tsx`, `fields.tsx`, `picker.tsx` and `dialog.tsx` again.

**Docs:** `docs/spec.md` gains the dark scrollbar color (`#3B5661`), which it doesn't mention yet. `docs/STATUS.md` records the work and the new test counts.

## Order of work

Each phase ends with `npm run check:quick` passing.

**Phase 1: split the color names, with no visible change**

1. Before editing, take light mode screenshots of every page, plus an open menu, picker, dialog, tooltip and save message. These are the "before" pictures, kept outside the repo.
2. Add these names to `theme.css`, with today's light values:
   - `on-bright` (Midnight) and `on-deep` (white), for text on brand colors
   - `menu`, `cover` and `scrollbar`
   - `tooltip`, `tooltip-text`, `tooltip-success` and `tooltip-error`
   - `green-text`, `marigold-text`, `coral-text`, `cerulean-text` and `raspberry-text`, for small colored text
3. Move the components to the new names. `raspberry-deep` stays for fills: the Late mark, the Delete button and the Negotiation header. Remove any name left unused, and update `theme.test.ts` to match.
4. Take the screenshots again and compare them pixel by pixel. Go on only when nothing differs.

**Phase 2: the dark values**

1. Extend `theme.test.ts` to cover both modes, and see it fail for dark mode.
2. Add the dark block to `theme.css` with the spec's values, and see it pass.

**Phase 3: the button and remembering the choice**

1. Write the button's unit tests and `e2e/dark-mode.spec.ts`, and see them fail.
2. Add `color-mode.ts`, the button, and the script and stylesheet link in `index.html`.
3. Check that the button fits when the sidebar is folded, at 1280px wide and below.

**Phase 4: look at every screen in dark mode**

1. Go through all eight pages and "Page not found", at 1440x900 and 1280x800. Include forms with errors, menus, pickers, date fields, delete dialogs, tooltips, messages, placeholders, empty states and a card being dragged.
2. Fix problems in `theme.css`. If a value has to differ from the spec, ask the owner, then update the spec.
3. Repeat the light mode comparison. Only the button may differ.

**Phase 5: finish**

1. Save the four screenshots, at 1440x900 with the sample data.
2. Update `docs/spec.md` and `docs/STATUS.md`, then run `npm run check`.

## Risks

- **Light mode changes by accident.** Phase 1 touches about 12 components. The comparisons in phases 1 and 4 catch this. Both runs use the same data and a fixed browser clock, so that only real changes show up.
- **A flash of light when a dark page opens.** In `npm run dev`, the styles load through JavaScript, after the first paint. The script and the stylesheet link in `index.html` are there to prevent this. If Vite handles the link badly, stop and find another way before going on.
- **A color name is missed,** which leaves black text on black. The contrast tests cover the known pairs, and phase 4 covers the rest by eye.
- **The browser refuses to store the choice,** for example under strict privacy settings. The button still works until the page is reloaded, and the app opens in light mode with no error.
- **The storage name is written in two places,** `index.html` and `color-mode.ts`, because the script has to run before the app loads. The reload test fails if they ever differ.
- **Libraries bring colors of their own.** Sonner, Recharts and the browser's date picker are the ones to look at in phase 4.

## Proof

**Unit tests** (Vitest)

- `theme.test.ts`, for both modes:
  - Main, secondary and small colored text reach 4.5:1 on the page, panels and menus, wherever each is used.
  - Text on tints is above 9:1, and above 7:1 on the grey.
  - Text on buttons, the Late mark, tooltips and messages reaches 4.5:1. Board column names reach 3:1, as large text.
  - Icons in dark mode's save messages reach 3:1.
  - Every name in the dark block also exists in light mode, so a typing mistake can't go unnoticed.
- `color-mode-button.test.tsx`:
  - The app starts in light mode, and the button says "Dark mode".
  - Clicking it switches the mode, saves the choice and changes the name to "Light mode". Clicking again goes back.
  - It still switches when the browser refuses to store the choice.

**End-to-end tests** (Playwright, `e2e/dark-mode.spec.ts`)

- The button turns the page dark, and it's still dark after a reload. Switching back to light is remembered too. This is success criterion 2.
- Every page has the button, and stays dark when you move between sections.
- A dark page is already dark before the app's JavaScript runs. The test holds that JavaScript back and checks the background.
- Something half-typed in a table's search box or an activity stays when the mode changes.
- A menu, a dialog, a chart tooltip and a save message all use their dark colors.
- With the sidebar folded, the button shows only its icon and keeps its name.

**Other proof**

- `npm run check` passes, including the existing speed and offline tests. This is success criterion 1.
- The light mode comparison shows no difference apart from the button.
- A search of `src/` finds no `dark:` classes, and no color values outside `theme.css`.
- The four screenshots are in `docs/changes/dark-mode/`. This is success criterion 3.
