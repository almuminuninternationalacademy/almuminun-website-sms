import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Shield, Lock, FileText, Mail, Phone, MapPin, ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy | Al-Mu’minun International Academy",
  description:
    "Official Privacy Policy of Al-Mu’minun International Academy, Suleja. Compliant with the Nigeria Data Protection Act, 2023 (NDPA).",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="py-12 sm:py-16 px-4 sm:px-6 max-w-4xl mx-auto space-y-12">
      {/* Breadcrumb / Back button */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-sky-400 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>
      </div>

      {/* Header Banner */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-8 space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-sky-300 text-xs font-bold">
          <Shield className="h-3.5 w-3.5" />
          <span>Nigeria Data Protection Act, 2023 (NDPA) Compliant</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-950 dark:text-white tracking-tight">
          Privacy Policy
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          <strong>Al-Mu’minun International Academy</strong> • Angwan Gwari New Site, Kwamba, Suleja, Niger State, Nigeria
        </p>
        <p className="text-xs text-slate-500">
          Last updated: 8 October 2026
        </p>
      </div>

      {/* Main Content Articles */}
      <div className="space-y-10 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>1. Introduction</span>
          </h2>
          <p>
            Al-Mu’minun International Academy (&quot;the School,&quot; &quot;we,&quot; &quot;us,&quot; &quot;our&quot;) respects your privacy and is committed to protecting the personal information of our students, parents/guardians, staff, and website visitors. This Privacy Policy explains what information we collect, why we collect it, how we use and protect it, and the rights you have over it.
          </p>
          <p>
            This Policy is written to comply with the <strong>Nigeria Data Protection Act, 2023 (NDPA)</strong> and applies to our website (including the Admissions application), our School Management Portal, and any related educational services.
          </p>
        </section>

        {/* Section 2 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            2. Who We Are (Data Controller)
          </h2>
          <p>
            Al-Mu’minun International Academy is the data controller responsible for your personal information.
          </p>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-sky-600 shrink-0" />
              <span><strong>Address:</strong> Angwan Gwari New Site, Kwamba, Suleja, Niger State (Postal Code 910101)</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-emerald-600 shrink-0" />
              <span><strong>Phone:</strong> 07066650238, 08102301860</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-blue-600 shrink-0" />
              <span><strong>Email:</strong> almuminuninternational@gmail.com</span>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            3. Information We Collect
          </h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">a) Prospective Students (Admissions Applicants)</h3>
              <p className="mt-1">When a parent or guardian submits an admission application, we collect:</p>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                <li>Candidate&apos;s full name, date of birth, gender, and class/grade applied for</li>
                <li>Parent/guardian&apos;s full name, phone number, email address, and residential address</li>
                <li>Previous school records (where provided)</li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">b) Enrolled Students</h3>
              <p className="mt-1">Once admitted and enrolled, we additionally hold:</p>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                <li>Permanent admission number and class/section roster assignments</li>
                <li>Academic records: continuous assessments (CA1, CA2), examination scores, subject grades, remarks, and terminal report cards</li>
                <li>Daily class attendance records</li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">c) Parents/Guardians (Portal Users)</h3>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                <li>Email address and phone number (used to authenticate via verification codes/magic links and receive school notices)</li>
                <li>Relationship to the student(s) linked to your account</li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">d) Staff (Teachers and Administrators)</h3>
              <ul className="list-disc pl-5 mt-1 space-y-1">
                <li>Full name, institutional email address, job title, and assigned academic section</li>
                <li>Audit logs of administrative actions (e.g. scores submitted, attendance registers marked) for transparency and accountability</li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">e) Website Visitors Generally</h3>
              <p className="mt-1">
                Basic technical information automatically collected by our hosting infrastructure (e.g. browser type, pages visited) strictly for operational security and performance monitoring. We do not use this telemetry to personally identify casual visitors.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            4. Why We Collect This Information (Purpose & Legal Basis)
          </h2>
          <p>We process personal data under lawful bases established by the Nigeria Data Protection Act (NDPA):</p>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-100 dark:bg-slate-900 font-bold text-slate-900 dark:text-white">
                <tr>
                  <th className="p-3">Processing Purpose</th>
                  <th className="p-3">Lawful Basis under NDPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="p-3 font-medium">Processing admission applications</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">Consent (given by parent/guardian)</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium">Enrolling and managing students</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">Performance of a contract (school enrollment)</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium">Recording attendance and academic scores</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">Legitimate interest (core educational administration)</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium">Generating and sharing terminal report cards</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">Performance of a contract</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium">Parent Portal sign-in & verification</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">Consent</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium">Communicating with parents about their child</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">Legitimate interest / Consent</td>
                </tr>
                <tr>
                  <td className="p-3 font-medium">Fulfilling regulatory or legal compliance</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">Legal obligation</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-amber-700 dark:text-amber-400 font-semibold pt-1">
            We do not sell or rent personal information to anyone, for any purpose.
          </p>
        </section>

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            5. Children&apos;s Information
          </h2>
          <p>
            Much of the information we collect relates to children under 18 years of age. We only collect a child&apos;s information with the express consent of their parent or legal guardian, provided at the point of application or enrollment.
          </p>
          <p>
            Parents and guardians retain the right to review, correct, or request deletion of their child&apos;s information as described in Section 8 below, except where retention is required by Nigerian educational law or regulatory record-keeping standards.
          </p>
        </section>

        {/* Section 6 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock className="h-5 w-5 text-blue-600" />
            <span>6. How We Store and Protect Your Information</span>
          </h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Role-Level Security (RLS):</strong> Your data is secured in PostgreSQL with strict Row-Level Security policies. A subject teacher can only see scores for students in their assigned offerings, Form Masters only manage their assigned class, and a parent can only see their own linked children.
            </li>
            <li>
              <strong>Encryption in Transit:</strong> All data transmissions are encrypted using Transport Layer Security (HTTPS/TLS) between your device and our servers.
            </li>
            <li>
              <strong>International Storage Notice:</strong> Our managed database infrastructure is hosted on servers located in the European Union (Ireland), chosen for the fastest high-availability connection to Nigeria. Data is safeguarded under strict technical standards and contractual data protection clauses consistent with NDPA cross-border requirements.
            </li>
            <li>
              <strong>Access Governance:</strong> Administrative and staff access is governed by individual credentials; account sharing is strictly prohibited.
            </li>
          </ul>
        </section>

        {/* Section 7 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            7. Who We Share Information With
          </h2>
          <p>We share limited information only with:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Infrastructure Service Providers:</strong> Trusted cloud and hosting providers (Supabase, Vercel) strictly to operate the School Management System, bound by confidentiality and security agreements.
            </li>
            <li>
              <strong>Government or Regulatory Bodies:</strong> Where required by Nigerian law or Ministry of Education statutory directives.
            </li>
          </ul>
          <p>
            We do <strong>not</strong> share student academic results, personal contact numbers, or home addresses with any third-party advertisers or commercial entities.
          </p>
        </section>

        {/* Section 8 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-600" />
            <span>8. Your Rights Under NDPA 2023</span>
          </h2>
          <p>Under the Nigeria Data Protection Act, you possess the right to:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Access:</strong> Request confirmation and copies of personal data held about you or your child.</li>
            <li><strong>Rectification:</strong> Request correction of inaccurate, incomplete, or out-of-date records.</li>
            <li><strong>Erasure:</strong> Request deletion of data, subject to educational and statutory retention requirements.</li>
            <li><strong>Restriction / Objection:</strong> Object to or restrict specific processing operations.</li>
            <li><strong>Withdraw Consent:</strong> Withdraw consent at any time without affecting prior lawful processing.</li>
          </ul>
          <p className="text-xs text-slate-500">
            To exercise any of these rights, contact our Data Administration Office using the details in Section 2.
          </p>
        </section>

        {/* Section 9 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            9. How Long We Keep Information
          </h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              <strong>Application Records:</strong> Data for applicants who do not enroll is retained for an administrative period and then securely purged.
            </li>
            <li>
              <strong>Enrolled Academic Records:</strong> Preserved for the duration of enrollment and an archival period thereafter to support alumni transcripts, verification requests, and educational compliance.
            </li>
          </ul>
        </section>

        {/* Section 10 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            10. Cookies
          </h2>
          <p>
            Our website uses strictly essential session cookies required for authentication and security (e.g. keeping teachers or parents securely signed in). We do not deploy third-party advertising or cross-site tracking cookies.
          </p>
        </section>

        {/* Section 11 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            11. Changes to This Policy
          </h2>
          <p>
            We may update this Privacy Policy from time to time as new portal capabilities (such as the Parent Portal) are released. The &quot;Last updated&quot; date at the top of this document will always reflect the current revision.
          </p>
        </section>

        {/* Section 12 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            12. Contact Us
          </h2>
          <p>
            For questions, inquiries, or data subject requests regarding this policy, please reach out directly:
          </p>
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-1 text-xs">
            <p className="font-bold text-slate-900 dark:text-white">Al-Mu’minun International Academy</p>
            <p>Angwan Gwari New Site, Kwamba, Suleja, Niger State</p>
            <p>Phone: 07066650238, 08102301860</p>
            <p>Email: almuminuninternational@gmail.com</p>
          </div>
        </section>
      </div>
    </div>
  );
}
