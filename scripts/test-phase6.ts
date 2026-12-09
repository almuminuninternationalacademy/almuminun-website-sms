import {
  applicationSchema,
  statusLookupSchema,
  contactInquirySchema,
} from "../src/lib/marketing/schema";
import {
  getSchoolJsonLd,
  getAdmissionsFaqJsonLd,
  getBreadcrumbJsonLd,
  SCHOOL_SEO_DATA,
} from "../src/lib/marketing/seo";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";
import * as dotenv from "dotenv";
import { assertNotProduction } from "./lib/production-guard";

dotenv.config({ path: ".env.local" });
assertNotProduction("scripts/test-phase6.ts");

async function runPhase6Tests() {
  console.log("==================================================");
  console.log("       AL-MUMINUN PHASE 6 AUTOMATED TEST SUITE    ");
  console.log("   (Marketing, Public Admissions, SEO, ISR Posts) ");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}${detail ? ` -> ${detail}` : ""}`);
      failed++;
    }
  }

  // ----------------------------------------------------
  // TEST GROUP 1: Zod Schemas Validation
  // ----------------------------------------------------
  console.log("\n[Group 1] Public Marketing Zod Schemas Validation:");

  // 1.1 Valid Application
  const validApp = applicationSchema.safeParse({
    studentFullName: "Fatima Muhammad Bello",
    dateOfBirth: "2018-05-12",
    gender: "female",
    applyingForSection: "primary",
    applyingForGrade: "Primary 2",
    parentFullName: "Alhaji Muhammad Bello",
    parentPhone: "08035553148",
    parentEmail: "bello.m@example.com",
    residentialAddress: "Angwan Gwari New Site, Kwamba, Suleja",
    previousSchool: "Al-Huda Nursery School",
  });
  assert(validApp.success, "applicationSchema accepts complete valid application input");

  // 1.2 Invalid Date of Birth Format
  const invalidDob = applicationSchema.safeParse({
    studentFullName: "Fatima Muhammad Bello",
    dateOfBirth: "12/05/2018",
    gender: "female",
    applyingForSection: "primary",
    applyingForGrade: "Primary 2",
    parentFullName: "Alhaji Muhammad Bello",
    parentPhone: "08035553148",
    residentialAddress: "Kwamba, Suleja",
  });
  assert(!invalidDob.success, "applicationSchema rejects non-ISO date of birth");

  // 1.3 Invalid Section Selection
  const invalidSection = applicationSchema.safeParse({
    studentFullName: "Umar Faruq",
    dateOfBirth: "2015-02-10",
    gender: "male",
    applyingForSection: "tertiary", // invalid
    applyingForGrade: "Year 1",
    parentFullName: "Faruq Abdullahi",
    parentPhone: "08162235304",
    residentialAddress: "Suleja Town Center",
  });
  assert(!invalidSection.success, "applicationSchema rejects invalid academic section");

  // 1.4 Short Phone Number
  const shortPhone = applicationSchema.safeParse({
    studentFullName: "Umar Faruq",
    dateOfBirth: "2015-02-10",
    gender: "male",
    applyingForSection: "jss",
    applyingForGrade: "JSS 1",
    parentFullName: "Faruq Abdullahi",
    parentPhone: "0803",
    residentialAddress: "Kwamba, Suleja",
  });
  assert(!shortPhone.success, "applicationSchema rejects phone number shorter than 10 digits");

  // 1.5 Valid Status Lookup
  const validLookup = statusLookupSchema.safeParse({
    referenceNumber: "APP/2026/0001",
    parentPhone: "08035553148",
  });
  assert(validLookup.success, "statusLookupSchema accepts valid reference and phone number");

  // 1.6 Invalid Status Lookup (Missing ref)
  const invalidLookup = statusLookupSchema.safeParse({
    referenceNumber: "   ",
    parentPhone: "08035553148",
  });
  assert(!invalidLookup.success, "statusLookupSchema rejects empty reference number");

  // 1.7 Contact Inquiry Validation
  const validInquiry = contactInquirySchema.safeParse({
    fullName: "Amina Yusuf",
    phone: "07066650238",
    email: "amina@example.com",
    subject: "Tuition Fees Inquiry",
    message: "Kindly share the current fee schedule for SSS 1 Science.",
  });
  assert(validInquiry.success, "contactInquirySchema accepts valid inquiry payload");

  // ----------------------------------------------------
  // TEST GROUP 2: SEO & Schema.org Structured Data
  // ----------------------------------------------------
  console.log("\n[Group 2] SEO Metadata & Structured Data Generators:");

  const schoolJson = getSchoolJsonLd("https://almuminun.sch.ng");
  assert(
    Array.isArray(schoolJson["@type"]) &&
      schoolJson["@type"].includes("School") &&
      schoolJson["@type"].includes("EducationalOrganization"),
    "School JSON-LD includes School & EducationalOrganization schema types"
  );
  assert(
    schoolJson.address.postalCode === "910101" &&
      schoolJson.address.addressLocality === "Suleja",
    "School JSON-LD specifies verified postal code 910101 and Suleja locality"
  );
  assert(
    SCHOOL_SEO_DATA.nipostCode === "NI 23 A31 CC",
    "Verified NIPOST dispatch code NI 23 A31 CC registered in SEO foundation"
  );
  assert(
    SCHOOL_SEO_DATA.plusCode === "65M8+2R Kwamba",
    "Verified Google Plus Code 65M8+2R Kwamba registered in SEO foundation"
  );

  const faqJson = getAdmissionsFaqJsonLd();
  assert(
    faqJson["@type"] === "FAQPage" && faqJson.mainEntity.length >= 4,
    `Admissions FAQPage structured data provides ${faqJson.mainEntity.length} comprehensive Q&As`
  );

  const breadcrumbs = getBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "Admissions", url: "/admissions" },
  ]);
  assert(
    breadcrumbs["@type"] === "BreadcrumbList" && breadcrumbs.itemListElement.length === 2,
    "BreadcrumbList generator produces standard Schema.org navigation items"
  );

  // ----------------------------------------------------
  // TEST GROUP 3: Database RPCs & Public Admissions Flow
  // ----------------------------------------------------
  console.log("\n[Group 3] Database RPC Functions & Public Application Integration:");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && serviceKey && anonKey) {
    const adminClient = createClient<Database>(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const publicClient = createClient<Database>(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let testRefNumber: string | null = null;

    try {
      // 3.1 Test atomic reference number generation via RPC
      const testYear = 2026;
      const { data: ref1, error: refError1 } = await adminClient.rpc(
        "generate_application_reference",
        { p_year: testYear }
      );
      assert(!refError1, `generate_application_reference RPC executed: ${refError1?.message || "OK"}`);
      assert(
        typeof ref1 === "string" && /^APP\/2026\/\d{4}$/.test(ref1),
        `Generated reference follows format APP/2026/XXXX (got '${ref1}')`
      );
      testRefNumber = ref1;

      // 3.2 Test sequential atomic increment
      const { data: ref2 } = await adminClient.rpc("generate_application_reference", {
        p_year: testYear,
      });
      const seq1 = parseInt(ref1!.split("/")[2], 10);
      const seq2 = parseInt(ref2!.split("/")[2], 10);
      assert(seq2 === seq1 + 1, `Atomic sequence incremented monotonically (${seq1} -> ${seq2})`);

      // 3.3 Test public unauthenticated insert into applications
      const testPhone = "08035553148";
      const { error: insertError } = await publicClient.from("applications").insert({
        reference_number: testRefNumber!,
        student_full_name: "Test Applicant Fatima",
        date_of_birth: "2018-05-12",
        gender: "female",
        applying_for_section: "primary",
        applying_for_grade: "Primary 2",
        parent_full_name: "Test Parent Bello",
        parent_phone: testPhone,
        residential_address: "Angwan Gwari, Kwamba",
        status: "pending",
      });
      assert(!insertError, `Public unauthenticated user successfully inserted application: ${insertError?.message || "OK"}`);

      // 3.4 Verify status lookup RPC with correct credentials
      const { data: statusData, error: statusError } = await publicClient.rpc(
        "get_application_status",
        {
          p_reference_number: testRefNumber!,
          p_parent_phone: testPhone,
        }
      );
      assert(!statusError, `get_application_status RPC executed: ${statusError?.message || "OK"}`);
      const statusRecord = statusData as { student_full_name: string; status: string } | null;
      assert(
        statusRecord !== null &&
          statusRecord.student_full_name === "Test Applicant Fatima" &&
          statusRecord.status === "pending",
        `get_application_status returned correct record: status is 'pending'`
      );

      // 3.5 Verify privacy protection: status lookup with wrong phone returns null
      const { data: wrongPhoneData } = await publicClient.rpc("get_application_status", {
        p_reference_number: testRefNumber!,
        p_parent_phone: "08000000000",
      });
      assert(
        wrongPhoneData === null,
        "get_application_status returns null when parent phone does not match (data privacy preserved)"
      );

      // 3.6 Verify published posts table readability
      // Ensure seed posts exist (e.g. if database was wiped with wipe-data.ts)
      const { data: existingPosts } = await adminClient
        .from("posts")
        .select("id")
        .limit(3);

      if (!existingPosts || existingPosts.length < 3) {
        await adminClient.from("posts").upsert(
          [
            {
              title: "Al-Mu’minun Celebrates the Graduation of 9 Qur’an Memorizers (Huffaz)",
              slug: "graduation-of-9-quran-memorizers",
              summary: "In a historic milestone for Islamic education in Suleja, Al-Mu’minun International Academy honored nine outstanding students who successfully completed full memorization of the Holy Qur’an.",
              content: "Praise be to Allah, the Lord of all creation. Al-Mu’minun International Academy proudly hosted its grand Tahfeez graduation ceremony celebrating the milestone achievement of nine young scholars who memorized the complete Qur’an (30 Ajza’).",
              category: "achievement",
              is_published: true,
            },
            {
              title: "Admissions Now Open for the 2026/2027 Academic Session",
              slug: "admissions-open-2026-2027",
              summary: "Enrollment is now officially open for Nursery, Primary, Junior Secondary (JSS), and Senior Secondary (SSS) classes. Explore our dual-curriculum advantage.",
              content: "Al-Mu’minun International Academy announces the commencement of admission intake for the 2026/2027 academic session.",
              category: "announcement",
              is_published: true,
            },
            {
              title: "JET and Press Club Launch Annual Science & Creative Exhibition",
              slug: "jet-press-club-annual-exhibition",
              summary: "Students across JSS and Primary sections demonstrated innovative working models in renewable energy, robotics, and bilingual journalism.",
              content: "The Junior Engineers, Technicians, and Scientists (JET) Club alongside the Press Club held their annual creative exhibition this week.",
              category: "event",
              is_published: true,
            },
          ],
          { onConflict: "slug" }
        );
      }

      const { data: publicPosts, error: postsError } = await publicClient
        .from("posts")
        .select("id, title, slug, is_published")
        .eq("is_published", true);
      assert(!postsError, `Public user can query published posts: ${postsError?.message || "OK"}`);
      assert(
        Array.isArray(publicPosts) && publicPosts.length >= 3,
        `Retrieved ${publicPosts?.length} published posts (seeded Tahfeez graduation, admissions open, exhibition)`
      );
    } catch (err: unknown) {
      console.error("  ❌ Database test execution failed:", err);
      failed++;
    } finally {
      // Clean up test application record
      if (testRefNumber) {
        await adminClient.from("applications").delete().eq("reference_number", testRefNumber);
      }
    }
  } else {
    console.log("  ⚠️  Skipping DB RPC integration (missing credentials)");
  }

  // ----------------------------------------------------
  // SUMMARY
  // ----------------------------------------------------
  console.log("\n==================================================");
  console.log(`TEST SUMMARY: ${passed} passed, ${failed} failed`);
  console.log("==================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase6Tests().catch((err) => {
  console.error("Unexpected error in Phase 6 test suite:", err);
  process.exit(1);
});
