"use server";

import { createClient } from "@/lib/supabase/server";
import {
  applicationSchema,
  statusLookupSchema,
  contactInquirySchema,
  type ApplicationInput,
  type StatusLookupInput,
  type ContactInquiryInput,
} from "./schema";

export interface ApplicationSubmitResult {
  success: boolean;
  referenceNumber?: string;
  error?: string;
}

export interface StatusLookupResult {
  success: boolean;
  data?: {
    reference_number: string;
    student_full_name: string;
    applying_for_grade: string;
    applying_for_section: string;
    status: "pending" | "under_review" | "admitted" | "rejected";
    admin_notes: string | null;
    created_at: string;
  } | null;
  error?: string;
}

export interface GenericActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Server Action: Submit public admission application
 * Generates an atomic reference number APP/<YYYY>/<XXXX> and records application.
 */
export async function submitApplicationAction(
  input: ApplicationInput
): Promise<ApplicationSubmitResult> {
  const parsed = applicationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid application data provided",
    };
  }

  const data = parsed.data;
  const currentYear = new Date().getFullYear();
  const supabase = await createClient();

  // 1. Generate atomic reference number
  const { data: refNumber, error: refError } = await supabase.rpc(
    "generate_application_reference",
    { p_year: currentYear }
  );

  if (refError || !refNumber) {
    return {
      success: false,
      error: refError?.message || "Failed to generate application reference number",
    };
  }

  // 2. Insert into applications table
  const { error: insertError } = await supabase.from("applications").insert({
    reference_number: refNumber,
    student_full_name: data.studentFullName.trim(),
    date_of_birth: data.dateOfBirth,
    gender: data.gender,
    applying_for_section: data.applyingForSection,
    applying_for_grade: data.applyingForGrade.trim(),
    parent_full_name: data.parentFullName.trim(),
    parent_phone: data.parentPhone.trim(),
    parent_email: data.parentEmail?.trim() || null,
    residential_address: data.residentialAddress.trim(),
    previous_school: data.previousSchool?.trim() || null,
    status: "pending",
  });

  if (insertError) {
    return {
      success: false,
      error: insertError.message || "Failed to save application record",
    };
  }

  return {
    success: true,
    referenceNumber: refNumber,
  };
}

/**
 * Server Action: Check application status via reference number and phone number
 */
export async function checkApplicationStatusAction(
  input: StatusLookupInput
): Promise<StatusLookupResult> {
  const parsed = statusLookupSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Please provide valid reference and phone numbers",
    };
  }

  const { referenceNumber, parentPhone } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("get_application_status", {
    p_reference_number: referenceNumber,
    p_parent_phone: parentPhone,
  });

  if (error) {
    return {
      success: false,
      error: error.message || "Failed to check application status",
    };
  }

  if (!data) {
    return {
      success: false,
      error: "No application found matching that reference number and phone number. Please verify your details.",
    };
  }

  return {
    success: true,
    data: data as StatusLookupResult["data"],
  };
}

/**
 * Server Action: Submit contact inquiry
 */
export async function submitContactInquiryAction(
  input: ContactInquiryInput
): Promise<GenericActionResult> {
  const parsed = contactInquirySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid inquiry input",
    };
  }

  // Contact form submission acknowledged
  return {
    success: true,
    message: "Thank you for reaching out to Al-Mu’minun International Academy. Our admissions office will contact you shortly.",
  };
}

import { createStaticClient } from "@/lib/supabase/static";

/**
 * Query published posts for news & events (ISR & build-time safe)
 */
export async function getPublishedPosts() {
  const supabase = createStaticClient();
  const { data, error } = await supabase
    .from("posts")
    .select("id, title, slug, summary, category, cover_image, published_at")
    .eq("is_published", true)
    .order("published_at", { ascending: false });

  if (error) {
    console.error("Error fetching published posts:", error);
    return [];
  }
  return data ?? [];
}

/**
 * Query single post by slug (ISR safe)
 */
export async function getPostBySlug(slug: string) {
  const supabase = createStaticClient();
  const { data, error } = await supabase
    .from("posts")
    .select("id, title, slug, summary, content, category, cover_image, published_at")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return data;
}
