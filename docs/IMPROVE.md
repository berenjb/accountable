# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Drop any finding that goes against something the person asked for.
2. Record the review's findings in `docs/STATUS.md`, with any that are still open. Then compare them with the findings of earlier changes there, because a mistake often comes back in a later change.
3. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
4. Remove anything out of date.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
