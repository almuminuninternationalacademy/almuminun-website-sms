/**
 * Syncs verified LEARNERS GENERAL LIST (`comprehensive_learners_list_updated.csv`)
 * into `public.students` (name + Migration 030 profile fields) and optionally
 * bulk-provisions parent accounts grouped by phone number (1 slip per parent).
 *
 * SAFETY:
 *   - Default mode is `--dry-run` (STRICTLY READ-ONLY SELECTs).
 *   - Writing requires BOTH `--commit` AND `--i-have-owner-approval`.
 *   - NEVER deletes any record.
 *   - NEVER modifies `admission_number`.
 *   - NEVER resets passwords of existing parent accounts.
 *
 * Usage:
 *   npx tsx scripts/sync-learners-list.ts
 *   npx tsx scripts/sync-learners-list.ts --commit --i-have-owner-approval
 */
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { normalizeNigerianPhone } from "../src/lib/auth/phone";
import { generateTemporaryPassword } from "../src/lib/auth/password";
import {
  PLACEHOLDER_EMAIL_DOMAIN,
  normalizeRelationship,
} from "../src/lib/parents/schema";
import {
  generateBatchParentSlipsA5Html,
  type BatchParentSlipA5Item,
} from "../src/lib/pdf/templates";
import { renderHtmlToPdf } from "../src/lib/pdf/render";

const args = new Set(process.argv.slice(2));
const IS_COMMIT = args.has("--commit") && args.has("--i-have-owner-approval");

const CSV_PATH = path.join(process.cwd(), "comprehensive_learners_list_updated.csv");
const ENV_PATH = path.join(process.cwd(), ".env.local");

function loadEnv(): Record<string, string> {
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error(".env.local not found");
  }
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
  }
  return out;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function parseCsv(content: string): Array<Record<string, string>> {
  const clean = content.replace(/^\uFEFF/, "");
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (cells[i] ?? "").trim();
    });
    return row;
  });
}

