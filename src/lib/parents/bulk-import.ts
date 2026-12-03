"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth/session";
import { normalizeNigerianPhone } from "@/lib/auth/phone";
import {
  canAdminAccessAcademicSection,
  isPlaceholderParentEmail,
  normalizeRelationship,
  type ParentRelationship,
} from "./schema";
import {
  createServiceRoleClient,
  listAllAuthUsers,
  provisionParentAccount,
} from "./provision";
import type { ParsedBulkParentRow } from "./bulk-csv";

export interface BulkPreviewRowResult {
  rowNumber: number;
  parentFullName: string;
  phone: string;
  normalizedPhone: string | null;
  email: string | null;
  relationship: ParentRelationship;
  admissionNumbers: string[];
  resolvedChildren: Array<{
    studentId: string;
    fullName: string;
    admissionNumber: string;
    className: string;
  }>;
  classification: "create_new" | "link_existing" | "error";
  error?: string;
}

export interface BulkPreviewSummary {
  rows: BulkPreviewRowResult[];
  newParentsCount: number;
  existingParentsCount: number;
  totalLinksCount: number;
  skippedErrorCount: number;
}

export interface BulkCommitCredentialItem {
  parentName: string;
  phone: string;
  displayEmail: string | null;
  temporaryPassword: string;
  children: Array<{
    fullName: string;
    admissionNumber: string;
    className: string;
  }>;
}

export interface BulkCommitResult {
  success: boolean;
  error?: string;
  data?: {
    createdCount: number;
    linkedExistingCount: number;
    totalLinksCreated: number;
    skippedCount: number;
    credentials: BulkCommitCredentialItem[];
  };
}

/**
 * Classifies all parsed CSV rows against live students, profiles, auth users, and admin section scope.
 * Never mutates anything.
 */
