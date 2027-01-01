This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm run check` runs every check below and all the tests, and fails if any of them fails
- `npm run check:quick` does the same without the end-to-end tests
- `npm run format` fixes the formatting
- `npm test` runs all the tests, and fails if any test fails or the unit test coverage is below 80%
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.

The checks use:

1. Prettier for formatting, and ESLint with the recommended TypeScript, React Hooks and accessibility rules, for the frontend, `e2e/` and `scripts/`
2. ruff for formatting and linting the backend
3. TypeScript (`tsc`) for the frontend's types and ty for the backend's
4. gitleaks for secrets, in the files and the git history. It's a separate program, installed once
5. Vitest's v8 coverage and pytest-cov, each with a minimum of 80%

ESLint and ruff both limit a function's cyclomatic complexity to 15. The settings are in `eslint.config.js`, `.prettierrc.json`, `pyproject.toml`, `frontend/vite.config.ts` and `scripts/gitleaks.mjs`.

Three hooks run automatically:

1. lefthook's pre-commit hook, in `lefthook.yml`, formats the staged files, then runs lint, types and gitleaks. It skips the tests to stay quick. `npm install` sets it up
2. Claude Code's `Stop` hook, `.claude/hooks/check-on-stop.mjs`, runs `npm run check:quick` at the end of each turn. It sends a failure back once, then lets Claude stop. It waits while subagents or workflows are still working
3. Claude Code's `PreToolUse` hook, `.claude/hooks/protect-env.mjs`, blocks edits to `.env`. For shell commands it's a safety net and not a guarantee, because a script can write to the file without the command naming it

`.claude/settings.json` turns on the last two.

Claude Code has two subagents, in `.claude/agents/`, and both run on Sonnet:

- `reviewer` reviews a branch or a commit with `docs/REVIEW.md`. It has no tools for editing files, and a hook of its own, `.claude/hooks/read-only-shell.mjs`, refuses any shell command that isn't on a list of commands that only read
- `ui-check` checks the running app in the browser against the brand skill and `docs/spec.md`, with the Playwright MCP server in `.mcp.json`. Its screenshots go in `.playwright-mcp/`, which git ignores. Start the app first

GitHub Actions runs the quick checks on every push to any branch, in `.github/workflows/ci.yml`. It looks for secrets first, then runs `npm run check:quick`. It leaves out the end-to-end tests, so run `npm run check` on your own computer before a merge.

Two packages need explaining:

- `typescript` at the repo root is TypeScript 6, for ESLint only, because typescript-eslint doesn't support version 7 yet. The frontend has its own TypeScript 7, so check types with `npm run check:tsc` and not with `npx tsc` at the root.
- `eslint-plugin-jsx-a11y-x` is the ESLint community's fork of `eslint-plugin-jsx-a11y`, which doesn't support ESLint 10.
