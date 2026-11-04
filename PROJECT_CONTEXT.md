# School Management System — Project Context & Decision Log

> **Purpose:** This file is the single source of truth for architectural decisions made on this project. It is meant to be read by AI coding agents (and future contributors) for context awareness before generating code. Update this file every time a new decision is locked in — do not let decisions live only in chat history.

**Last updated:** 2026-11-04 (Vercel CD Readiness, Parent Magic-Link Callback Routing, Paginated User Resolution, Nomenclature & Academic Realignment)

---

## 1. Project Overview

A school management system for **Al-Muminun International Academy** (currently under 500 students), consisting of:
- A public-facing marketing website (SEO-optimized, modern, high-grade design)
- A News/Blog/Events section
- An authenticated portal for teachers (and later admins/parents) to manage attendance, results, and reports
- A future Flutter mobile app for teachers, built once the web version is mature

Built and engineered by **Edgetechnical Solutions Limited** (RC: 9259130, TIN: 2621961807006, Tel: 08102301860), using AI coding agents to accelerate the build. Cost-effectiveness, robust security, and shipping speed are explicit priorities.

---

## 1z. Implementation Phases (sequenced by dependency, locked 2026-10-05)

Each phase is independently shippable/testable before the next begins.

- **Phase 0 — Security & Hygiene (COMPLETED 2026-10-05):** sanitize `.env.local.example` (placeholders only, no real keys); add `middleware.ts` for Supabase session refresh.
- **Phase 1 — Database Foundation (COMPLETED 2026-10-05):** all 15 tables and comprehensive RLS policies implemented and verified in Supabase (`profiles`, `sessions`, `terms`, `classes`, `students`, `admission_counters`, `subjects`, `section_subjects`, `class_teachers`, `teacher_subject_assignments`, `student_subject_enrollments`, `subject_scores`, `class_term_remarks`, `attendance`, `class_term_status`). TypeScript types generated and wired into Supabase client/server/middleware instances. All 11-part automated RLS policy and business logic test suites passing.
- **Phase 2 — Auth & Portal Shell (COMPLETED 2026-10-06):** Initial administrator setup flow, institutional login, JWT role syncing, role-guarded portal shell, layout, dashboard cards, navigation.
- **Phase 3 — Admin Core Workflows (COMPLETED 2026-10-06):** Academic Session & Term manager (Director creates/switches sessions e.g. 2026/2027 and sets active term: `first`, `second`, or `third`); master subject catalog CRUD + "Seed School Default Catalog" (20 Primary + 25 Secondary subjects locked from report sheets); section offering selection (`section_subjects`) with section scoping; class roster management across sections (`primary`, `jss`, `sss`) for active session; teacher provisioning & dual Form Master (`class_teachers`) and Subject Teacher (`teacher_subject_assignments`) assignments; student onboarding via individual entry and bulk CSV import with atomic immutable admission number generation (`ALM/<year>/<0001-9999>`) and automatic enrollment into active section subjects. All 22 automated test cases passing. Zero TS errors, zero lint warnings/errors, production build verified.
- **Phase 4 — Teacher Workflows (COMPLETED 2026-10-08):** Form Master (daily attendance register with "mark all present", subject enrollment matrix drops/re-enrollments, remarks with chip suggestions); Subject Teacher (scoresheet with draft saving, CA1 0-20, CA2 0-20, Exam 0-60, live total/grade, submit with completeness validation); RPCs `submit_subject_scores` and `reopen_subject_assignment`; trigger auto-advance to `scores_complete` and mid-term reset on offering activation; Section Head review screen (`admin_comment`) and assignment unlock; strict RLS gating; all 25 automated tests passing.
- **Phase 5 — Report Card Generation & Publish (COMPLETED 2026-10-08):** High-fidelity print-optimized report card engine matching physical sheets (Primary & Secondary layouts); 10-column mirrored bilingual score table with authentic Arabic-Indic numerals (`١٠٠`, `٦٠`, `٤٠`); dynamic total obtainable calculation based on student active enrollments; ranking strictly by average percentage (not raw total); watermark crest at 6% opacity; admin batch publishing with optional resumption date override (`next_term_begins`); batch print route (`/portal/admin/reports/[classId]/print`) and individual print route (`.../student/[studentId]/print`); migration `008_report_cards_and_publishing.sql`; 37 automated tests passing (84 total). Zero TS errors, zero lint warnings/errors, production build verified.
- **Phase 6 — Public Marketing Website (COMPLETED 2026-10-08):** Full public marketing website (Homepage, About, Programs, Admissions, Status Checker, News & Events with ISR, Contact); unauthenticated admissions application workflow generating atomic sequential reference numbers (`APP/<year>/<0001-9999>`); print voucher modal and real-time status tracker; full Schema.org JSON-LD structured data (`School`, `EducationalOrganization`, `FAQPage`, `BreadcrumbList`, `NewsArticle`); verified geodata (Plus Code `65M8+2R Kwamba`, NIPOST `NI 23 A31 CC`, Postal code `910101`, Google Maps direct links); migration `009_create_applications_and_posts.sql`; dynamic `sitemap.ts` and `robots.ts`; 22 automated tests passing (106 total). Zero TS errors, zero lint warnings/errors, production build verified.
- **Phase 7 — Parent Portal (COMPLETED 2026-10-09):** Applicant→parent conversion server action (`convertApplicationToStudent`) with atomic admission number generation, parent auth user provisioning (`role='parent'`), sibling parent reuse, and atomic rollback; admin applications management dashboard (`/portal/admin/applications`); interim email magic link/OTP auth (`shouldCreateUser: false`) rejecting unregistered emails with dedicated `/login/parent` route and tabbed login; parent portal UI (`/portal/parent` children roster, `/portal/parent/[studentId]` detailed record view with ungated attendance and published-only scores/remarks); shared headless Chrome PDF engine (`src/lib/pdf/render.ts`, `templates.ts`, `storage.ts`) generating vector-sharp Report Cards and Admission Vouchers with Supabase storage caching and republish cache invalidation; NDPA 2023-compliant Privacy Policy published at `/privacy-policy` and linked across footers & forms; migration `010_parent_portal.sql` (`parent_students`, RLS policies, storage buckets `report-cards` and `admission-vouchers`); 16 new automated test cases passing (122 total across all phases). Zero TS errors, zero lint warnings/errors, production build verified.
- **Phase 8 — Production Hardening & Launch (COMPLETED 2026-10-12):** Next.js production HTTP security headers (HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, X-Powered-By suppression); high-throughput batch student onboarding RPC (`bulk_enroll_students`) with chunking in `bulkEnrollStudentsAction` supporting 500+ students without timeout; database performance indexes on high-traffic foreign keys (`idx_students_class_id`, `idx_parent_students_*`, `idx_attendance_*`, `idx_subject_scores_*`); cross-role RLS isolation matrix verification; migration `011_production_hardening_and_batch_onboarding.sql`; 22 new automated test cases passing (144 total across all test suites). Zero TypeScript errors, zero lint warnings/errors, production build verified.
- **Phase 9 — Flutter Mobile App:** begins once the web platform is mature, consuming the same backend built in Phases 1–5.

