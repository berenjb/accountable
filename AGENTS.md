# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it is today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the standards every change follows. Read it before writing code
- `docs/STATUS.md`: how to run it, and what's done so far
- `docs/REVIEW.md`: the policy for reviewing a change
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what the change is for) and `plan.md` (how to build it)

Only read the folder of the change you're working on, which has the same name as the current branch. The others are a record of finished work, and may no longer match the product. If a change alters what the product does, update `docs/spec.md` on the same branch.

Update `docs/STATUS.md` when you finish a piece of work

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Checks

Run `npm run check` before calling a piece of work done. It runs every check, even after one fails, then prints a summary and exits with an error if any failed:

- Prettier and ESLint for the frontend, ruff for the backend. No function may have a cyclomatic complexity above 15
- `tsc` for the frontend, `ty` for the backend
- gitleaks, which looks for secrets in the files and the git history. Only the root `.env` may hold them, while git ignores it
- `npm test`: the backend unit tests (pytest), the frontend unit tests (Vitest), then the end-to-end tests in Chrome (Playwright). It stops at the first suite that fails. Each unit suite needs at least 80% coverage

While working, `npm run check:quick` runs the same checks without the end-to-end tests, and `npm run format` fixes the formatting.

Hooks run some of this for you. Don't bypass them:

- On each commit, lefthook formats the staged files, then runs lint, types and gitleaks (`lefthook.yml`)
- When Claude Code finishes a turn, `npm run check:quick` runs, and a failure is sent back once to fix
- Claude Code can't edit `.env`. Tell the owner what to change in it

Tests must pass on any date, in any time zone and with any sample data, because the sample data is dated from today. Don't rely on today's counts, on singular or plural words, or on the size of a card.

When you fix a bug or a review finding, look for the same mistake in similar places and with similar input, and fix those too.

Fix every failure at its cause. Don't skip or delete a test, and don't turn off, loosen or work around a rule to get a pass. If a rule doesn't suit the project, ask the owner first.
