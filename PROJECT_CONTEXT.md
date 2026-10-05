# School Management System — Project Context & Decision Log

> **Purpose:** This file is the single source of truth for architectural decisions made on this project. It is meant to be read by AI coding agents (and future contributors) for context awareness before generating code. Update this file every time a new decision is locked in — do not let decisions live only in chat history.

**Last updated:** 2026-10-05 (implementation phases added)

---

## 1. Project Overview

A school management system for **Al-Muminun International Academy** (currently under 500 students), consisting of:
- A public-facing marketing website (SEO-optimized, modern, high-grade design)
- A News/Blog/Events section
- An authenticated portal for teachers (and later admins/parents) to manage attendance, results, and reports
- A future Flutter mobile app for teachers, built once the web version is mature

Built solo by a single developer, using AI coding agents to accelerate the build. Cost-effectiveness and shipping speed are explicit priorities.

---

## 1z. Implementation Phases (sequenced by dependency, locked 2026-10-05)

Each phase is independently shippable/testable before the next begins.

- **Phase 0 — Security & Hygiene (COMPLETED 2026-10-05):** sanitize `.env.local.example` (placeholders only, no real keys); add `middleware.ts` for Supabase session refresh.
- **Phase 1 — Database Foundation (COMPLETED 2026-10-05):** all 15 tables and comprehensive RLS policies implemented and verified in Supabase (`profiles`, `sessions`, `terms`, `classes`, `students`, `admission_counters`, `subjects`, `section_subjects`, `class_teachers`, `teacher_subject_assignments`, `student_subject_enrollments`, `subject_scores`, `class_term_remarks`, `attendance`, `class_term_status`). TypeScript types generated and wired into Supabase client/server/middleware instances. All 11-part automated RLS policy and business logic test suites passing.

- **Phase 2 — Auth & Portal Shell:** email login (admin/teacher), role-based routing, middleware wired in, `profiles` row creation on first admin provisioning.
- **Phase 3 — Admin Core Workflows:** subject catalog CRUD (admin), section offering selection (Head Master/Mistress, Principal), class management, teacher/Form Master assignment, student onboarding + admission number generation.
- **Phase 4 — Teacher Workflows:** Form Master (daily attendance, subject enrollment drops, remarks); Subject Teacher (CA + Exam score entry); term status flag enforcement.
- **Phase 5 — Report Card Generation & Publish:** HTML/CSS templates (Primary + Secondary formats), headless-browser PDF rendering, signature/comment blocks, admin batch "publish" action.
- **Phase 6 — Public Marketing Website:** homepage, About, Admissions, Programs, News/Blog (ISR), Contact, SEO metadata/JSON-LD, plus the public admissions application form (`applications` table).
- **Phase 7 — Parent Portal:** applicant→parent conversion flow, phone+OTP auth, SMS provider integration (Termii/Twilio — still open), view published results/attendance.
- **Phase 8 — Production Hardening & Launch:** Supabase Pro + Vercel Pro upgrade, final QA, real onboarding of existing ~500 students, domain connection.
- **Phase 9 — Flutter Mobile App:** begins once the web platform is mature, consuming the same backend built in Phases 1–5.

---

## 1a. School Profile (content data, from the school's completed intake form)

- **Full name:** Al-Mu'minun International Academy — Nursery, Primary and Secondary School
- **Address:** Angwan Gwari New Site Kwamba, Suleja, Niger State
- **Founder/Director:** Alhaji Yusuf Abdussalam Jabrata
- **Year founded:** 2023
- **Class levels:** Nursery, Primary, Secondary (school operates on 2 sections for academic/reporting purposes — see note under Academic Structure below)
- **Curriculum:** National curriculum, integrated with religious (Islamic) studies — school describes itself as "A school which integrated modern studies with religious studies"
- **Accreditation/affiliation:** None yet (as of form completion)
- **Current academic session:** 2026/2027
- **Facilities:** Library, labs, mosque/prayer area, sports facilities, hostels for boarders
- **Clubs/societies:** Press Club, Drama Club, JET Club, and others
- **Notable achievement to highlight:** Graduation of 9 Qur'an memorizers
- **Admission requirements:** 2 passport photographs, photocopy of birth certificate, last academic result
- **Fee structure:** not yet provided — pending decision on whether to publish
- **Contact:** Phone 07066650238, WhatsApp 08035553148, Email almuminuninternational@gmail.com (note: form shows two slightly different email spellings across documents — `almumunuminternational@gmail.com` on the intake form vs `almuminuninternational@gmail.com` on the actual report sheet letterhead; **use the report sheet version as authoritative** since it's the school's own printed material)
- **Social media:** Facebook — "AL-Mu'minun Int'l Academy Suleja"
- **Brand colors:** Royal Blue (school crest also shows yellow/gold and white)
- **Language(s) for the website:** Arabic and English
- **Legal/policy content:** School has neither existing Privacy Policy/Terms text nor requested generic drafts yet — open item, revisit
- **Government registration number:** none provided — ties to "no accreditation yet" above

