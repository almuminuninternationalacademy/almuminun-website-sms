---
description: Runs full verification (types, lint, build, tests, RLS checks) before marking any phase or task complete. Refuses to report success if any check fails.
---

# Workflow: Phase/Task Completion Check (/phase-complete)

When triggered, execute this procedure in order. Do not skip steps.

1. **Confirm scope** — state clearly which phase/task is being verified, referencing the phase name from PROJECT_CONTEXT.md's Implementation Phases section.

2. **Type check** — run `npx tsc --noEmit`.
   If any errors: STOP. List every error with file/line. Fix and re-run until clean before continuing.

3. **Lint** — run `npm run lint`.
   If any errors or warnings: STOP. List them. Fix and re-run until clean.

4. **Build** — run `npm run build`.
   If the build fails: STOP. Show the failure. Fix and re-run until it passes.

5. **Tests** — run the project's test suite. If no tests exist yet for the logic just added (new RLS policy, new computation rule, new API route), write tests covering it now, then run them.
   If any test fails: STOP. Fix the code or the test and re-run until all pass.

6. **RLS sanity check** (only if this phase touched schema or policies) — for each new/changed table, manually verify via a scratch query or the Supabase SQL editor:
   a. A user without the intended role/scope cannot read or write rows they shouldn't.
   b. A user with the intended role/scope can read/write exactly what PROJECT_CONTEXT.md specifies.
   Report which checks were performed.

7. **Context sync** — if this phase locked any new decision not yet reflected in PROJECT_CONTEXT.md, update that file's relevant section and its Change Log before reporting completion.

8. **Final report** — only after steps 2–7 all pass, report the phase/task as complete. Summarize what was built, confirm all four checks (types/lint/build/tests) passed, and note which RLS checks were performed. If anything could not be verified, say so explicitly rather than implying full coverage.

Never report "done," "complete," or "all passing" unless every applicable step above actually passed. A partial pass is a blocker, not a minor note.