import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ApplicationsManager, type ApplicationItem, type ClassOption } from "@/components/admin/applications-manager";
import { ClipboardList } from "lucide-react";

export const metadata: Metadata = {
  title: "Online Applications & Intake | Admin Portal",
  description: "Manage incoming online admission applications, voucher downloads, and parent portal student conversion.",
};

export default async function AdminApplicationsPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();

  // Fetch all applications
  const { data: appsData } = await supabase
    .from("applications")
    .select(`
      id,
      reference_number,
      student_full_name,
      date_of_birth,
      gender,
      applying_for_section,
      applying_for_grade,
      parent_full_name,
      parent_phone,
      parent_email,
      residential_address,
      previous_school,
      status,
      converted_student_id,
      created_at,
      students:converted_student_id (
        admission_number,
        full_name
      )
    `)
    .order("created_at", { ascending: false });

  // Fetch active classes for conversion assignment
  const { data: classesData } = await supabase
    .from("classes")
    .select(`
      id,
      name,
      academic_section,
      sessions (
        label
      )
    `)
    .order("name");

  // Current year
  const currentYear = new Date().getFullYear();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2 text-blue-600 dark:text-sky-400 font-bold text-xs uppercase tracking-wider mb-1">
            <ClipboardList className="h-4 w-4" />
            <span>Admissions Intake</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-foreground">
            Online Applications & Enrolment
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Review applicant submissions, download official voucher PDFs, and enrol accepted candidates into classes with instant parent portal accounts.
          </p>
        </div>
      </div>

      <ApplicationsManager
        initialApplications={(appsData ?? []) as unknown as ApplicationItem[]}
        classes={(classesData ?? []) as unknown as ClassOption[]}
        currentYear={currentYear}
      />
    </div>
  );
}
