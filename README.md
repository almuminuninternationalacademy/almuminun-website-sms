# Al-Mu’minun International Academy — School Management System & Portal

An enterprise-grade, high-performance School Management System (SMS) and bilingual public marketing website designed and engineered for **Al-Mu’minun International Academy**, Suleja, Niger State, Nigeria.

The platform provides a dual-curriculum academic system combining the Nigerian National Curriculum (BECE, WAEC, NECO) with Islamic & Arabic Studies (Tahfeez al-Qur'an, NBAIS).

---

## 🏗 Architecture & Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router only, Turbopack)
- **Frontend:** [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/) (Strict Mode)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/) with custom bilingual RTL/LTR typography tokens
- **Component Library:** [shadcn/ui](https://ui.shadcn.com/) (Base UI, Nova preset) + [Lucide Icons](https://lucide.dev/)
- **Forms & Validation:** [React Hook Form](https://react-hook-form.com/) + [Zod](https://zod.dev/)
- **Backend & Database:** [Supabase](https://supabase.com/) (PostgreSQL 15+, Supabase Auth, Storage, Edge Functions, Row-Level Security)
- **Client/Server Supabase:** `@supabase/ssr` with cookie-backed session handling and token auto-refresh
- **Document Generation:** Headless Chrome PDF generation via `puppeteer-core` and `@sparticuz/chromium` with Supabase Storage caching and automatic invalidation

---

## 🌟 Key Platform Modules

### 1. Public Marketing Website (`(marketing)` route group)
- **Homepage (`/`):** High-impact bilingual hero, academic pillars, Tahfeez milestones, verified geodata card.
- **About Us (`/about`):** History, vision, founder profile, school facilities (Mosque, Tahfeez Arena, Science Labs).
- **Academic Programs (`/programs`):** Nursery (1–3), Primary (1–5), Junior Secondary (JSS 1–3), Senior Secondary (SSS 1–3).
- **Admissions (`/admissions`):** Online application intake generating atomic reference numbers (`APP/<year>/<0001-9999>`), instant vector-sharp PDF Admission Voucher download.
- **Application Status Tracker (`/admissions/status`):** Public lookup by application reference number and parent phone number.
- **News & Announcements (`/news`):** ISR-driven publishing engine with categorized updates and achievement highlights.
- **Contact & Directions (`/contact`):** Verified geodata (Google Plus Code `65M8+2R Kwamba`, NIPOST Digital Postcode `NI 23 A31 CC`, Suleja 910101).
- **Privacy Policy (`/privacy-policy`):** Full legal disclosure compliant with the Nigeria Data Protection Act (NDPA) 2023.

### 2. Administrator Workflows (`/portal/admin`)
- **Session & Term Control:** Academic year configuration (e.g. 2026/2027) with active term toggles (`first`, `second`, `third`).
- **Subject Catalog Management:** Two-layer subject architecture separating global catalog (`subjects`) from section-level offerings (`section_subjects`).
- **Class & Roster Management:** Class creation across Primary, JSS, and SSS sections.
- **Student Onboarding:** Single entry and high-throughput batch CSV import powered by atomic `bulk_enroll_students` RPC (500+ students without timeout), auto-generating immutable admission numbers (`ALM/<year>/<0001-9999>`).
- **Staff Provisioning:** Creation and management of Teachers (`role='teacher'`) and Administrators (`role='admin'`) with custom job titles and section scopes (`primary`, `secondary`, `school-wide`).
- **Application Conversion:** Single-click conversion from admitted applicant to active enrolled student, provisioning parent accounts and detecting sibling relationships automatically.
- **Report Publishing & Batch Printing:** Class-level term result publication gates, score verification, and bulk printing.

### 3. Teacher Workflows (`/portal/teacher`)
- **Dual Role System:** Separate and independent permissions for Form Masters (`class_teachers`) and Subject Teachers (`teacher_subject_assignments`).
- **Attendance Register:** Daily class-level attendance with "Mark All Present" convenience toggle.
- **Enrollment Matrix:** Per-student subject drop/enrollment management.
- **Scoresheet Entry:** Real-time CA1 (20), CA2 (20), and Exam (60) score recording with draft auto-saving, live grade computation, and completeness validation before submission.
- **Remarks & Commentary:** Form Master term remarks with quick-chip suggestions and Section Head review.

### 4. Parent Portal (`/portal/parent`)
- **Passwordless Parent Auth:** Secure OTP / Magic Link email authentication (`shouldCreateUser: false`) restricting access strictly to admitted parents.
- **Children Roster:** Multi-child switcher displaying enrollment status, class, and admission details.
- **Academic Records:** Ungated daily attendance records and published-only terminal examination results.
- **Downloadable Report Cards:** Direct download of vector-sharp, print-optimized PDF report sheets featuring authentic Arabic-Indic numerals (`٠`–`٩`), dynamic percentage ranking, and center crest watermark.

### 5. Standalone Bootstrap (`/initial-setup`)
- Unlinked, operator-only setup route guarded by `is_initial_setup_required()`. Automatically redirects to `/login` as soon as the first institutional administrator exists.

---

## 🚀 Getting Started

### Prerequisites
- **Node.js:** `v20.x` or later (LTS recommended)
- **Package Manager:** `npm` (v10+)
- **Supabase Project:** Active Supabase instance with migrations applied

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/SheriffMudasir/al-muminun-school-management-system.git
   cd al-muminun-school-management-system
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Copy `.env.local.example` to `.env.local`:
   ```bash
   cp .env.local.example .env.local
   ```
   Fill in your Supabase credentials:
   ```env
   # Public client configuration
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   NEXT_PUBLIC_SITE_URL=http://localhost:3000

   # Server-side ONLY secret key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```
   Visit [http://localhost:3000](http://localhost:3000) to view the application.

---

## 🧪 Testing & Verification

The project adheres to strict quality and verification gates. All of the following must pass before any code is merged or deployed:

```bash
# 1. TypeScript Strict Typecheck (Zero errors)
npx tsc --noEmit

# 2. ESLint (Zero errors, zero warnings)
npm run lint

# 3. Production Build Validation
npm run build

# 4. Automated Integration & RLS Test Suites (Phases 2 through 8)
npm test
```

---

## 🚢 Deploying to Vercel (Continuous Development)

The application is structured to build and deploy cleanly to [Vercel](https://vercel.com/) while development continues.

### 1. Configure the Vercel Project
1. Import the repository in the Vercel dashboard.
2. Select **Next.js** as the framework preset (Turbopack is automatically enabled).
3. Set the Root Directory to `./`.

### 2. Configure Environment Variables in Vercel
Add the following environment variables in your Vercel Project Settings (**Settings → Environment Variables**):

| Variable | Description | Target Environments |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Anon public key | Production, Preview, Development |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Service Role secret key | Production, Preview, Development |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL (e.g. `https://your-domain.vercel.app`) | Production |

*(Note: During preview deployments, `VERCEL_URL` is automatically detected by the application as a fallback).*

### 3. Supabase Auth Configuration
In your Supabase Dashboard (**Authentication → URL Configuration**):
1. Set **Site URL** to your production URL: `https://your-app.vercel.app` (or custom domain).
2. Add the following redirect URLs to **Redirect URLs**:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/api/auth/callback`
   - `https://your-app.vercel.app/auth/callback`
   - `https://your-app.vercel.app/api/auth/callback`
   - `https://*.vercel.app/auth/callback` (for Vercel preview branch builds)
   - `https://*.vercel.app/api/auth/callback`

### 4. Serverless PDF Function Execution
The headless Chrome PDF generation engine utilizes `@sparticuz/chromium`.
- On Vercel Hobby plans, the serverless function execution timeout defaults to 10 seconds.
- On Vercel Pro plans, the timeout can be configured up to 60 seconds in `vercel.json` if heavy concurrent batch PDF generation is required.

---

## 🏛 Legal & Attribution

- **Institution:** Al-Mu’minun International Academy, Kwamba, Suleja, Niger State.
- **Engineering Partner:** Engineered by **Edgetechnical Solutions Limited** (RC: 9259130, TIN: 2621961807006).
- **Compliance:** Built to comply with the Nigerian National Policy on Education and the Nigeria Data Protection Act (NDPA) 2023.
