import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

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

interface TeacherData {
  fullName: string;
  email: string;
}

const teachers: TeacherData[] = [
  { fullName: "Amina Muhammed", email: "aminamuhammed687@gmail.com" },
  { fullName: "Aisha Adamu", email: "aishadaleto@gmail.com" },
  { fullName: "Islamiyat M. Abdulazeez", email: "islamiyatabz667@gmail.com" },
  { fullName: "Fatima Usman", email: "fu7718493@gmail.com" },
  { fullName: "Gbadamosi Fatimat O.", email: "olayemifatmat746@gmail.com" },
  { fullName: "Abdulwahab Zainab", email: "zainabolajiwola33@gmail.com" },
  { fullName: "Saliu Abdulwasiu Adetesa", email: "abdulwasiungakim@gmail.com" },
  { fullName: "Mulkat Abdul-Ganiyu", email: "abdulwaswell4@gmail.com" },
  { fullName: "Abdul-Malik Saliu", email: "abdulmaticsaliu28@gmail.com" },
  { fullName: "Abdulmalik Abdulwahid", email: "fundeowolabi00@gmail.com" },
  { fullName: "Jummai Saidu Zubairu", email: "jummaingae95@gmail.com" },
  { fullName: "Fatima Muhammad Ibrahim", email: "muhammadfati972@gmail.com" },
  { fullName: "Nafiu Muhu", email: "nafiumuhu2018@gmail.com" },
  { fullName: "Abdullahi Harun", email: "abdulmisaw1024@gmail.com" },
];

async function enrollTeachers() {
  console.log("==================================================");
  console.log("       AL-MUMINUN TEACHER ENROLLMENT SCRIPT       ");
  console.log("==================================================\n");

  console.log(`Total teachers to enroll: ${teachers.length}\n`);

  const results: Array<{
    name: string;
    email: string;
    password: string;
    userId?: string;
    status: "CREATED" | "EXISTS_UPDATED" | "ERROR";
    error?: string;
  }> = [];

  for (const t of teachers) {
    const localPart = t.email.split("@")[0];
    const password = `${localPart}@`;

    try {
      // 1. Create auth user
      const { data: userData, error: createError } = await adminClient.auth.admin.createUser({
        email: t.email,
        password: password,
        email_confirm: true,
        user_metadata: {
          full_name: t.fullName,
          role: "teacher",
          job_title: "Subject Teacher",
          section_scope: null,
          phone: null,
        },
      });

      if (createError) {
        // If user already exists, update password and metadata
        if (createError.message.toLowerCase().includes("already registered") || createError.message.toLowerCase().includes("already exists")) {
          // Find the existing user
          const { data: listData } = await adminClient.auth.admin.listUsers();
          const existingUser = listData?.users?.find(
            (u) => u.email?.toLowerCase() === t.email.toLowerCase()
          );

          if (existingUser) {
            await adminClient.auth.admin.updateUserById(existingUser.id, {
              password: password,
              user_metadata: {
                full_name: t.fullName,
                role: "teacher",
                job_title: "Subject Teacher",
              },
              app_metadata: {
                role: "teacher",
              },
            });

            // Ensure profile has role='teacher'
            await adminClient
              .from("profiles")
              .update({
                full_name: t.fullName,
                role: "teacher",
                job_title: "Subject Teacher",
              })
              .eq("id", existingUser.id);

            results.push({
              name: t.fullName,
              email: t.email,
              password: password,
              userId: existingUser.id,
              status: "EXISTS_UPDATED",
            });
            console.log(`  ✓ Updated existing user: ${t.fullName} (${t.email})`);
            continue;
          }
        }

        results.push({
          name: t.fullName,
          email: t.email,
          password: password,
          status: "ERROR",
          error: createError.message,
        });
        console.error(`  ❌ Failed to create ${t.fullName} (${t.email}): ${createError.message}`);
        continue;
      }

      const user = userData.user;
      if (user) {
        // Ensure profile has role = 'teacher' (in case handle_new_user defaulted to admin when v_admin_count was 0)
        await adminClient
          .from("profiles")
          .update({
            full_name: t.fullName,
            role: "teacher",
            job_title: "Subject Teacher",
            section_scope: null,
          })
          .eq("id", user.id);

        // Also ensure app_metadata.role = 'teacher'
        await adminClient.auth.admin.updateUserById(user.id, {
          app_metadata: { role: "teacher" },
        });

        results.push({
          name: t.fullName,
          email: t.email,
          password: password,
          userId: user.id,
          status: "CREATED",
        });
        console.log(`  ✓ Created teacher: ${t.fullName} (${t.email}) -> Password: ${password}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({
        name: t.fullName,
        email: t.email,
        password: password,
        status: "ERROR",
        error: msg,
      });
      console.error(`  ❌ Exception for ${t.fullName} (${t.email}): ${msg}`);
    }
  }

  console.log("\n==================================================");
  console.log("                 SUMMARY REPORT                   ");
  console.log("==================================================");
  const successCount = results.filter((r) => r.status === "CREATED" || r.status === "EXISTS_UPDATED").length;
  console.log(`Successfully Enrolled / Updated: ${successCount} / ${teachers.length}`);
  if (successCount < teachers.length) {
    console.log(`Failed: ${teachers.length - successCount}`);
  }
  console.log("==================================================\n");
}

enrollTeachers().catch((err) => {
  console.error("Fatal error during enrollment:", err);
  process.exit(1);
});