export async function previewBulkParentImportAction(
  rows: ParsedBulkParentRow[]
): Promise<{ success: boolean; error?: string; data?: BulkPreviewSummary }> {
  const { profile: adminProfile } = await requireRole(["admin"]);
  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { success: false, error: "Server service configuration missing." };
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return { success: false, error: "No CSV rows to preview." };
  }

  // Collect all unique admission numbers to resolve in one query
  const allAdmissions = Array.from(
    new Set(rows.flatMap((r) => r.admissionNumbers.map((a) => a.toUpperCase())))
  );

  const [studentsRes, profilesRes, authListed] = await Promise.all([
    allAdmissions.length > 0
      ? adminClient
          .from("students")
          .select("id, full_name, admission_number, classes(name, academic_section)")
          .in("admission_number", allAdmissions)
      : Promise.resolve({ data: [], error: null }),
    adminClient.from("profiles").select("id, full_name, role, phone"),
    listAllAuthUsers(adminClient),
  ]);

  if (studentsRes.error) {
    return { success: false, error: `Failed to lookup students: ${studentsRes.error.message}` };
  }
  if (profilesRes.error) {
    return { success: false, error: `Failed to lookup profiles: ${profilesRes.error.message}` };
  }
  if (authListed.error) {
    return { success: false, error: `Auth lookup failed: ${authListed.error}` };
  }

  const studentByAdm = new Map<
    string,
    { id: string; fullName: string; admissionNumber: string; className: string; section: string | null }
  >();
  for (const s of studentsRes.data ?? []) {
    const cls = Array.isArray(s.classes) ? s.classes[0] : s.classes;
    studentByAdm.set(s.admission_number.toUpperCase(), {
      id: s.id,
      fullName: s.full_name,
      admissionNumber: s.admission_number,
      className: cls?.name ?? "Unassigned",
      section: cls?.academic_section ?? null,
    });
  }

  const profileById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const profileByPhone = new Map<string, { id: string; role: string; full_name: string }>();
  for (const p of profilesRes.data ?? []) {
    if (p.phone) {
      profileByPhone.set(p.phone, p);
    }
  }

  const authByEmail = new Map<string, { id: string; role: string | undefined }>();
  for (const u of authListed.users) {
    if (u.email) {
      const prof = profileById.get(u.id);
      authByEmail.set(u.email.toLowerCase(), {
        id: u.id,
        role: prof?.role ?? (u.app_metadata?.role as string | undefined),
      });
    }
  }

  // Track parents scheduled to be created earlier in the same CSV
  const seenNewPhones = new Set<string>();
  const seenNewEmails = new Set<string>();

  const previewRows: BulkPreviewRowResult[] = [];
  let newParentsCount = 0;
  let existingParentsCount = 0;
  let totalLinksCount = 0;
  let skippedErrorCount = 0;

  for (const row of rows) {
    const normalizedPhone = normalizeNigerianPhone(row.phone);
    const trimmedEmail = row.email.trim().toLowerCase();
    const hasEmail = trimmedEmail.length > 0;
    const relationship = normalizeRelationship(row.relationship);

    const pushError = (error: string) => {
      skippedErrorCount += 1;
      previewRows.push({
        rowNumber: row.rowNumber,
        parentFullName: row.parentFullName,
        phone: row.phone,
        normalizedPhone,
        email: hasEmail ? trimmedEmail : null,
        relationship,
        admissionNumbers: row.admissionNumbers,
        resolvedChildren: [],
        classification: "error",
        error,
      });
    };

    if (row.parentFullName.trim().length < 2) {
      pushError("Parent full name must be at least 2 characters.");
      continue;
    }
    if (!normalizedPhone) {
      pushError(`Invalid Nigerian phone number "${row.phone}".`);
      continue;
    }
    if (hasEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        pushError(`Invalid email address "${row.email}".`);
        continue;
      }
      if (isPlaceholderParentEmail(trimmedEmail)) {
        pushError("Reserved internal email domain cannot be used.");
        continue;
      }
    }
    if (row.admissionNumbers.length === 0) {
      pushError("At least one student admission number is required.");
      continue;
    }

    // Validate all admission numbers & section scope (row skipped if any child fails)
    const resolvedChildren: BulkPreviewRowResult["resolvedChildren"] = [];
    let studentErr: string | null = null;
    for (const adm of row.admissionNumbers) {
      const st = studentByAdm.get(adm.toUpperCase());
      if (!st) {
        studentErr = `Unknown admission number "${adm}".`;
        break;
      }
      if (!canAdminAccessAcademicSection(adminProfile.section_scope, st.section)) {
        studentErr = `Student ${st.fullName} (${st.admissionNumber}) is outside your administrative section scope.`;
        break;
      }
      resolvedChildren.push({
        studentId: st.id,
        fullName: st.fullName,
        admissionNumber: st.admissionNumber,
        className: st.className,
      });
    }
    if (studentErr) {
      pushError(studentErr);
      continue;
    }

    // Check existing profile by phone or email (parent OR staff-parent are both linkable)
    const existingByPhone = profileByPhone.get(normalizedPhone);
    if (
      existingByPhone &&
      existingByPhone.role !== "parent" &&
      existingByPhone.role !== "teacher" &&
      existingByPhone.role !== "admin"
    ) {
      pushError(`Unsupported account role (${existingByPhone.role}) for phone ${normalizedPhone}.`);
      continue;
    }
    const existingByEmail = hasEmail ? authByEmail.get(trimmedEmail) : undefined;
    if (
      existingByEmail &&
      existingByEmail.role &&
      existingByEmail.role !== "parent" &&
      existingByEmail.role !== "teacher" &&
      existingByEmail.role !== "admin"
    ) {
      pushError(`Unsupported account role (${existingByEmail.role}) for email ${trimmedEmail}.`);
      continue;
    }

    const alreadyExistsInDb = Boolean(existingByPhone || existingByEmail);
    const alreadyInBatch =
      seenNewPhones.has(normalizedPhone) || (hasEmail && seenNewEmails.has(trimmedEmail));

    if (alreadyExistsInDb || alreadyInBatch) {
      existingParentsCount += 1;
      totalLinksCount += resolvedChildren.length;
      previewRows.push({
        rowNumber: row.rowNumber,
        parentFullName: row.parentFullName,
        phone: row.phone,
        normalizedPhone,
        email: hasEmail ? trimmedEmail : null,
        relationship,
        admissionNumbers: row.admissionNumbers,
        resolvedChildren,
        classification: "link_existing",
      });
    } else {
      seenNewPhones.add(normalizedPhone);
      if (hasEmail) seenNewEmails.add(trimmedEmail);
      newParentsCount += 1;
      totalLinksCount += resolvedChildren.length;
      previewRows.push({
        rowNumber: row.rowNumber,
        parentFullName: row.parentFullName,
        phone: row.phone,
        normalizedPhone,
        email: hasEmail ? trimmedEmail : null,
        relationship,
        admissionNumbers: row.admissionNumbers,
        resolvedChildren,
        classification: "create_new",
      });
    }
  }

  return {
    success: true,
    data: {
      rows: previewRows,
      newParentsCount,
      existingParentsCount,
      totalLinksCount,
      skippedErrorCount,
    },
  };
}

