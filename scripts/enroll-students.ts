import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as fs from "fs";
import * as path from "path";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

interface RawStudent {
  name: string;
  class_name: string;
  enrollment_year: number;
  form_master?: string;
}

async function main() {
  console.log("==================================================");
  console.log("       AL-MUMINUN STUDENT ENROLLMENT SCRIPT       ");
  console.log("==================================================\n");

  // 1. Read parsed students from JSON
  const jsonPath = path.join(__dirname, "students.json");
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`File not found: ${jsonPath}. Run scripts/parse-students.py first.`);
  }
  const rawStudents: RawStudent[] = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  console.log(`Loaded ${rawStudents.length} students from spreadsheet data.`);

  // 2. Fetch current session and classes
  const { data: session, error: sessErr } = await adminClient
    .from("sessions")
    .select("id, label")
    .eq("is_current", true)
    .single();

  if (sessErr || !session) {
    throw new Error(`Failed to get current session: ${sessErr?.message}`);
  }
  console.log(`Active session: ${session.label} (${session.id})`);

  const { data: classes, error: classErr } = await adminClient
    .from("classes")
    .select("id, name, academic_section")
    .eq("session_id", session.id);

  if (classErr || !classes) {
    throw new Error(`Failed to get classes: ${classErr?.message}`);
  }

  const classMap = new Map<string, { id: string; section: string }>();
  for (const c of classes) {
    classMap.set(c.name.trim().toLowerCase(), { id: c.id, section: c.academic_section });
  }

  console.log(`Found ${classes.length} classes in database.`);

  // Validate that all student classes exist
  for (const s of rawStudents) {
    const key = s.class_name.trim().toLowerCase();
    if (!classMap.has(key)) {
      throw new Error(`Class '${s.class_name}' for student '${s.name}' not found in database!`);
    }
  }
  console.log("All student classes successfully validated against database.\n");

  // 3. Sequential enrollment
  console.log("Enrolling students...");
  const enrolledStudents: Array<{
    id: string;
    admission_number: string;
    name: string;
    class_name: string;
    year: number;
  }> = [];

  const startTime = Date.now();
  for (let i = 0; i < rawStudents.length; i++) {
    const s = rawStudents[i];
    const classInfo = classMap.get(s.class_name.trim().toLowerCase())!;

    // Atomically generate admission number for the student's enrollment year
    const { data: admNo, error: rpcErr } = await adminClient.rpc("generate_admission_number", {
      p_year: s.enrollment_year,
    });

    if (rpcErr || !admNo) {
      throw new Error(`Failed to generate admission number for ${s.name} (${s.enrollment_year}): ${rpcErr?.message}`);
    }

    // Insert student (fires auto_enroll_student_subjects trigger)
    const { data: inserted, error: insErr } = await adminClient
      .from("students")
      .insert({
        admission_number: admNo,
        full_name: s.name.trim(),
        class_id: classInfo.id,
        enrollment_year: s.enrollment_year,
      })
      .select("id, admission_number, full_name, enrollment_year")
      .single();

    if (insErr || !inserted) {
      throw new Error(`Failed to insert student ${s.name}: ${insErr?.message}`);
    }

    enrolledStudents.push({
      id: inserted.id,
      admission_number: inserted.admission_number,
      name: inserted.full_name,
      class_name: s.class_name,
      year: inserted.enrollment_year,
    });

    if ((i + 1) % 10 === 0 || i === rawStudents.length - 1) {
      console.log(`  [${i + 1}/${rawStudents.length}] Enrolled: ${inserted.full_name} -> ${inserted.admission_number} (${s.class_name})`);
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\nSuccessfully enrolled ${enrolledStudents.length} students in ${duration}s!`);

  // 4. Verification & Auditing
  console.log("\n==================================================");
  console.log("                VERIFICATION AUDIT                ");
  console.log("==================================================");

  // Total students count in DB
  const { count: totalStudents } = await adminClient
    .from("students")
    .select("*", { count: "exact", head: true });
  console.log(`Total students in DB: ${totalStudents}`);

  // Total enrollments in DB
  const { count: totalEnrollments } = await adminClient
    .from("student_subject_enrollments")
    .select("*", { count: "exact", head: true });
  console.log(`Total student_subject_enrollments in DB: ${totalEnrollments}`);

  // Group by class in DB
  const { data: dbStudents } = await adminClient
    .from("students")
    .select("id, class_id, enrollment_year, classes(name, academic_section)");

  const classCounts: Record<string, number> = {};
  const yearCounts: Record<string, number> = {};

  for (const s of dbStudents || []) {
    const classRel = s.classes as unknown as { name: string; academic_section: string } | null;
    const cName = classRel?.name || "Unknown";
    classCounts[cName] = (classCounts[cName] || 0) + 1;
    yearCounts[s.enrollment_year] = (yearCounts[s.enrollment_year] || 0) + 1;
  }

  console.log("\nStudents by Class:");
  for (const [c, cnt] of Object.entries(classCounts).sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(`  - ${c}: ${cnt} students`);
  }

  console.log("\nStudents by Enrollment Year:");
  for (const [y, cnt] of Object.entries(yearCounts).sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(`  - Year ${y}: ${cnt} students`);
  }

  // Save detailed record of enrolled students to a JSON file for reference
  fs.writeFileSync(
    path.join(__dirname, "enrolled-students-log.json"),
    JSON.stringify(enrolledStudents, null, 2),
    "utf-8"
  );
  console.log("\nDetailed log saved to scripts/enrolled-students-log.json");
  console.log("==================================================");
}

main().catch((err) => {
  console.error("Fatal error during student enrollment:", err);
  process.exit(1);
});
