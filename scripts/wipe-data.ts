import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import {
  assertNotProduction,
  extractProjectRef,
} from "./lib/production-guard";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// 1. Hard unconditional block against the production Supabase project.
assertNotProduction("scripts/wipe-data.ts", supabaseUrl);

// 2. Explicit opt-in flag required even for non-production / staging projects.
if (process.env.ALLOW_DESTRUCTIVE !== "true") {
  console.error(
    "[SAFETY BLOCK] scripts/wipe-data.ts requires ALLOW_DESTRUCTIVE=true in the environment."
  );
  process.exit(1);
}

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const targetProjectRef = extractProjectRef(supabaseUrl);

async function confirmTargetProject(): Promise<void> {
  if (!process.stdin.isTTY) {
    console.error(
      "[SAFETY BLOCK] scripts/wipe-data.ts requires an interactive terminal to type the target project ref."
    );
    process.exit(1);
  }

  const rl = readline.createInterface({ input, output });
  try {
    console.log(
      `\nWARNING: This will permanently wipe ALL rows, auth users, and storage objects in non-production project '${targetProjectRef}'.`
    );
    const typed = (
      await rl.question(`Type the target project ref (${targetProjectRef}) to confirm: `)
    ).trim();

    if (typed !== targetProjectRef) {
      console.error("Confirmation mismatch. Aborting without modifying any data.");
      process.exit(1);
    }
  } finally {
    rl.close();
  }
}

async function wipeDatabase() {
  await confirmTargetProject();

  const adminClient = createClient(supabaseUrl!, serviceRoleKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("==================================================");
  console.log("       AL-MUMINUN COMPLETE DATA WIPE SCRIPT       ");
  console.log("==================================================\n");

  // Step 1: Delete table rows in FK-safe order FIRST (so FK refs to profiles don't block auth.users deletion)
  console.log("1. Deleting table rows in FK-safe order...");

  const tablesToClear = [
    { name: "subject_scores", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "class_term_remarks", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "attendance", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "student_subject_enrollments", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "teacher_subject_assignments", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "class_teachers", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "class_term_status", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "parent_students", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "applications", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "students", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "admission_counters", filterCol: "enrollment_year", filterVal: -1, op: "gt" },
    { name: "application_counters", filterCol: "application_year", filterVal: -1, op: "gt" },
    { name: "section_subjects", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "subjects", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "classes", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "terms", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "sessions", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "posts", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
    { name: "profiles", filterCol: "id", filterVal: "00000000-0000-0000-0000-000000000000" },
  ];

  for (const table of tablesToClear) {
    let query = adminClient.from(table.name).delete();
    if (table.op === "gt") {
      query = query.gt(table.filterCol, table.filterVal);
    } else {
      query = query.neq(table.filterCol, table.filterVal);
    }
    const { error } = await query;
    if (error) {
      console.error(`  ❌ Failed to clear table '${table.name}':`, error.message);
    } else {
      console.log(`  ✓ Cleared table: ${table.name}`);
    }
  }

  // Step 2: Delete all auth users after profiles & referencing rows are cleared
  console.log("\n2. Deleting all users from auth.users...");
  let deletedUsersCount = 0;
  const failedUserIds = new Set<string>();
  while (true) {
    const { data, error } = await adminClient.auth.admin.listUsers({ perPage: 100 });
    if (error) {
      console.error("Error listing auth users:", error);
      break;
    }
    const remaining = (data?.users ?? []).filter((u) => !failedUserIds.has(u.id));
    if (remaining.length === 0) {
      break;
    }
    for (const u of remaining) {
      const { error: delErr } = await adminClient.auth.admin.deleteUser(u.id);
      if (delErr) {
        console.error(`Failed to delete user ${u.id} (${u.email}):`, delErr.message);
        failedUserIds.add(u.id);
      } else {
        deletedUsersCount++;
      }
    }
  }
  console.log(`  ✓ Deleted ${deletedUsersCount} users from auth.users.`);

  // Step 3: Clear storage buckets
  console.log("\n3. Clearing Supabase Storage buckets...");
  const buckets = ["report-cards", "admission-vouchers"];

  for (const bucket of buckets) {
    async function listAllFiles(prefix = ""): Promise<string[]> {
      const { data, error } = await adminClient.storage.from(bucket).list(prefix, { limit: 1000 });
      if (error || !data) return [];
      let allPaths: string[] = [];
      for (const item of data) {
        const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
        if (item.id === null) {
          // Folder
          const nested = await listAllFiles(fullPath);
          allPaths = allPaths.concat(nested);
        } else {
          allPaths.push(fullPath);
        }
      }
      return allPaths;
    }

    const files = await listAllFiles();
    if (files.length > 0) {
      const { error: remErr } = await adminClient.storage.from(bucket).remove(files);
      if (remErr) {
        console.error(`  ❌ Error emptying bucket '${bucket}':`, remErr.message);
      } else {
        console.log(`  ✓ Removed ${files.length} files from '${bucket}'.`);
      }
    } else {
      console.log(`  ✓ Bucket '${bucket}' is already empty.`);
    }
  }

  // Step 4: Verification query
  console.log("\n4. Running complete verification audit...");

  const verifyTables = [
    "subject_scores",
    "class_term_remarks",
    "attendance",
    "student_subject_enrollments",
    "teacher_subject_assignments",
    "class_teachers",
    "class_term_status",
    "students",
    "admission_counters",
    "applications",
    "application_counters",
    "section_subjects",
    "subjects",
    "classes",
    "terms",
    "sessions",
    "posts",
    "parent_students",
    "profiles",
  ];

  const results: Record<string, number> = {};
  let allZero = true;

  for (const tbl of verifyTables) {
    const { count, error } = await adminClient.from(tbl).select("*", { count: "exact", head: true });
    if (error) {
      console.error(`  ❌ Error querying count for '${tbl}':`, error.message);
      allZero = false;
    } else {
      results[tbl] = count ?? 0;
      if ((count ?? 0) !== 0) {
        allZero = false;
      }
    }
  }

  // Verify auth.users
  const { data: authData, error: authErr } = await adminClient.auth.admin.listUsers();
  const authCount = authData?.users?.length ?? 0;
  if (authErr) {
    console.error("  ❌ Error listing auth users:", authErr.message);
    allZero = false;
  } else if (authCount !== 0) {
    allZero = false;
  }

  // Verify storage
  const storageCounts: Record<string, number> = {};
  for (const bucket of buckets) {
    const { data: bucketFiles } = await adminClient.storage.from(bucket).list("", { limit: 100 });
    storageCounts[bucket] = bucketFiles?.length ?? 0;
    if ((bucketFiles?.length ?? 0) !== 0) {
      allZero = false;
    }
  }

  console.log("\n==================================================");
  console.log("           FINAL VERIFICATION RESULTS            ");
  console.log("==================================================");
  for (const [tbl, count] of Object.entries(results)) {
    console.log(`  Table [${tbl}]: ${count} rows`);
  }
  console.log(`  auth.users: ${authCount} users`);
  for (const [b, c] of Object.entries(storageCounts)) {
    console.log(`  Storage Bucket [${b}]: ${c} files`);
  }
  console.log("==================================================");

  if (allZero) {
    console.log("\n✅ ALL TABLES, AUTH USERS, AND STORAGE BUCKETS ARE CONFIRMED AT 0 ROWS / 0 FILES.");
  } else {
    console.error("\n❌ WARNING: Some tables or storage buckets still contain items!");
    process.exit(1);
  }
}

wipeDatabase().catch((err) => {
  console.error("Fatal error during data wipe:", err);
  process.exit(1);
});