---

## 2. Locked Architectural Decisions

### Backend: Supabase (not self-hosted FastAPI)
- **Decision:** Use Supabase (Postgres + Auth + Storage + Realtime + RLS) as the single backend.
- **Rationale:** One bill/dashboard instead of three separate paid services (app host + managed Postgres + storage). RLS replaces most permission logic that would otherwise be hand-written in FastAPI. Faster to ship for a solo dev using AI agents.
- **Migration path preserved:** Supabase is just Postgres underneath — fully portable via `pg_dump` if a future migration to a custom backend (e.g. FastAPI) is needed. Auth, RLS policies, storage, and realtime would need to be rebuilt in that scenario, but the data and schema survive intact.
- **Hybrid escape hatch:** If a specific business rule is too complex for RLS, front just that piece with a Supabase Edge Function or a small FastAPI microservice — do not abandon Supabase wholesale for one hard case.

### Permissions model: Row-Level Security (RLS)
- **Decision:** Use Postgres RLS policies (via Supabase) for all access control, not application-level permission checks.
- **Pattern:** Join tables (e.g. `teacher_classes`) mapping users to what they can access; policies use `exists (...)` subqueries against those join tables. Admins get separate policies keyed on role (e.g. `auth.jwt() ->> 'role' = 'admin'`).
- **Open item to confirm with school:** whether teachers need subject-level scoping (see report card scores) vs. class-wide scoping (see whole class attendance), and whether "homeroom teacher" and "subject teacher" are different roles requiring different join tables.

### Business logic layer: Edge Functions / API routes (not scattered in frontend)
- **Decision:** Any logic beyond basic CRUD (term average computation, report card generation, future sync endpoints) is implemented in Supabase Edge Functions or Next.js API routes — not written directly inside frontend components.
- **Rationale:** This is what avoids duplicating business logic later when the Flutter app is built — the mobile app will call the same functions/endpoints the web app already uses, rather than reimplementing logic in Dart.

### PDF report card generation
- **Decision:** Generate PDFs server-side, not on-device.
- **Approach:** A Supabase Edge Function (or small Node/Python microservice, given Edge Functions run Deno and have narrower PDF library support) queries synced data, renders an HTML template, converts to PDF.
- Generated PDFs are stored in Supabase Storage, with storage-level access policies so a teacher/parent can only fetch PDFs tied to their own class/child. The storage path is recorded in a `report_cards` table.
- Volume is low (~hundreds per term at current school size), so a lightweight, infrequently-invoked microservice is acceptable cost-wise.

### Offline-first requirement (mobile, future phase)
- **Requirement:** Teachers must be able to use the mobile app fully offline (e.g. in poor-network classrooms), with automatic sync when connectivity returns.
- **Decision:** Local-first architecture on Flutter — an embedded local database (Drift or Isar, SQLite-based) is the source of truth on-device. Writes happen locally first; a background sync service pushes/pulls against Supabase when online.
- **Conflict resolution:** Given <500 students and generally single-teacher-per-class data entry, conflicts should be rare. Plan: last-write-wins with a timestamp, or flag conflicts for manual review where ambiguous.
- **Key insight:** The offline sync engine is backend-agnostic by design if structured as "sync layer talks to an API." This means the Supabase-vs-FastAPI backend decision does not need to be revisited even if the sync layer changes later.