function toTitleCase(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/(^|[\s\-./'])([a-z])/g, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

function parseDobToIso(raw: string): { iso: string | null; warning?: string } {
  const s = raw.trim();
  if (!s) return { iso: null };
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return { iso: null, warning: `Unparseable DOB "${s}"` };
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { iso: null, warning: `Invalid DOB "${s}"` };
  }
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  // Sanity check: student should not be born in 2026 (common typo for 2016/2014)
  if (year >= 2025) {
    return { iso: null, warning: `Suspicious DOB year "${s}" — left blank for manual check` };
  }
  return { iso };
}

function normalizeGender(raw: string): "male" | "female" | null {
  const s = raw.trim().toLowerCase();
  if (s === "male") return "male";
  if (s === "female") return "female";
  return null;
}

function normalizeProgram(raw: string): "boarding" | "day" | null {
  const s = raw.trim().toLowerCase();
  if (s === "boarding" || s === "borading" || s === "boardind") return "boarding";
  if (s === "day") return "day";
  return null;
}

function csvCell(v: string): string {
  if (/[",\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

async function main() {
  const env = loadEnv();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const sb = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const rows = parseCsv(fs.readFileSync(CSV_PATH, "utf8"));
  console.log(`Loaded ${rows.length} rows from ${path.basename(CSV_PATH)}`);
  console.log(`Mode: ${IS_COMMIT ? "COMMIT (LIVE WRITE)" : "DRY-RUN (READ-ONLY)"}`);

  // Check whether Migration 030 columns exist
  const colCheck = await sb
    .from("students")
    .select("id, date_of_birth, gender, program, address, guardian_phone, legacy_admission_number")
    .limit(1);
  const hasMigration030 = !colCheck.error;
  console.log(`Migration 030 columns present: ${hasMigration030 ? "YES" : "NO (apply 030_student_profile_fields.sql first!)"}`);

  const [studentsRes, profilesRes, linksRes] = await Promise.all([
    sb.from("students").select("id, admission_number, full_name, status, classes(name)"),
    sb.from("profiles").select("id, full_name, role, phone"),
    sb.from("parent_students").select("student_id, parent_id"),
  ]);

  if (studentsRes.error) throw studentsRes.error;
  if (profilesRes.error) throw profilesRes.error;
  if (linksRes.error) throw linksRes.error;

  const studentByAdm = new Map<
    string,
    { id: string; admissionNumber: string; fullName: string; status: string; className: string }
  >();
  for (const s of studentsRes.data ?? []) {
    const cls = Array.isArray(s.classes) ? s.classes[0] : s.classes;
    studentByAdm.set(s.admission_number.toUpperCase(), {
      id: s.id,
      admissionNumber: s.admission_number,
      fullName: s.full_name,
      status: s.status ?? "active",
      className: cls?.name ?? "Unassigned",
    });
  }

  const profileByPhone = new Map<string, { id: string; full_name: string; role: string }>();
  for (const p of profilesRes.data ?? []) {
    if (p.phone) {
      const norm = normalizeNigerianPhone(p.phone);
      if (norm) profileByPhone.set(norm, p);
    }
  }

  const existingLinks = new Set(
    (linksRes.data ?? []).map((l) => `${l.parent_id}::${l.student_id}`)
  );
  const linkedStudentIds = new Set((linksRes.data ?? []).map((l) => l.student_id));

  interface StudentUpdatePlan {
    sn: string;
    studentId: string;
    admissionNumber: string;
    oldName: string;
    newName: string;
    className: string;
    dob: string | null;
    gender: "male" | "female" | null;
    program: "boarding" | "day" | null;
    guardianPhone: string | null;
    address: string | null;
    legacyAdmNo: string | null;
  }

  const updates: StudentUpdatePlan[] = [];
  const skipped: string[] = [];
  const dobWarnings: string[] = [];
  const phoneGroups = new Map<
    string,
    Array<{ studentId: string; fullName: string; admissionNumber: string; className: string; program: string | null }>
  >();
  let noPhoneCount = 0;

  for (const row of rows) {
    const adm = (row["ADM NO"] ?? "").trim().toUpperCase();
    const sn = row["SN"] ?? "";
    const rawName = row["PUPILS OR STUDENTS NAME"] ?? "";
    if (!adm) {
      skipped.push(`SN ${sn}: unmatched ("${rawName}")`);
      continue;
    }
    const dbStudent = studentByAdm.get(adm);
    if (!dbStudent) {
      skipped.push(`SN ${sn}: ADM ${adm} not found in DB ("${rawName}")`);
      continue;
    }

    const newName = toTitleCase(rawName);
    const dobParsed = parseDobToIso(row["DOB"] ?? "");
    if (dobParsed.warning) {
      dobWarnings.push(`SN ${sn} (${adm} ${newName}): ${dobParsed.warning}`);
    }
    const gender = normalizeGender(row["GENDER"] ?? "");
    const program = normalizeProgram(row["PROGRAM"] ?? "");
    const rawPhone = (row["PARENTS PHONE NO"] ?? "").trim();
    const normPhone = rawPhone ? normalizeNigerianPhone(rawPhone) : null;
    const address = (row["PARENTS ADDRESS"] ?? "").trim() ? toTitleCase(row["PARENTS ADDRESS"]) : null;
    const legacyAdmNo = (row["OLD ADM NO"] ?? "").trim() || null;

    updates.push({
      sn,
      studentId: dbStudent.id,
      admissionNumber: dbStudent.admissionNumber,
      oldName: dbStudent.fullName,
      newName,
      className: dbStudent.className,
      dob: dobParsed.iso,
      gender,
      program,
      guardianPhone: normPhone ?? (rawPhone || null),
      address,
      legacyAdmNo,
    });

    if (!normPhone) {
      noPhoneCount += 1;
    } else {
      const list = phoneGroups.get(normPhone) ?? [];
      list.push({
        studentId: dbStudent.id,
        fullName: newName,
        admissionNumber: dbStudent.admissionNumber,
        className: dbStudent.className,
        program,
      });
      phoneGroups.set(normPhone, list);
    }
  }

  let newParentsToCreate = 0;
  let existingParentsToLink = 0;
  let alreadyLinkedSkipped = 0;
  let staffParentsMatched = 0;
  const nameChanges = updates.filter((u) => u.oldName !== u.newName);

  for (const [phone, children] of phoneGroups.entries()) {
    const existing = profileByPhone.get(phone);
    if (existing) {
      if (existing.role !== "parent") {
        staffParentsMatched += 1;
      }
      const needsNewLink = children.some((ch) => !existingLinks.has(`${existing.id}::${ch.studentId}`));
      if (needsNewLink) {
        existingParentsToLink += 1;
      } else {
        alreadyLinkedSkipped += 1;
      }
    } else {
      const anyUnlinked = children.some((ch) => !linkedStudentIds.has(ch.studentId));
      if (anyUnlinked) {
        newParentsToCreate += 1;
      }
    }
  }

  console.log("\n=== DRY-RUN SUMMARY ===");
  console.log(`Students matched for profile update : ${updates.length}`);
  console.log(`  - Names changing (Title Case)     : ${nameChanges.length}`);
  console.log(`Rows skipped (unmatched)            : ${skipped.length}`);
  for (const s of skipped) console.log(`    ${s}`);
  console.log(`Students without valid phone        : ${noPhoneCount} (profile updated, no parent created)`);
  console.log(`Unique parent phones in list        : ${phoneGroups.size}`);
  console.log(`  - NEW parent accounts to create   : ${newParentsToCreate} (${Math.ceil(newParentsToCreate / 2)} A4 sheets = 2 A5 slips/page)`);
  console.log(`  - Existing parents to link only   : ${existingParentsToLink} (incl. ${staffParentsMatched} staff-parent accounts — passwords untouched)`);
  console.log(`  - Already fully linked            : ${alreadyLinkedSkipped}`);

  if (dobWarnings.length > 0) {
    console.log(`\nDOB warnings (${dobWarnings.length}):`);
    for (const w of dobWarnings) console.log(`  ! ${w}`);
  }

  console.log("\nSample name changes (first 15):");
  for (const u of nameChanges.slice(0, 15)) {
    console.log(`  ${u.admissionNumber} [${u.className}]: "${u.oldName}" -> "${u.newName}"`);
  }

  if (!IS_COMMIT) {
    console.log("\nDry-run complete. ZERO database writes performed.");
    console.log("To execute after owner approval and applying Migration 030:");
    console.log("  npx tsx scripts/sync-learners-list.ts --commit --i-have-owner-approval");
    return;
  }

  if (!hasMigration030) {
    throw new Error("ABORT: Migration 030 columns do not exist yet. Apply 030_student_profile_fields.sql first.");
  }

  // ---- COMMIT PHASE ----
  console.log("\nStarting approved student profile updates...");
  let studentUpdated = 0;
  for (const u of updates) {
    const { error } = await sb
      .from("students")
      .update({
        full_name: u.newName,
        date_of_birth: u.dob,
        gender: u.gender,
        program: u.program,
        guardian_phone: u.guardianPhone,
        address: u.address,
        legacy_admission_number: u.legacyAdmNo,
      })
      .eq("id", u.studentId);
    if (error) {
      console.error(`  FAILED student ${u.admissionNumber}: ${error.message}`);
    } else {
      studentUpdated += 1;
    }
  }
  console.log(`Updated ${studentUpdated}/${updates.length} student records.`);

  console.log("\nProvisioning & linking parent accounts...");
  const credentialsForSlips: BatchParentSlipA5Item[] = [];
  let linksCreated = 0;

  for (const [phone, children] of phoneGroups.entries()) {
    const existing = profileByPhone.get(phone);
    let parentId: string | null = existing?.id ?? null;
    let isNew = false;
    let tempPassword: string | null = null;
    const parentName = existing?.full_name ?? `Parent of ${children[0].fullName}`;

    if (!parentId) {
      // Only create if at least one child is not already linked
      const unlinkedChildren = children.filter((ch) => !linkedStudentIds.has(ch.studentId));
      if (unlinkedChildren.length === 0) continue;

      tempPassword = generateTemporaryPassword();
      const placeholderEmail = `${phone}@${PLACEHOLDER_EMAIL_DOMAIN}`;
      const { data: created, error: createErr } = await sb.auth.admin.createUser({
        email: placeholderEmail,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          full_name: parentName,
          phone,
          role: "parent",
        },
        app_metadata: {
          role: "parent",
          must_change_password: true,
        },
      });
      if (createErr || !created.user) {
        console.error(`  FAILED create parent ${phone}: ${createErr?.message}`);
        continue;
      }
      parentId = created.user.id;
      isNew = true;

      await sb
        .from("profiles")
        .update({
          full_name: parentName,
          phone,
          role: "parent",
          login_email_is_placeholder: true,
          must_change_password: true,
        })
        .eq("id", parentId);
    }

    for (const ch of children) {
      const linkKey = `${parentId}::${ch.studentId}`;
      if (existingLinks.has(linkKey)) continue;
      const { error: linkErr } = await sb.from("parent_students").insert({
        parent_id: parentId,
        student_id: ch.studentId,
        relationship: normalizeRelationship("guardian"),
      });
      if (!linkErr) {
        existingLinks.add(linkKey);
        linksCreated += 1;
      } else {
        console.error(`  FAILED link ${phone} -> ${ch.admissionNumber}: ${linkErr.message}`);
      }
    }

    if (isNew && tempPassword) {
      credentialsForSlips.push({
        parentName,
        phone,
        displayEmail: null,
        temporaryPassword: tempPassword,
        children: children.map((ch) => ({
          fullName: ch.fullName,
          admissionNumber: ch.admissionNumber,
          className: ch.className,
          program: ch.program,
        })),
      });
    }
  }

  console.log(`Created ${credentialsForSlips.length} new parent accounts and ${linksCreated} new links.`);

  if (credentialsForSlips.length > 0) {
    const outDir = path.join(process.cwd(), "confidential_parent_slips");
    fs.mkdirSync(outDir, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 10);

    // 1. One-time credentials CSV
    const csvLines = [
      ["Parent Name", "Login Phone", "Temporary Password", "Children", "Admission Numbers"]
        .map(csvCell)
        .join(","),
      ...credentialsForSlips.map((c) =>
        [
          c.parentName,
          c.phone,
          c.temporaryPassword,
          c.children.map((ch) => `${ch.fullName} (${ch.className})`).join("; "),
          c.children.map((ch) => ch.admissionNumber).join("; "),
        ]
          .map(csvCell)
          .join(",")
      ),
    ];
    const csvOut = path.join(outDir, `parent_credentials_${stamp}.csv`);
    fs.writeFileSync(csvOut, "\uFEFF" + csvLines.join("\r\n") + "\r\n", "utf8");

    // 2. Ready-to-print A4 (2-up A5) PDF
    const html = generateBatchParentSlipsA5Html(credentialsForSlips, {
      portalUrl: "https://al-muminun.sch.ng/login/parent",
    });
    const htmlOut = path.join(outDir, `parent_slips_A5_batch_${stamp}.html`);
    fs.writeFileSync(htmlOut, html, "utf8");

    const pdfBuffer = await renderHtmlToPdf(html, {
      format: "A4",
      margin: { top: "0mm", bottom: "0mm", left: "0mm", right: "0mm" },
    });
    const pdfOut = path.join(outDir, `parent_slips_A5_batch_${stamp}.pdf`);
    fs.writeFileSync(pdfOut, pdfBuffer);

    console.log(`\nCONFIDENTIAL OUTPUTS WRITTEN (do NOT commit to git; delete after printing):`);
    console.log(`  PDF (2 A5 slips/A4 page): ${pdfOut}`);
    console.log(`  CSV (one-time passwords): ${csvOut}`);
    console.log(`  HTML backup             : ${htmlOut}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