---

## 1a. School Profile & SEO Foundation (content data, official documents, verified geodata)

- **Full institutional name:** Al-Mu’minun International Academy — Nursery, Primary and Secondary School (مدرسة المؤمنين العالمية الأكاديمية - للحضانة والابتدائية والثانوية)
- **Short brand name:** Al-Mu’minun Academy (مدرسة المؤمنين)
- **Portal identity:** Al-Mu'minun Portal / SMS (بوابة المؤمنين الأكاديمية)
- **Motto / Slogan:** *The Right Paths* (الصراط المستقيم)
- **Foundational inscription:** *Where knowledge is built upon the piety of Allah* (حيث يُبنى العلم على تقوى الله)
- **School Center Inscription / Markaz Identification:**
  - Arabic: `مركز المؤمنين` (Markaz Al-Mu'mineen)
  - Motto on building fascia: `العلم كتاب وسنة على فهم السلف الصالح` (*Knowledge is the Book and Sunnah upon the understanding of the righteous predecessors*)
  - English subtitle: `Center for the Believers for Qur'anic Memorization and Islamic Studies`
- **Verified Physical Location & Geodata (from Google Maps & NIPOST):**
  - **Official Google Maps Listing:** `AL-MU'MINUN INTERNATIONAL ACADEMY SULEJA` (5.0 ★★★★★, Category: Educational institution)
  - **Google Maps Direct URL:** `https://maps.app.goo.gl/C5fkoy8V7buoxUvL9`
  - **Google Plus Code:** `65M8+2R Kwamba` (Kwamba, Suleja, Niger State)
  - **Postal Code:** `910101` (Suleja postal district)
  - **NIPOST Digital Postcode:** `NI 23 A31 CC` (Building units `CC10`, `C09`)
  - **Full Physical Address:** `Angwan Gwari New Site, Kwamba 910101, Suleja, Niger State, Nigeria`
  - **Transit / Access Route:** via Bida-Abuja Rd / Izom-Suleja-Gwari Rd / Madalla Rd / A124; near Al-Ansar Academy and Al-Ulum International School
- **SEO Structured Data Specification (`schema.org/School` and `EducationalOrganization` for Phase 6):**
  - `@context`: `https://schema.org`
  - `@type`: `["School", "EducationalOrganization"]`
  - `name`: "Al-Mu’minun International Academy"
  - `alternateName`: ["Al-Mu’minun Academy Suleja", "Al-Mu'minun International Academy Suleja", "مدرسة المؤمنين العالمية الأكاديمية", "Markaz Al-Mu'mineen"]
  - `description`: "Islamic and Western dual-curriculum academy providing Nursery, Primary, and Secondary education with Qur'anic memorization (Tahfeez) in Suleja, Niger State, Nigeria."
  - `url`: Canonical domain (to be finalized in Phase 8)
  - `logo`: `https://<domain>/logo.png`
  - `image`: `https://<domain>/logo.png`
  - `hasMap`: "https://maps.app.goo.gl/C5fkoy8V7buoxUvL9"
  - `address`:
    - `streetAddress`: "Angwan Gwari New Site, Kwamba"
    - `addressLocality`: "Suleja"
    - `addressRegion`: "Niger State"
    - `postalCode`: "910101"
    - `addressCountry`: "NG"
  - `geo`: Plus code `65M8+2R Kwamba` (~9.182° N, ~7.166° E)
  - `telephone`: ["+2348062613710", "+2347066650238", "+2348035553148"]
  - `email`: "almuminuminternational@gmail.com"
- **Founder/Director:** Alhaji Yusuf Abdussalam Jabratah
- **Year founded:** 2023
- **Class levels:** Nursery (Nursery 1–3), Primary (Primary 1–5), Junior Secondary (JSS 1–3), Senior Secondary (SSS 1–3). (Note: Creche is not offered).
- **Curriculum & Examination Bodies:** Dual Curriculum: Nigerian National Curriculum integrated with Islamic & Arabic Studies (تكامل المنهج الوطني الحديث والعلوم الشرعية). Comprehensive preparation for BECE, WAEC, NECO, NBAIS (National Board for Arabic and Islamic Studies), and UTME.
- **Accreditation/affiliation:** None for now (as of form completion)
- **Current academic session:** 2026/2027
- **Facilities:** Library, Science & Computer Labs, Mosque arena, Sports facilities, Hostels for boarders (Note: Official school bus services are not available yet; parents arrange private/community commute).
- **Clubs/societies:** Press Club, Drama Club, JET Club, and others
- **Notable achievement to highlight:** Graduation of 9 Qur'an memorizers (Tahfeez)
- **Admission requirements:** 2 passport photographs, photocopy of birth certificate, last academic result
- **Contact Details:**
  - **Phone Inquiry Line:** `07066650238` (primary call line specified on intake form)
  - **WhatsApp Inquiry Line:** `08035553148` (dedicated WhatsApp line specified on intake form)
  - **Google Business Phone Line:** `0806 261 3710` (displayed on official Google Maps profile)
  - **Additional School Lines (from Report Sheet headers):** `08062613710`, `07031625392`, `08057762675`
  - **Official Emails:**
    - Primary/Nursery Letterhead: `almuminuminternationalacademy@gmail.com`
    - Secondary Letterhead: `almuminuminternational@gmail.com`
- **Social media:** Facebook — "AL-Mu'minun Int'l Academy Suleja"
- **Preferred Brand Colors:** `Sky blue & Royal blue` (aligns with `#1E3A8A` Brand Royal Blue and `#0284C7` Sky Uniform tokens)
- **Language parity:** Bilingual (`ARABIC and ENGLISH`) across portals, documents, and marketing sections

---

## 1b. Brand & Visual Identity System (Official Design System v1.0, locked 2026-10-08)

### Color Tokens & Semantic Palette
Derived directly from the school's crest, physical campus architecture (Royal Blue wainscoting on clean off-white masonry), student uniforms (Sky Blue jalabiyyas/hijabs), and official examination result sheets:
- **Brand Royal Blue (`#1E3A8A` / `hsl(224, 76%, 33%)`):** Primary brand color; portal sidebar, active nav links, official report sheet headers, table header fills (`thead`).
- **Royal Interactive (`#2563EB` / `hsl(217, 91%, 60%)`):** Primary buttons, interactive focus rings, active tab indicators.
- **Navy Deep (`#0F172A` / `hsl(222, 47%, 11%)`):** Body typography, dark contrast headers, high-contrast dark portal surfaces.
- **Sky Uniform (`#0284C7` / `hsl(201, 96%, 39%)`):** Secondary accent, badges, info alerts, report card secondary headers.
- **Sky Subtle (`#E0F2FE` / `hsl(204, 94%, 94%)`):** Hover states, selected table rows, info card backgrounds.
- **Crest Gold (`#D97706` / `hsl(38, 92%, 44%)`):** Crest ribbon outline, awards, Qur'an memorizer milestones, honors.
- **Gold Surface (`#FEF3C7` / `hsl(48, 96%, 89%)`):** Pending state badges, distinction highlight cells.
- **Report Red (`#DC2626` / `hsl(0, 72%, 51%)`):** Official "REPORT SHEET" title accent, destructive actions, missing score warnings.
- **Canvas Neutral (`#F8FAFC` / `hsl(210, 40%, 98%)`):** Main portal canvas background, subtle table alternating rows.
- **Card Surface (`#FFFFFF`):** Elevated cards, input fields, printed page background.
- **Border Neutral (`#E2E8F0`):** Subtle borders, table cell dividers, separator rules.

### Typography & Bidirectional System
- **Latin Primary:** Plus Jakarta Sans / system-ui (Dashboard UI, Analytics, Portals)
- **Arabic Primary:** IBM Plex Sans Arabic / Noto Sans Arabic (UI, Forms, Bilingual headers)
- **Academic & Religious Serif:** Amiri (Qur'an Titles, Religious Studies, Certificates, `كشف الدرجات`)
- **Monospace & Numerical:** JetBrains Mono / Geist Mono with `tabular-nums` (Admission IDs `ALM/2026/0001`, marks 0–100, calculations)
- **Bidirectional Rule:** Layouts with Arabic text must declare `dir="rtl"` and use logical Tailwind classes (`ms-`, `me-`, `ps-`, `pe-`).

### Crest Anatomy & Asset Rules
- **Four Core Elements:** (1) The Open Book (Al-Qur'an / divine & modern knowledge); (2) Radiating quill / minaret / sun rays; (3) Triangular academic shield in Royal Blue border with inner Gold fill; (4) Banners: top banner `"AL-MU'MINUN ACADEMY"`, bottom ribbon `"THE RIGHT PATHS"` (الصراط المستقيم).
- **Physical Assets:** Static school logo stored at `/logo.png` (`public/logo.png`), `/images/logo.png`, and `/images/almuminun-logo.png`.
- **Watermark Specification:** Render the crest or institutional name in the center of grade tables at 6% opacity (`#1E3A8A` tint) on printed/generated report cards.

---

## 2. Locked Architectural Decisions

### Backend: Supabase
- **Decision:** Use Supabase (Postgres + Auth + Storage + Realtime + RLS) as the single backend.
- **Permissions model: Row-Level Security (RLS)** on all tables.
- **Business logic layer:** Supabase Edge Functions / Next.js API routes & Server Actions — not written directly inside frontend components.

### PDF & Document Generation Quality Bar
- Standalone HTML/CSS print templates with exact physical sheet styling: margins, visual hierarchy, consistent typography, `@page`/`page-break` CSS rules, watermark, bilingual columns, Arabic numerals, and official signature/stamp placeholders.
- **Current state (as of Phase 6):** both the Terminal Report Cards and the Admission Voucher Slip are rendered via `window.print()` on a styled page (CSS Paged Media, `@media print`, `print:hidden` chrome suppression) — not server-generated files. This produces sharp, correctly-styled output, but **the browser injects its own print headers/footers** (date/time, page `<title>`, URL, page number) around the content, which the page's own CSS cannot suppress — this is a real quality issue on the public Admission Voucher specifically, since parents printing it have no reason to know to disable that browser setting, and it currently leaks the dev `localhost:3000` URL onto an official-looking document.
- **Decision (locked 2026-10-08): defer the real fix to Phase 7, build it once as a shared utility** rather than twice. The fix is **server-side PDF generation + direct download** (matching the pattern seen in a reference system, Bayero University's student portal, which generates an actual downloadable PDF file behind a "Download" button) — not email delivery, which the developer considers unnecessary added complexity for this use case. The existing `report-card-sheet.tsx` and the admission voucher markup are already correct and reusable — they just need to be rendered headless (Puppeteer/Playwright, per the Edge Function or Vercel serverless pattern already scoped for report card PDFs) and returned/stored as a real file instead of relying on `window.print()`. **Given the school explicitly values document presentation quality as a core strength of this system** (stated early in the project), this shared PDF utility should be treated as a priority piece of Phase 7, not an afterthought.

### Identity & Identifier Scheme
- **Internal system ID (all roles):** Supabase Auth's UUID.
- **Login credential:** Teachers/Admin/Staff → email; Parents → **interim: email magic link/OTP** (changed 2026-10-09 — see below); Students → parent-linked account.
- **Parent auth — interim decision (2026-10-09):** phone+OTP requires a paid third-party SMS provider (Termii/Twilio), which isn't affordable yet. Switching to **Supabase's built-in email auth** (free, no third-party integration) as the launch method for Phase 7 — a parent signs in via magic link or emailed code, using the email already collected at application time. `profiles.phone` is still collected and stored (for future WhatsApp notifications and day-to-day contact) but is not the login credential for now. This is a swap of the Auth *method* only — RLS policies, `parent_students`, and the conversion flow are all unaffected and don't need to change when phone+OTP is reintroduced later once budget allows (existing accounts get the verified phone linked to their existing `auth.users` row rather than re-registering).
- **Admission Number:** `ALM/<enrollment_year>/<sequence>` (e.g. `ALM/2026/0042`) generated atomically via `admission_counters`. Immutable once assigned.
- **Application Reference Number (Phase 6):** `APP/<year>/<sequence>` (e.g. `APP/2026/0001`) generated atomically for prospective students upon public application submission.

### Academic Structure: Roles, Subjects, and Enrollment
- **3 Academic Sections:** `primary` (includes Nursery), `jss`, `sss`.
- **2 Admin Scopes:** `primary` (Head of Primary) and `secondary` (Principal covers JSS+SSS).
- **Two-layer subject model:** `subjects` (global catalog) and `section_subjects` (per-section offerings).
- **Submission & Publishing mechanism (Phases 4 & 5):**
  - Subject Teachers submit scores via `submit_subject_scores(p_assignment_id)`.
  - Once all assignments for a class and term are submitted, status auto-advances to `scores_complete`.
  - Section Head enters `admin_comment`, reviews Form Master remarks, and can reopen assignments if needed (`reopen_subject_assignment`).
  - Admin publishes results via `publish_class_term_results(p_class_id, p_term_id, p_next_term_begins)` with optional resumption date override.
  - Published status locks editing across teacher workflows.
  - Unpublish via `unpublish_class_term_results` reverts to `scores_complete`.

### Grading & Ranking Standard (Phase 5)
- **Nigerian Standard Grading Scale:**
  - 70–100%: **A** (EXCELLENT / ممتاز)
  - 60–69%: **B** (V.GOOD / جيد جداً)
  - 50–59%: **C** (GOOD / جيد)
  - 45–49%: **D** (FAIR / مقبول)
  - 40–44%: **E** (POOR / ضعيف)
  - 0–39%: **F** (POOR / راسب)
- **Dynamic Obtainable Marks:** `enrolled_subject_count * 100` dynamically computed per student.
- **Percentage-Based Ranking:** Class position/rank strictly calculated from student average percentage, never raw total score.
- **Authentic Arabic-Indic Numerals:** Range `U+0660`–`U+0669` (`٠`–`٩`).

---

## 3. Phase 6 Specifications — Public Marketing Website

### 3.1 Website Architecture
- Single Next.js project with `(marketing)` and `(portal)` route groups sharing styling and branding.
- Routes:
  - `/`: **Homepage** (High-impact Hero with bilingual title, Admission CTA, Core pillars, Stats, Programs preview, Campus photo showcase, Geographic location card, Announcements).
  - `/about`: **About Us** (School history since 2023, Founder Alhaji Yusuf Abdussalam Jabratah, Vision & Mission, Educational Philosophy, Facilities, Qur'anic Tahfeez graduation milestones).
  - `/admissions`: **Admissions & Online Application** (Intake requirements, process steps, downloadable brochure, and the interactive public application form that creates rows in `applications` table).
  - `/admissions/status`: **Application Status Checker** (Public lookup by `reference_number` + `parent_phone`).
  - `/programs`: **Academic Curriculum** (Nursery/Early Childhood, Primary Education, Junior Secondary School, Senior Secondary School, Tahfeez al-Qur'an program, Co-curricular clubs: Press, Drama, JET).
  - `/news`: **News & Events** (Incremental Static Regeneration / ISR, categorized articles, announcements, academic calendar highlights).
  - `/contact`: **Contact & Directions** (Inquiry form, Google Maps interactive embed link `https://maps.app.goo.gl/C5fkoy8V7buoxUvL9`, Plus Code `65M8+2R Kwamba`, NIPOST Digital Postcode `NI 23 A31 CC`, Postal Code `910101`, direct telephone & WhatsApp action links).

### 3.2 Database Schema for Phase 6 (`009_create_applications_and_posts.sql`)
1. **`applications` table:**
   - `id uuid primary key default gen_random_uuid()`
   - `reference_number text unique not null` (format `APP/<YYYY>/<0001-9999>`)
   - `student_full_name text not null`
   - `date_of_birth date not null`
   - `gender text not null` (`male` | `female`)
   - `applying_for_section academic_section not null` (`primary` | `jss` | `sss`)
   - `applying_for_grade text not null` (e.g. `Primary 1`, `JSS 1`)
   - `parent_full_name text not null`
   - `parent_phone text not null`
   - `parent_email text`
   - `residential_address text not null`
   - `previous_school text`
   - `status text not null default 'pending'` (`pending` | `under_review` | `admitted` | `rejected`)
   - `admin_notes text`
   - `created_at timestamptz not null default now()`
   - RLS: Anonymous can INSERT; Anonymous can SELECT only with matching `reference_number` AND `parent_phone`; Admins have full access.
2. **`application_counters` table & function `generate_application_reference(p_year int)`:**
   - Atomic sequential number generation resetting each year.
3. **`posts` table (News & Events):**
   - `id uuid primary key default gen_random_uuid()`
   - `title text not null`
   - `slug text unique not null`
   - `summary text not null`
   - `content text not null`
   - `category text not null` (`announcement` | `event` | `achievement` | `news`)
   - `cover_image text`
   - `published_at timestamptz not null default now()`
   - `is_published boolean not null default true`
   - `author_id uuid references profiles(id)`
   - RLS: Public read access for `is_published = true`; Admins write access.

### 3.3 SEO & Structured Data Requirements
- Complete metadata per page using Next.js `generateMetadata` / static `Metadata`.
- Canonical URLs and OpenGraph / Twitter tags.
- Dynamic `sitemap.xml` via `src/app/sitemap.ts`.
- `robots.txt` via `src/app/robots.ts`.
- JSON-LD structured data on all marketing pages:
  - `schema.org/School` and `EducationalOrganization` on Homepage.
  - `BreadcrumbList` on subpages.
  - `FAQPage` on Admissions page.

---

## 3.4 Phase 7 Specifications — Parent Portal & Document Generation Engine

### 3.4.1 Database Architecture (`010_parent_portal.sql`)
1. **`parent_students` table:**
   - `id uuid primary key default gen_random_uuid()`
   - `parent_id uuid not null references profiles(id) on delete cascade`
   - `student_id uuid not null references students(id) on delete cascade`
   - `relationship text not null default 'parent'` (`father` | `mother` | `guardian` | `parent`)
   - `created_at timestamptz not null default now()`
   - Unique constraint `(parent_id, student_id)`
2. **`applications.converted_student_id` foreign key:**
   - `alter table applications add column converted_student_id uuid references students(id) on delete set null`
3. **Granular Parent Row-Level Security (RLS) Policies:**
   - `parent_students`: Parents can view only their own linkage rows (`parent_id = auth.uid()`).
   - `students`: Parents can view only student rows linked via `parent_students`.
   - `attendance`: Parents can view attendance rows for their linked students without any term publishing gating.
   - `subject_scores`: Parents can view subject scores for linked students only when `class_term_status` is explicitly `'published'`.
   - `class_term_remarks`: Parents can view Form Master and Principal/Head remarks for linked students only when `class_term_status` is explicitly `'published'`.
4. **Supabase Storage Buckets:**
   - `report-cards`: Private storage bucket for rendered PDF report cards.
   - `admission-vouchers`: Private storage bucket for rendered admission application vouchers.

### 3.4.2 Shared Headless PDF Engine & Storage Caching
- **Headless Chrome Pipeline (`src/lib/pdf/render.ts`):** Puppeteer Core running against local Chrome on Windows / local environments and `@sparticuz/chromium` on serverless platforms.
- **Standalone Templates (`src/lib/pdf/templates.ts`):** Vector-sharp, inline-styled CSS print layouts for:
  - Official Report Cards (10-column mirrored bilingual table, Arabic numerals, center crest watermark at 6% opacity, Head of School & Form Master signature blocks, Edgetechnical Solutions Limited attribution).
  - Official Admission Vouchers (Application metadata, passport photo container, entrance exam guidance, physical address & geodata).
- **Storage Caching & Invalidation (`src/lib/pdf/storage.ts`):** Generated PDF buffers are cached in Supabase Storage (`report-cards/${studentId}_${termId}.pdf` and `admission-vouchers/${applicationId}.pdf`). If an administrator unpublishes or re-publishes a term, cached report cards are automatically invalidated and deleted from storage.
- **Download API Endpoints:**
  - `/api/pdf/report-card/[studentId]/[termId]`
  - `/api/pdf/admission-voucher/[applicationId]`

### 3.4.3 Applicant → Parent Conversion Workflow
- **Server Action (`convertApplicationToStudent`):**
  - Atomic admission number generation via `generate_admission_number(p_year)`.
  - Insert into `students` table and auto-enrollment into active section subjects.
  - Sibling detection: Reuses existing `profiles` row if `parent_email` matches an existing parent account; provisions new `auth.users` via Supabase Admin API with `role='parent'` if first child.
  - Links student to parent via `parent_students`.
  - Updates `applications` status to `'admitted'` and sets `converted_student_id`.
  - Atomic rollback: If any step fails during conversion, all provisioned records are safely cleaned up.

### 3.4.4 Parent Authentication & Portal Experience
- **Interim Authentication:** Supabase Auth OTP magic link (`shouldCreateUser: false`) rejecting unregistered emails with actionable guidance to contact the school office.
- **Portal Pages:**
  - `/portal/parent`: Roster of linked children with grade, admission number, and quick access.
  - `/portal/parent/[studentId]`: Dedicated child academic record view with attendance overview, published-only term results breakdown, and official downloadable PDF report card.

### 3.4.5 NDPA 2023 Privacy Policy
- Published at `/privacy-policy` with complete legal disclosure under the Nigeria Data Protection Act (NDPA) 2023 covering student records, parent contact details, child privacy, EU cloud hosting, and data rights.
- Clickable links embedded in marketing footer and public admissions intake forms.

---

## 3.5 Phase 8 Specifications — Production Hardening & Launch Checklist

### 3.5.1 HTTP Security Headers & Production Configuration (`next.config.ts`)
- `X-Frame-Options: SAMEORIGIN` (Clickjacking mitigation)
- `X-Content-Type-Options: nosniff` (MIME sniffing prevention)
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (HSTS enforcement)
- `Referrer-Policy: origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()` (Sensitive sensor API restriction)
- `poweredByHeader: false` (Suppression of `X-Powered-By: Next.js` header)

### 3.5.2 High-Throughput Batch Student Onboarding (`011_production_hardening_and_batch_onboarding.sql`)
- **`bulk_enroll_students(p_students jsonb)` RPC:** Single-roundtrip atomic database procedure designed to process bulk uploads for the school's historical ~500 students without serverless HTTP timeout.
- Generates sequential immutable admission numbers `ALM/<enrollment_year>/<0001-9999>`.
- Automatically activates `trigger_auto_enroll_student` to populate active section subjects in `student_subject_enrollments`.
- Chunked execution in `bulkEnrollStudentsAction` (batches of 50) for memory and payload safety with graceful fallback.

### 3.5.3 Database Performance Indexing Matrix
- `idx_students_class_id` on `students(class_id)`
- `idx_students_enrollment_year` on `students(enrollment_year)`
- `idx_parent_students_parent_id` on `parent_students(parent_id)`
- `idx_parent_students_student_id` on `parent_students(student_id)`
- `idx_attendance_student_term` on `attendance(student_id, term_id)`
- `idx_attendance_date` on `attendance(date)`
- `idx_subject_scores_student_term` on `subject_scores(student_id, term_id)`
- `idx_subject_scores_section_subject_term` on `subject_scores(section_subject_id, term_id)`
- `idx_enrollments_student_term` on `student_subject_enrollments(student_id, term_id)`
- `idx_enrollments_class_term` on `student_subject_enrollments(class_id, term_id)`

### 3.5.4 Production Launch & Deployment Runbook
1. **Infrastructure Upgrades:**
   - **Supabase Pro ($25/mo):** Enable Point-in-Time Recovery (PITR, 7-day retention), daily automated database backups, compute micro/small upgrade, and unpause prevention.
   - **Vercel Pro ($20/mo):** 60-second serverless execution limits (for headless Chrome PDF rendering), custom apex domain routing (`almuminun.sch.ng` / `almuminun.edu.ng`), and team analytics.
2. **Environment Variables Verification:**
   - `NEXT_PUBLIC_SITE_URL`: Canonical production URL.
   - `NEXT_PUBLIC_SUPABASE_URL`: Supabase project production URL (`https://cnsmpfjisbhczpuwrsfo.supabase.co`).
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Public anon key.
   - `SUPABASE_SERVICE_ROLE_KEY`: Server-only secret key (never exposed to client).
3. **500-Student Real Data Onboarding Sequence:**
   - Admin logs into `/portal/admin/classes` to ensure all classes (`Nursery 1` through `SSS 3`) are created for active session `2026/2027`.
   - Admin navigates to `/portal/admin/students` -> "Bulk CSV Import".
   - Upload CSV formatted with columns `Full Name,Class Name,Enrollment Year`.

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
- **2026-10-05:** Completed **Phase 1 — Database Foundation**. Implemented 6 enums, 15 tables with RLS active immediately upon creation, 2 triggers, and 4 helper functions across 4 logical migration files (`001_create_enums_and_core_tables.sql`, `002_create_classes_students_admissions.sql`, `003_create_subjects_and_assignments.sql`, `004_create_enrollments_scores_attendance.sql`). Generated TypeScript definitions in `src/lib/supabase/database.types.ts`. All 11 automated test suites passing.
- **2026-10-06:** Completed **Phase 2 — Auth & Portal Shell**. Migration `005_auth_profiles_provisioning.sql`. Zod schemas in `src/lib/auth/schema.ts`, Server Actions in `src/lib/auth/actions.ts`, session helpers in `src/lib/auth/session.ts`, middleware session refresh, portal shell layout, dashboard pages, and responsive navigation. 10/10 automated tests passing.
- **2026-10-06:** Completed **Phase 3 — Admin Core Workflows**. Migration `006_academic_sessions_and_terms.sql`. Academic Session & Term manager (`SessionManager`), subject catalog CRUD & section offering toggles (`SubjectCatalogManager`), class management (`ClassManager`), staff provisioning & dual assignments (`TeacherManager`), student onboarding with individual entry and bulk CSV import (`StudentOnboardingManager`). 22/22 automated tests passing.
- **2026-10-08:** Completed **Phase 4 — Teacher Workflows**. Migration `007_teacher_workflows.sql`. Form Master daily attendance register (`AttendanceManager`), subject enrollment grid (`EnrollmentGridManager`), term remarks manager (`RemarksManager`), Subject Teacher scoresheet with CA1/CA2/Exam entry (`ScoreSheetManager`), RPCs `submit_subject_scores` and `reopen_subject_assignment`, section head review screen (`RemarksReviewManager`). 47/47 automated tests passing.
- **2026-10-08:** Completed **Phase 5 — Report Card Generation & Publishing**. Migration `008_report_cards_and_publishing.sql`. Calculation engine (`src/lib/reports/engine.ts`) with Nigerian standard grading, dynamic obtainable marks, percentage-based ranking, and authentic Arabic-Indic numerals (`U+0660`–`U+0669`). High-fidelity printable report cards (`ReportCardSheet`) matching physical sheets with center watermark crest at 6% opacity and 10-column mirrored bilingual score table. Publishing management card (`TermPublishingCard`), batch printable route (`/portal/admin/reports/[classId]/print`), individual printable route (`/portal/admin/reports/[classId]/student/[studentId]/print`). 84/84 automated tests passing. Production build verified across 19 routes.
- **2026-10-08:** Completed **Phase 6 — Public Marketing Website**. Full public marketing website (Homepage, About, Programs, Admissions, Status Checker, News & Events with ISR, Contact). Unauthenticated admissions application workflow generating atomic sequential reference numbers (`APP/<year>/<0001-9999>`). Print voucher modal and real-time status tracker. Full Schema.org JSON-LD structured data (`School`, `EducationalOrganization`, `FAQPage`, `BreadcrumbList`, `NewsArticle`). Verified geodata (Plus Code `65M8+2R Kwamba`, NIPOST `NI 23 A31 CC`, Postal code `910101`). Migration `009_create_applications_and_posts.sql`. Dynamic `sitemap.ts` and `robots.ts`. 22 automated tests passing (106 total). Zero TS errors, zero lint warnings/errors, production build verified.
- **2026-10-08:** Identified that current report card and admission voucher printing both rely on browser `window.print()`, which causes the browser to inject its own headers/footers (date, URL, page number) around the document — confirmed via a real printed voucher showing the dev `localhost:3000` URL. Decided to defer the real fix (server-side PDF generation via headless rendering, download-based delivery, no email) to Phase 7, built once as a shared utility reused by both report cards and admission vouchers, given the school's stated priority on document presentation quality.
- **2026-10-09:** Drafted the Privacy Policy (NDPA 2023-compliant, covers admissions PII, children's data, EU hosting disclosure) — published at `/privacy-policy`, linked from footer and the Admissions form. Switched Parent Portal auth to **email magic link/OTP as an interim method**, deferring phone+OTP + SMS provider cost until budget allows — `profiles.phone` still collected but not used for login yet; no schema or RLS impact when phone auth is reintroduced later.
- **2026-10-09:** Completed **Phase 7 — Parent Portal & Document Generation Engine**. Migration `010_parent_portal.sql` (`parent_students`, `converted_student_id` foreign key, storage buckets `report-cards` and `admission-vouchers`, granular parent RLS policies). Applicant→parent conversion workflow (`convertApplicationToStudent`) with atomic admission numbers (`ALM/<YYYY>/<0001-9999>`), parent account provisioning, and sibling parent reuse. Dedicated Parent login (`/login/parent`) with strict rejection of unregistered emails. Parent portal UI (`/portal/parent` roster, `/portal/parent/[studentId]` detailed record view with ungated attendance and published-only scores/remarks). Headless Chrome PDF generation engine (`src/lib/pdf/render.ts`, `templates.ts`, `storage.ts`) and download routes (`/api/pdf/report-card/[studentId]/[termId]`, `/api/pdf/admission-voucher/[applicationId]`) with Supabase storage caching and auto-invalidation on republish. 16 new automated test cases passing (122 total across all test suites). Zero TypeScript errors, zero lint warnings/errors, production build verified.
- **2026-10-12:** Completed **Phase 8 — Production Hardening & Launch Readiness**. Configured HTTP security headers in `next.config.ts` (`HSTS`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: origin-when-cross-origin`, `Permissions-Policy`, disabled `poweredByHeader`). Implemented high-performance batch student onboarding via `bulk_enroll_students` RPC in `011_production_hardening_and_batch_onboarding.sql` with chunked actions in `bulkEnrollStudentsAction` supporting 500+ student onboarding without serverless timeout. Added production query performance indexes (`idx_students_class_id`, `idx_students_enrollment_year`, `idx_parent_students_*`, `idx_attendance_*`, `idx_subject_scores_*`, `idx_enrollments_*`). Verified cross-role RLS isolation matrix. Phase 8 automated test suite added (`scripts/test-phase8.ts`). 22 new automated tests passing (144 total across all 7 test suites). Zero TypeScript errors, zero lint warnings/errors, production build verified.
- **2026-10-12:** **Portal Routing, Auth Hardening & Administrator Provisioning Polish:**
  - **Standalone Initial Setup Route (`/initial-setup`):** Replaced public login setup indicators with a standalone unlinked route at `/initial-setup`, known exclusively to the operator. Guarded by `is_initial_setup_required()`; if any administrator exists in the database, automatically redirects to `/login`. Keeps the standard `/login` page 100% clean and dedicated to regular staff and parent authentication with zero setup footnotes.
  - **Immediate Setup Confirmation & Safe Tab Closure UX:** Updated `initialAdminSetupAction` and `LoginForm` to detect when Supabase Cloud enforces email confirmation (`data.session === null`), stopping submission spinners immediately and presenting an explicit "Administrator Account Provisioned!" confirmation card with instructions to verify email and guidance that the browser tab can safely be closed or switched to login once verified.
  - **In-Portal Subsequent Administrator Provisioning:** Upgraded the staff management module (`/portal/admin/teachers`, `teacherProvisionSchema`, `TeacherManager`, `provisionTeacherAction`) to support provisioning both Teachers (`role='teacher'`) and Administrators (`role='admin'`). Administrators can be assigned custom Job Titles (*Vice Principal*, *Examination Officer*, *Co-Director*, *School Secretary*) and Section Scopes (*School-Wide*, *Primary*, *Secondary*). Uses Supabase Admin API with `email_confirm: true` ensuring existing Director sessions are never disrupted. Staff roster tab displays both teachers and administrators with distinct badges, titles, and scopes.
  - **Public Marketing Navbar Alignment for Parents:** Switched the top-right CTA on public marketing pages and mobile drawer from generic `Portal Login` to `Parent Portal` (`/login/parent` with `HeartHandshake` icon), aligning with the primary audience of the public website. Added explicit note that parent portal access is provisioned exclusively via the applicant $\rightarrow$ parent conversion flow upon admission approval. Staff access remains available at `/login` and via the marketing footer.
  - **Stale Session Cookie Auto-Purge:** Enhanced session refresh middleware (`src/lib/supabase/middleware.ts`) to intercept `refresh_token_not_found` (400) errors and immediately purge dead `sb-` auth cookies via HTTP response headers, preventing repetitive terminal warnings after database wipes or deleted accounts.
  - **Full Data Wipe Tooling (`scripts/wipe-data.ts`):** Implemented clean automated reset script performing FK-safe row deletion across all 18 tables, complete deletion of all users in `auth.users`, and clearing all stored files in `report-cards` and `admission-vouchers` storage buckets, with comprehensive 0-row audit reporting.
- **2026-10-20:** **Institutional Details, Nomenclature & Academic Structure Alignment:**
  - **NBAIS Addition:** Added NBAIS (National Board for Arabic and Islamic Studies) alongside WAEC and NECO across secondary academic streams, science laboratories, curriculum summaries, and marketing highlights.
  - **Class Tiers Realignment (Removal of Creche & Primary 6):** Confirmed the school operates strictly Nursery 1 to 3, Primary 1 to 5, JSS 1 to 3, and SSS 1 to 3. Removed Creche and Primary 6 across admission options (`GRADE_OPTIONS`), public marketing sections, and SEO structured data.
  - **Terminology Shift (Campus $\rightarrow$ School):** Replaced "Campus" terminology with "School" across public navigation, contact pages, geodata cards, admission checklists, and PDF vouchers (e.g. *School Location & Contact*, *School Administration*, *School Address*, *Visiting Our School*, *School Screening Checklist*).
  - **Commute Clarification (No Bus Service):** Updated transit and geodata information across public pages to explicitly state that official school bus transit services are not available yet, advising parents to arrange private or community commute.
- **2026-11-04:** **Vercel Continuous Deployment Preparation, Auth Callback Architecture & Paging:**
  - **Client & Server Magic-Link / OTP Callback Architecture:**
    - Added dedicated `/auth/callback` client route (`src/app/auth/callback/page.tsx`) to process Supabase magic-link redirects containing session hashes/fragments directly in the browser and forward authenticated parents smoothly to `/portal/parent`.
    - Added `/api/auth/callback` server route (`src/app/api/auth/callback/route.ts`) exchanging PKCE code parameters for server-side sessions with role-aware redirection (`/portal/admin`, `/portal/teacher`, `/portal/parent`).
    - Added root-level callback intercept in middleware (`src/lib/supabase/middleware.ts`) redirecting `/?code=...` landing URLs to `/api/auth/callback` preserving parameters.
    - Updated `sendParentOtpAction` to specify `emailRedirectTo: ${siteUrl}/auth/callback?next=/portal/parent`, with automatic origin detection across `NEXT_PUBLIC_SITE_URL`, `VERCEL_URL`, and local fallback.
  - **Scale-Safe User Resolution Paging (`findAuthUserByEmail`):**
    - Upgraded `sendParentOtpAction` and `convertApplicationToStudent` to paginate through Supabase Admin API `listUsers` with `perPage: 1000` rather than inspecting only the initial 50-user page. Prevents false "account not found" rejections or duplicate parent creation when parent counts grow.
  - **Vercel Ship Readiness & Test Resiliency:**
    - Verified Next.js 16 App Router build with Turbopack, all 38 static/dynamic routes, zero TypeScript errors (`tsc --noEmit`), and zero ESLint errors/warnings (`npm run lint`).
    - Enhanced `scripts/test-phase6.ts` to automatically upsert seed news posts if missing, ensuring continuous integration test suite resilience.
    - Updated environment variable specifications and comprehensive `README.md` for team onboarding and Vercel hosting.