/**
 * Part B (TERMINAL): Commits a chunk of parsed bulk parent rows.
 * Re-validates every row server-side, skips error rows completely, and returns one-time credentials
 * for newly created parents only.
 */
export async function commitBulkParentImportAction(
  rows: ParsedBulkParentRow[]
): Promise<BulkCommitResult> {
  const { user: callerUser } = await requireRole(["admin"]);
  const adminClient = createServiceRoleClient();
  if (!adminClient) {
    return { success: false, error: "Server service configuration missing." };
  }

  // Re-run authoritative server preview on this batch
  const preview = await previewBulkParentImportAction(rows);
  if (!preview.success || !preview.data) {
    return { success: false, error: preview.error || "Failed to validate import rows." };
  }

  const validRows = preview.data.rows.filter((r) => r.classification !== "error");
  let skippedCount = preview.data.skippedErrorCount;

  const authListed = await listAllAuthUsers(adminClient);
  if (authListed.error) {
    return { success: false, error: `Auth lookup failed: ${authListed.error}` };
  }
  const cachedAuthUsers = [...authListed.users];

  // Use caller's RLS-enforced Supabase client for parent_students upserts
  const supabase = await createClient();

  let createdCount = 0;
  let linkedExistingCount = 0;
  let totalLinksCreated = 0;
  const credentials: BulkCommitCredentialItem[] = [];

  // Process in small chunks of 10 to stay well within serverless limits
  const CHUNK_SIZE = 10;
  for (let i = 0; i < validRows.length; i += CHUNK_SIZE) {
    const chunk = validRows.slice(i, i + CHUNK_SIZE);

    for (const row of chunk) {
      const provisioned = await provisionParentAccount({
        fullName: row.parentFullName,
        phone: row.normalizedPhone ?? row.phone,
        email: row.email,
        createdBy: callerUser.id,
        cachedAuthUsers,
      });

      if (!provisioned.success || !provisioned.data) {
        skippedCount += 1;
        continue;
      }

      const parentId = provisioned.data.parentId;
      const linkPayload = row.resolvedChildren.map((child) => ({
        parent_id: parentId,
        student_id: child.studentId,
        relationship: row.relationship,
        linked_by: callerUser.id,
      }));

      let { error: linkErr } = await supabase
        .from("parent_students")
        .upsert(linkPayload, { onConflict: "parent_id,student_id" });

      if (linkErr && linkErr.message.includes("linked_by")) {
        const retry = await supabase.from("parent_students").upsert(
          row.resolvedChildren.map((child) => ({
            parent_id: parentId,
            student_id: child.studentId,
            relationship: row.relationship,
          })),
          { onConflict: "parent_id,student_id" }
        );
        linkErr = retry.error;
      }

      if (linkErr) {
        skippedCount += 1;
        continue;
      }

      totalLinksCreated += row.resolvedChildren.length;

      if (provisioned.data.isNew && provisioned.data.temporaryPassword) {
        createdCount += 1;
        credentials.push({
          parentName: row.parentFullName,
          phone: provisioned.data.normalizedPhone,
          displayEmail: provisioned.data.displayEmail,
          temporaryPassword: provisioned.data.temporaryPassword,
          children: row.resolvedChildren.map((c) => ({
            fullName: c.fullName,
            admissionNumber: c.admissionNumber,
            className: c.className,
          })),
        });
      } else {
        linkedExistingCount += 1;
      }
    }
  }

  try {
    revalidatePath("/portal/admin/parents");
    revalidatePath("/portal/admin/students");
    revalidatePath("/portal/admin/classes");
    revalidatePath("/portal/parent");
  } catch {
    // Safe outside request context
  }

  return {
    success: true,
    data: {
      createdCount,
      linkedExistingCount,
      totalLinksCreated,
      skippedCount,
      credentials,
    },
  };
}