### Mobile framework: Flutter (confirmed)
- **Decision:** Flutter, not React Native.
- **Rationale stated by developer:** Prior experience building an app with Flutter; already familiar with it. (Note: Flutter's offline-storage tooling — Drift/Isar — is also more mature, which aligns with the offline-first requirement.)

### Build sequencing
- **Decision:** Build the web version first (Next.js, fully responsive/mobile-friendly), to a mature state, before starting the Flutter mobile app.
- **Rationale:** Validates data model, RLS policies, and UX with real users on one platform before doubling surface area with a second client.
- **Implication:** Portal screens (attendance/score entry) should be designed touch-first from day one even on web, since teachers will likely use them on phone browsers before the dedicated app exists.

### Website architecture: single Next.js project, route groups
- **Decision:** One Next.js codebase with `(marketing)` and `(portal)` route groups — not two separate deployments.
- **Rationale:** Shared design system/branding; portal login can live on the same domain as the marketing site (avoids a separate-domain login flow, which reads as a phishing risk to parents); one deployment to maintain as a solo dev.
- **Marketing pages** (Home, About, Admissions, Programs, Contact): Static Generation (SSG).
- **News/Blog/Events section:** Incremental Static Regeneration (ISR) — static speed, revalidates on a schedule.
- **Portal** (auth-gated): client-rendered behind Supabase Auth, no SEO metadata needed.
- **News/Events data:** stored in a Supabase `posts` table (title, slug, body, published_at, cover_image, category), not a third-party CMS — keeps everything in the one already-committed backend.

### SEO requirements (public website)
- Next.js `metadata` API per page (title, description, Open Graph tags).
- Semantic HTML structure (proper heading hierarchy).
- `sitemap.xml` and `robots.txt` via Next.js conventions.
- JSON-LD structured data: `EducationalOrganization` schema (site-wide) and `Event` schema (for events section) — supports rich results in local search (e.g. "schools in Kano/Abuja").
- Image optimization via `next/image`.
- Hosting on/near a CDN edge close to Nigeria (Vercel is the default assumption given Next.js).

### Document generation quality bar: report cards, attendance sheets, etc.
- **Decision:** Well-formatted, visually polished document generation (report cards, attendance sheets, and future documents like fee receipts) is treated as a priority strength of the system, not an afterthought — based on developer's experience that clients consistently value and judge the system by this.
- **Approach:** Design each document type as a standalone HTML/CSS template (print-design principles: margins, visual hierarchy, consistent typography, `@page`/`page-break` CSS rules), then render to PDF via a headless browser (Puppeteer/Playwright) rather than a coordinate-based PDF library (e.g. pdfkit/reportlab) — this allows full web layout power (flexbox/grid, custom fonts, branding).
- **Shared base template:** one common header/footer (school logo, brand colors, contact info) reused across all document types for visual consistency.
- **Specific elements to include:** school logo + brand colors in the header; clean data tables (alternating row shading / subject-grouped sections for report cards); designated signature + stamp placeholder for principal/class teacher sign-off (culturally expected in Nigerian school documents).
- **Next step when available:** once a real sample report card is obtained from the school (via the discovery interview), translate its actual layout into the HTML/CSS template so the output matches a format the school already trusts, rather than a generic design.

### Identity & identifier scheme
- **Internal system ID (all roles):** Supabase Auth's UUID — the true primary key used in all foreign keys, RLS policies, and joins. Never shown to users.
- **Login credential, by role:**
  - Teachers/Admin/Staff → email
  - Parents → phone number (primary), email optional/secondary — chosen over email given the Nigerian context and the school's existing WhatsApp-heavy communication
  - Students → no direct login for now (see below)
- **Students and portal access:** students do not get their own login initially. A parent's account shows their linked child(ren)'s results/attendance via a `parent_students` join table (supports multiple children per parent). Secondary-level students may get their own login in a future phase — not needed for launch.
- **Human-readable reference number:**
  - **Students → Admission Number**, format `ALM/<enrollment_year>/<sequence>` (e.g. `ALM/2026/0042`) — school code + real enrollment year + 4-digit zero-padded sequence. This is the permanent, printed-on-every-document identifier (report cards, attendance sheets, ID cards).
  - Teachers/Admin → optional internal Staff ID; not required for core system function.
  - Parents → no reference number; identified by name + phone/email + linked student record(s).
- **Admission number generation rules (locked):**
  - Generated at the database level (Postgres sequence or an `admission_counters` table keyed by enrollment year, incremented inside a locked DB function) — never computed client-side, to guarantee no duplicates under concurrent/retry conditions.
  - Sequence resets to `0001` at the start of each enrollment year.
  - **Enrollment year = the student's real/historical admission year, entered explicitly by the admin during onboarding — never defaulted to the upload date.** This applies to both the initial bulk onboarding of existing students and all future new enrollments, so historical students get historically-accurate numbers (e.g. a student who joined in 2023 gets `ALM/2023/00xx`, not a 2026 number just because they were uploaded in 2026).
  - Onboarding flow: admin uploads/enters students manually; for each, enters the real enrollment year; the platform auto-generates the next sequence number for that year.
  - Digits are zero-padded to 4 (`0001`–`9999`), sized generously beyond current need to avoid a future format change.
  - Once assigned, an admission number is immutable for the life of the student record (transfers, repeated years, etc. never change it).
- **Legacy numbering:** the school's current serial student-numbering system will be **discontinued**, not preserved as a legacy reference field. All students (existing and new) move to the `ALM/<year>/<sequence>` format.

### Academic structure: roles, subjects, and enrollment
- **RE-CORRECTED (2026-10-05): the school has 3 academic sections, not 2.** `Primary/Nursery`, `Junior Secondary (JSS)`, `Senior Secondary (SSS)`. This reverses the earlier "2 sections" correction, which conflated academic taxonomy with admin access scope — see note below.
- **Academic section vs. admin `section_scope` are different granularities, not a contradiction:**
  - **Academic section** (used for subjects, classes, student records): 3-valued — `primary`, `jss`, `sss`.
  - **Admin `section_scope`** (used for RLS/access, already locked): stays 2-valued — `'primary'` (Head Master/Mistress) and `'secondary'` (Principal). `'secondary'` means **JSS + SSS combined**, since the Principal covers both. RLS check becomes: `section_scope IS NULL OR (section_scope='primary' AND academic_section='primary') OR (section_scope='secondary' AND academic_section IN ('jss','sss'))`.
  - **Printed report templates:** the school currently uses only 2 physical templates (one Primary/Nursery format, one Secondary format shared by both JSS and SSS) — this is a presentation-layer simplification and does NOT mean JSS/SSS share the same subject data; they are tracked as distinct academic sections underneath, even while rendering through the same visual template.
- **Two-layer subject model (2026-10-05), replacing the earlier single-table approach:**
  - **`subjects` (global catalog):** admin-managed master pool. Each row = a subject name + short abbreviation (e.g. "Mathematics" / `MTH`), with no section attached. Admin can add new subjects anytime; abbreviation is assigned at this point since it's needed to build section-scoped codes later.
  - **`section_subjects` (per-section offerings — the real "subject" for all practical/data purposes):** created when a section head selects a catalog subject into their section. Columns: `academic_section` (primary/jss/sss), `subject_id` (FK to catalog), auto-generated `code` (e.g. selecting "Mathematics" into JSS → `JSS-MTH`). **This table is the dynamic, live source of truth for "what subjects does this section have"** — not a fixed list. The 20/25-subject counts extracted from the paper templates (below) were just a snapshot, not a hardcoded limit.
  - **Selection ownership:** Head Master/Mistress selects only into `primary`. Principal selects into `jss` and into `sss` as two separate actions (could end up with different subjects between the two even though it's the same person). If a needed subject isn't in the catalog yet, the section head asks admin to add it first — confirms these are genuinely separate tables with separate ownership, not one flow.
  - **All downstream tables reference `section_subjects`, not the raw `subjects` catalog row** — `student_subject_enrollments`, `subject_scores`, `teacher_subject_assignments` all point to the section-scoped offering, preserving the original principle that e.g. Primary Math and JSS Math are distinct entities even though they share a catalog name.
  - **Confirmed (2026-10-05):** (a) admins (full `section_scope = NULL`) can also toggle section offerings directly, not just section heads, since they already have full access elsewhere; (b) adding a subject to a section's offering **auto-enrolls existing students in that section immediately** (not forward-only) — safe because computation/publishing stays gated behind the term status flag regardless, and the Form Master retains the ability to drop it for any individual student; (c) deactivating a subject from a section's offering **preserves historical data** (past enrollments/scores/report cards stay intact) and only blocks new enrollment going forward; (d) the catalog abbreviation (e.g. `MTH`) is assigned by admin at the moment a subject is added to the catalog, since it's needed to build the section-scoped code at selection time.
  - **Interaction rule (2026-10-05):** if a subject is added to a section's offering while that class-term's status is already `scores_complete`, the status **must auto-revert to `scores_pending`** — the newly auto-enrolled students have no score yet for the new subject, so admin must not be able to publish until it's accounted for.
- **Real subject lists, extracted from the school's actual report sheet templates (2026-10-05) — initial seed data for the catalog + section_subjects, not a fixed/hardcoded list:**
  - **Primary/Nursery (20 subjects):** Glorious Qur'an (QUR), Hadith (HAD), Tawheed (TWD), Al-Adad (ADD), Arabic Language (ARB), Azkaar (AZK), Al-Khaatu (KHT), Al-Qiraa (QIR), English Language (ENG), Mathematics (MTH), Verbal Reasoning (VRB), Quantitative Reasoning (QTR), Civic Education (CIV), Literacy (LIT), Poem & Rhymes (POE), Computer Science (COM), At-Tahbeer (TAH), Islamic Studies (ISL), Drawing (DRW), Social Studies (SOC). Total obtainable: 2000 (20 × 100).
  - **Secondary (25 subjects, currently assumed shared between JSS and SSS pending the school actually differentiating them):** Glorious Qur'an (QUR), Hadith (HAD), Tawheed (TWD), Al-Adad (ADD), Al-Mahfuzor (MAH), Azkaar (AZK), Al-Qira'ah (QIR), Fiqh (FIQ), Al-Imlah (IML), Tafsir (TAF), Ta'beer (TAB), Nahwu (NAH), English Language (ENG), Mathematics (MTH), Civic Education (CIV), Basic Science (BSC), Basic Technology (BTC), Computer Science (COM), Uluwul Qur'an (ULQ), Islamic Studies (ISL), C.C.A (CCA), Agricultural Science (AGR), Social Studies (SOC), Business Studies (BUS), Reading (RDG). Total obtainable: 2500 (25 × 100).
- **Mark structure (confirmed from templates):** CA Test = 40 marks (split into 1st CA = 20, 2nd CA = 20), Exam = 60 marks, Total obtainable per subject = 100. Per-subject Remarks column present (free text, e.g. Excellent/V.Good/Good/Fair/Poor as seen on the earlier sample). Report sheet also has an overall class Position field and (on Secondary sheet) an overall Grade field.
- **Report sheet comment fields (confirmed from templates):** Primary sheet has "Class Teacher's Comment" + "Headmaster/Headmistress's Comment"; Secondary sheet has "Class Teacher's Comment" + "Principal's Comment" — both align with the Form Master's remark-writing role already designed, with the second comment line belonging to the relevant Head of Primary / Principal (ties into their `section_scope`-restricted admin role).
- **Teacher-to-subject-class assignments and Form Master role are reassigned every term (not per-session), and any admin can perform the reassignment** (confirmed 2026-10-05).
- **Computation rule (confirmed 2026-10-05): all totals are computed against the student's actual enrolled subject count, not the section's full subject list.** All subjects offered for a section are assigned to all students in that section by default (per the pre-filled model below); the Form Master can remove a subject for a specific student as the exception. A student's "Total Obtainable," average/percentage, and grade are calculated from `(their enrolled_subject_count × 100)`, never a hardcoded count. **Class position/ranking must be computed by percentage/average, not raw total score**, so a student with fewer enrolled subjects (due to a dropped subject) isn't unfairly disadvantaged against classmates with a full subject load.
- **Attendance scope (confirmed 2026-10-05): daily class-level attendance only** — one record per student per day, owned entirely by the Form Master. No per-subject/per-period attendance tracking for launch; `attendance` table does not need a `subject_id`.
- **Term status flag (confirmed 2026-10-05):** each class-term combination has a status — `scores_pending` → `scores_complete` → `published`. Report cards/rankings should not be treated as final until status is `published`. **Admin explicitly publishes a term's report cards as a batch action** (not automatic the instant all pieces are present) — this is the finalization step, likely tied to Principal/Head of Primary sign-off matching the comment fields found on the real templates.
- **Two independent teacher roles, same person can hold both simultaneously, scoped differently:**
  - **Form Master** — assigned to exactly one class (`class_teachers` table: teacher × class). Read-only on all student results across every subject in that class. Write access specifically on the **form teacher's remark** (a separate field/table, not a column shared with subject scores, so RLS can scope write access cleanly without needing column-level permissions). Responsible for managing each student's subject enrollment in their class every term.
  - **Subject Teacher** — assigned to one or more (subject, class) pairs (`teacher_subject_assignments` table: teacher × subject × class) — can span multiple classes for the same subject (e.g. teaches `PRY-MTH` in Classes A, B, and C). Write access to scores only for students actually enrolled in that subject for that term.
- **Scores vs. remarks are separate tables:** `subject_scores` (student × subject × term, written by the subject teacher) and `class_term_remarks` (student × class × term, written by the form master) are kept separate — not columns on one shared row — so each gets its own simple RLS policy. Report card generation joins both at render time.
- **Subject enrollment model (per term):**
  - `student_subject_enrollments` (student × subject × class × term) is the record that actually governs subject-teacher visibility/write access — not just "is this student in a class this teacher teaches."
  - **Default: all core/standard subjects for a class are pre-filled (auto-enrolled) for every student each term** — the form master is not building the list from scratch. The form master can **explicitly drop** a specific subject for a specific student as the exception, not opt each student in individually. This exists specifically to minimize teacher admin burden.
  - RLS check for subject-teacher score access is two-part: (1) teacher has a `teacher_subject_assignments` row for that subject+class, AND (2) a `student_subject_enrollments` row exists for that student+subject+term.
- **Class assignment is session-level, not per-term:** a student's class is set once per academic session (changes only at promotion, once a year) and stays fixed across all 3 terms within that session — `class_id` lives directly on the student's session-scoped record, not in a separate per-term assignment table (unlike subject enrollment, which is per-term).

### Authentication & user categories
- **Mechanics:** every person who can log in gets one row in Supabase's `auth.users` (UUID primary key). A separate `profiles` table (one row per `auth.users.id`) holds `role`, `full_name`, `job_title`, and `section_scope` — this is the application-level permission layer, since Supabase Auth itself has no built-in role concept. Role is also synced into the JWT's `app_metadata` (server-set only, never user-editable) so RLS policies can check it without an extra DB lookup where needed.
- **User categories and their auth treatment:**
  - **Admins** (`role = 'admin'`): Director, Administration Officer, Principal, Head of Primary. All log in via **email + password**. Job titles are stored in `job_title` for display (e.g. signature blocks on official documents) but access is governed by `section_scope`:
    - Director, Administration Officer → `section_scope = NULL` (full access across both Primary and Secondary sections)
    - Principal → `section_scope = 'secondary'` (restricted to secondary-section data only)
    - Head of Primary (Head master/mistress) → `section_scope = 'primary'` (restricted to primary-section data only)
    - RLS pattern on student-facing tables: `section_scope IS NULL OR section_scope = <student's section>`
  - **Teachers** (`role = 'teacher'`): log in via **email + password**. Form Master / Subject Teacher assignments (already defined) govern what they can touch, separate from login mechanics.
  - **Parents** (`role = 'parent'`): log in via **phone number + OTP**. Linked to student(s) via `parent_students` join table. Requires a third-party SMS provider connected to Supabase (Supabase does not send SMS itself) — e.g. Termii (built for Nigerian market) or Twilio. **This adds a small per-message SMS cost not yet in the hosting estimate** — to be priced when parent auth is actually implemented.
  - **"New User" / prospective parent (pre-enrollment applicant):** does **not** get a Supabase Auth account. The admission application is a public, unauthenticated form submission creating a row in an `applications` table with its own reference number (e.g. `APP/2026/0017`, separate scheme from student admission numbers). Applicant checks status via reference number + phone number lookup (no session/login). **Only once the school admits the student and admin finalizes enrollment** does the system create the actual parent Auth account (phone + OTP) and the student's admission number — this is the conversion point from applicant to parent. The `applications` row persists as historical record, optionally linked to the resulting student record.
  - **IT/Builder/Developer:** not an in-app role — infrastructure-level access only (Supabase dashboard project ownership, GitHub repo). No in-app "developer" role needed for launch. A future `super_admin` in-app tier (above `admin`, for config tasks the Director shouldn't need to touch) is a possible later addition, not required now.

### Hosting & cost plan (first 3 months)
- **Domain:** ~$12–15/yr for a `.com`, or ~₦15,000–30,000/yr (~$10–20) for a `.com.ng`/`.ng` via a NIRA-accredited registrar if the school prefers a Nigerian-specific domain (more locally credible to parents, more registration friction). Decision pending school's preference.
- **Backend:** Supabase. Free tier ($0) during dev/build phase; **must move to Supabase Pro ($25/mo)** before onboarding real school users, since the Free tier pauses projects after 1 week of inactivity — not acceptable for a live production system.
- **Hosting:** Vercel. Free/Hobby tier ($0) during dev/build phase only — **Vercel's Hobby tier ToS disallows commercial use**, so once live for the school (a paid/commercial context), must move to **Vercel Pro ($20/mo)**.
- **Email:** Resend free tier (3,000 emails/month) — sufficient at this scale; Supabase's built-in email is rate-limited and not production-safe, so a dedicated SMTP provider is needed regardless of plan tier.
- **Recommended approach:** stay on free tiers through the build/testing phase (no real users yet, so Vercel ToS and Supabase's pause risk don't apply), then switch to Supabase Pro + Vercel Pro shortly before onboarding real teachers/students — keeps actual first-3-months spend closer to $60–90 rather than paying Pro rates for the full 3 months.

---

## 3. Open Items / Not Yet Decided

- Exact database schema (students, classes, teachers, attendance, results, subjects, `teacher_classes`, `posts`, `report_cards`) — pending discovery interview with the school.
- Term structure (how many terms/year), grading scale, and report card field layout — to be extracted from the school via the discovery interview (script already produced) and a real sample report card.
- PDF generation implementation detail: Edge Function + hosted HTML-to-PDF API vs. small self-hosted Node/Python service — deferred until report card format is known.
- SMS provider choice for parent OTP auth (Termii vs Twilio vs other) and its cost — to be decided when parent auth is implemented.
- Confirm Director/Administration Officer should have `section_scope = NULL` (full access) — this is an assumption, not explicitly confirmed by the school yet.
- Confirm whether JSS and SSS will actually end up with different subject lists in practice, or whether the Principal will select the same 25 subjects into both — schema supports either, but worth knowing the school's real intent.
- Whether classes have multiple parallel arms (e.g. Primary 1A/1B) or one class per grade level — affects how `class_teachers`/`teacher_subject_assignments` reference classes.
- Fee structure and whether to publish it on the website — not yet provided by the school.
- Privacy Policy / Terms of Use — school hasn't indicated a preference (existing text vs. generic draft) yet.
- Which email address is authoritative: intake form shows `almumunuminternational@gmail.com`, report sheet letterhead shows `almuminuninternational@gmail.com` — using the report sheet version for now, confirm with school.

---

## 4. Change Log

- **2026-09-30:** Initial context file created, consolidating all decisions locked so far (backend, RLS, edge functions, PDF generation, offline-first architecture, Flutter confirmed, build sequencing, website architecture, SEO requirements).
- **2026-10-02:** Added school name (Al-Muminun), hosting/cost plan for first 3 months (Supabase + Vercel free-to-Pro transition plan, domain options), and document generation quality bar (print-design HTML/CSS templates rendered via headless browser, shared branding, signature/stamp placeholders).
- **2026-10-02:** Added identity & identifier scheme — UUID as internal ID for all roles; email login for staff, phone login for parents, no student login yet (parent sees linked children); admission number format `ALM/<year>/<sequence>` generated server-side with real historical enrollment year entered by admin, 4-digit padding, immutable once assigned; legacy school serial numbers discontinued.
- **2026-10-02:** Added academic structure — section-scoped subject codes (`{SECTION}-{SUBJECT}`); Form Master (class-level, read-only results + remark write) vs Subject Teacher (subject+class-level, score write) as independent roles a teacher can hold simultaneously; scores and remarks kept in separate tables for clean RLS; per-term subject enrollment pre-filled by default with explicit drop as the exception; class assignment is session-level (fixed across all 3 terms, changes only at promotion).
- **2026-10-02:** Corrected school name to Al-Muminun (was misspelled Al-Muminin throughout). Scaffolded Next.js project: Next.js 16 (Turbopack, TypeScript, Tailwind v4, App Router), shadcn/ui (Base UI, Nova preset — note: new shadcn CLI, no `form` component available standalone, using react-hook-form + zod with `label`/`input` instead), Supabase client libraries, `(marketing)`/`(portal)` route groups created, `.env.local` scaffolded. Real sample report card obtained from the school (Senior Secondary) — shows actual subject list, CA(40)+Exam(60)=100 mark structure, and remarks scale (Excellent/V.Good/Good/Fair/Poor); to be used as the reference for the report card schema and PDF template.
- **2026-10-05:** Added authentication & user categories — `profiles` table (role, job_title, section_scope) as the permission layer on top of `auth.users`; admins log in by email (Director/Admin Officer = full access, Principal = secondary-only, Head of Primary = primary-only via `section_scope`); teachers by email; parents by phone+OTP (needs a connected SMS provider, cost TBD); prospective parents get no auth account pre-enrollment, just a public `applications` table with its own reference number, converted to a real parent account only on admission; IT/developer access is infra-level only, no in-app role needed yet.
- **2026-10-05:** Added full School Profile section from the school's completed intake form (address, founder, year founded, curriculum, facilities, clubs, achievements, contact, social, brand color, language, admission requirements). Corrected academic structure from 3 sections (Primary/JSS/SSS) to **2 sections (Primary incl. Nursery, and Secondary incl. JSS+SSS)**, confirmed by the school's actual report sheet templates — subject code prefixes are now `PRY-`/`SEC-` only. Extracted and locked the real subject lists for both sections (20 Primary subjects, 25 Secondary subjects) with proposed codes, and confirmed the CA(40)+Exam(60)=100 mark structure plus the Class Teacher's Comment + Headmaster/Principal's Comment fields from the real templates. Confirmed teacher-subject-class assignments and Form Master role are reassigned every term by any admin.
- **2026-10-05:** Confirmed computation rule — no track split; all subjects assigned to all students by section by default, Form Master removes exceptions; totals/averages/grades computed from each student's actual enrolled subject count, not a fixed section total; class ranking must use percentage/average, not raw total, to stay fair across students with different subject counts.
- **2026-10-05:** Reverted to a **3-section academic taxonomy** (Primary/Nursery, JSS, SSS), correcting the earlier 2-section conclusion — admin `section_scope` stays 2-valued (Principal covers both JSS+SSS) but is a separate concept from the 3-valued academic section. Replaced the single-table subject model with a **two-layer model**: `subjects` (admin-managed global catalog with name + abbreviation) and `section_subjects` (per-section offerings, selected by the relevant section head from the catalog, auto-generating the section-scoped code) — all enrollment/scoring tables reference `section_subjects`, not the catalog directly. Locked attendance scope to daily class-level only (Form Master owns it, no per-subject attendance). Locked a term status flag (`scores_pending` → `scores_complete` → `published`) with admin performing an explicit batch "publish" action to finalize a term's report cards.
- **2026-10-05:** Confirmed all four subject-model defaults: admin can bypass section heads and toggle offerings directly; adding a subject mid-term auto-enrolls existing section students immediately (retroactive, not forward-only) since the publish gate makes this safe; deactivating a subject preserves historical data; catalog abbreviation is set by admin at subject-creation time. Added interaction rule: adding a subject to an already-`scores_complete` class-term must auto-revert its status to `scores_pending`.
- **2026-10-05:** Added 10-phase implementation roadmap (Phase 0 Security/Hygiene through Phase 9 Flutter Mobile App), sequenced by dependency. Flagged urgent security issue: `.env.local.example` contained real Supabase keys including the service role key — needs sanitizing to empty placeholders immediately. Scaffold verified healthy: production build, type-check, and lint all passing; repo pushed to `github.com/SheriffMudasir/al-muminun-school-management-system`.
- **2026-10-05:** Completed **Phase 1 — Database Foundation**. Implemented 6 enums, 15 tables with RLS active immediately upon creation, 2 triggers, and 4 helper functions across 4 logical migration files:
  - `001_create_enums_and_core_tables.sql`: enums (`academic_section`, `admin_section_scope`, `user_role`, `attendance_status`, `term_status`, `term_name`), `profiles`, `sessions` (with partial unique index on `is_current = true`), `terms`, `is_admin()` helper function, and schema default privileges.
  - `002_create_classes_students_admissions.sql`: `classes`, `students`, `admission_counters`, `generate_admission_number(p_year)` atomic function, `admin_can_access_section` helper functions, and `enforce_immutable_admission_number` trigger.
  - `003_create_subjects_and_assignments.sql`: `subjects`, `section_subjects` (with `trigger_set_section_subject_code` auto-generating e.g. `PRIMARY-MTH`, `JSS-MTH`), `class_teachers` (Form Master), `teacher_subject_assignments` (Subject Teacher).
  - `004_create_enrollments_scores_attendance.sql`: `student_subject_enrollments`, `subject_scores` (with auto-computed stored total), `class_term_remarks`, `attendance`, `class_term_status`, and deferred teacher read policies on `students`.
  - **Key architectural insights captured during Phase 1:**
    1. *RLS Recursion Fix:* Postgres throws `42P17: infinite recursion detected` when a policy on `profiles` queries `profiles` under authenticated context. Solved permanently using `SECURITY DEFINER STABLE` functions (`is_admin()` and `admin_can_access_section()`) with `SET search_path = public`, which avoids self-recursion and enables Postgres to cache role queries within each statement.
    2. *Schema Permissions:* Explicit `GRANT ALL` and `ALTER DEFAULT PRIVILEGES` for standard Supabase roles (`authenticated`, `anon`, `service_role`) on `public` tables/routines/sequences are required so requests reach RLS policies without getting stopped by table-level privilege checks.
    3. *Admission Number Immutability:* Enforced at the database level with a `BEFORE UPDATE` trigger on `students` raising an exception if `admission_number` is altered.
    4. *Code Generation:* Enforced via a `BEFORE INSERT OR UPDATE` trigger on `section_subjects` constructing the `{SECTION}-{ABBR}` code automatically if omitted.
    5. *Verification:* Generated full TypeScript definitions in `src/lib/supabase/database.types.ts` and wired into SSR clients. All 11 automated test suites covering scoped admin access, Form Master remark/attendance/scores rules, Subject Teacher two-part write authorization, and parent restrictions executed and passed. Zero TypeScript errors, zero lint warnings/errors, production build verified.

