---
trigger: always_on
---

# Al-Muminun School Management System — Agent Rules

## Source of truth
`PROJECT_CONTEXT.md` at the repo root is the single source of truth for architecture and business-logic decisions. Read it before any task touching schema, auth, roles, or computation. If it conflicts with anything below, PROJECT_CONTEXT.md wins — these rules describe *how* to work, not business logic.

## Tech stack & conventions
- Next.js 16 (App Router only, Turbopack). No `pages/` directory.
- TypeScript strict mode. No `any` without a comment justifying it.
- Tailwind CSS v4 + shadcn/ui (Base UI, Nova preset). Reuse existing `src/components/ui` components before creating new ones.
- Supabase (Postgres + Auth + Storage) via `@supabase/ssr` clients only (`src/lib/supabase/client.ts` browser, `server.ts` server). Never use the service role key outside trusted server-only contexts.
- All external input (forms, API bodies) validated with Zod. Forms use react-hook-form + zod resolvers.

## Architecture rules specific to this project
- Route groups: `(marketing)` for the public site, `(portal)` for the authenticated app — don't mix.
- RLS first: every new table must have RLS enabled before merging. Never rely on application-level checks alone.
- Two-layer subject model: `subjects` (catalog) vs `section_subjects` (per-section offering). Enrollment/scoring always references `section_subjects`, never `subjects` directly.
- Form Master and Subject Teacher are independent roles (`class_teachers` vs `teacher_subject_assignments`) — never collapse into one permission check.
- `section_scope` (2-valued: primary/secondary) and `academic_section` (3-valued: primary/jss/sss) are different fields — never conflate them.
- Admission numbers are immutable once assigned — never write code that updates them.
- All totals/averages/rankings are computed from a student's actual enrolled subject count — never a hardcoded subject count. Ranking uses percentage/average, never raw total.

## Code standards
- Clean, readable code over clever code. Explicit over implicit.
- Each function/component does one thing — extract helpers rather than growing a function.
- No dead code or commented-out blocks left in commits.
- Comment *why*, not *what*, when reasoning isn't obvious.
- Don't install new dependencies without flagging it first — the stack is intentionally minimal.

## Non-negotiable: testing & verification
No phase, feature, or task is complete unless ALL of these pass, in order:
1. `npx tsc --noEmit` — zero TypeScript errors
2. `npm run lint` — zero errors, zero warnings
3. `npm run build` — production build succeeds
4. Relevant automated tests for the touched code — all passing

- If no test exists yet for new business logic (admission number generation, score computation, an RLS policy), write one before declaring the task done. Don't defer "add tests later."
- Never report something as "done" or "complete" if any check above fails. State the actual failure and what was tried, then stop and ask rather than working around it silently.
- After any schema change, verify the relevant RLS policies behave as intended (a quick query as a non-privileged role) before moving on.

## When context is missing
If a requirement isn't covered in `PROJECT_CONTEXT.md` and you're about to guess, stop and ask instead of inventing a convention that might contradict something already locked.