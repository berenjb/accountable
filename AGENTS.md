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

## Tests

Run `npm test` before calling a piece of work done. It runs the backend unit tests (pytest), the type check and frontend unit tests (Vitest), then the end-to-end tests in Chrome (Playwright). It stops at the first suite that fails and exits with an error. Fix every failure, and don't skip or delete a test to get a pass.
