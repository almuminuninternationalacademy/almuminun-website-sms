import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

interface ClassDef {
  name: string;
  academic_section: "primary" | "jss" | "sss";
}

const allClasses: ClassDef[] = [
  { name: "Nursery 1", academic_section: "primary" },
  { name: "Nursery 2", academic_section: "primary" },
  { name: "Nursery 3", academic_section: "primary" },
  { name: "Primary 1", academic_section: "primary" },
  { name: "Primary 2", academic_section: "primary" },
  { name: "Primary 3", academic_section: "primary" },
  { name: "Primary 4", academic_section: "primary" },
  { name: "Primary 5", academic_section: "primary" },
  { name: "JSS 1", academic_section: "jss" },
  { name: "JSS 2", academic_section: "jss" },
  { name: "JSS 3", academic_section: "jss" },
  { name: "SSS 1", academic_section: "sss" },
  { name: "SSS 2", academic_section: "sss" },
  { name: "SSS 3", academic_section: "sss" },
];

async function main() {
  const { data: session, error: sessErr } = await adminClient
    .from("sessions")
    .select("id, label")
    .eq("is_current", true)
    .single();

  if (sessErr || !session) {
    throw new Error(`Failed to find current session: ${sessErr?.message}`);
  }
  console.log(`Current session: ${session.label} (${session.id})`);

  const { data: existing, error: existErr } = await adminClient
    .from("classes")
    .select("id, name, academic_section")
    .eq("session_id", session.id);

  if (existErr) {
    throw new Error(`Failed to fetch classes: ${existErr.message}`);
  }

  const existingNames = new Set((existing || []).map((c) => c.name));
  console.log(`Existing classes in session:`, Array.from(existingNames));

  const toInsert = allClasses.filter((c) => !existingNames.has(c.name));
  if (toInsert.length > 0) {
    console.log(`Inserting ${toInsert.length} missing classes...`);
    const { data: inserted, error: insErr } = await adminClient
      .from("classes")
      .insert(
        toInsert.map((c) => ({
          name: c.name,
          academic_section: c.academic_section,
          session_id: session.id,
        }))
      )
      .select();

    if (insErr) {
      throw new Error(`Failed to insert classes: ${insErr.message}`);
    }
    console.log(`Successfully inserted ${inserted?.length} classes.`);
  } else {
    console.log("All classes already exist.");
  }

  const { data: allClassesInDb } = await adminClient
    .from("classes")
    .select("id, name, academic_section")
    .eq("session_id", session.id)
    .order("name");

  console.log("\nAll classes in database now:");
  for (const c of allClassesInDb || []) {
    console.log(`  - ${c.name} [${c.academic_section}]: ${c.id}`);
  }
}

main().catch(console.error);

