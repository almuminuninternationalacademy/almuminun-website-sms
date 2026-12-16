import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_SCHOOL_IDENTITY,
  type CanonicalSchoolIdentity,
} from "./school-identity";

export { DEFAULT_SCHOOL_IDENTITY, type CanonicalSchoolIdentity };

/**
 * Server-only helper fetching the canonical school identity (Arabic + English
 * name and contacts) from `public.school_settings`, falling back cleanly to
 * DEFAULT_SCHOOL_IDENTITY if migration 025 has not yet been applied.
 */
export async function getCanonicalSchoolIdentity(): Promise<CanonicalSchoolIdentity> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("school_settings")
      .select(
        "school_name_en, school_name_ar, subtitle_en, address, phone_primary, phone_secondary, email_primary, email_secondary"
      )
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_SCHOOL_IDENTITY;
    }

    return {
      schoolNameEn: data.school_name_en || DEFAULT_SCHOOL_IDENTITY.schoolNameEn,
      schoolNameAr: data.school_name_ar || DEFAULT_SCHOOL_IDENTITY.schoolNameAr,
      subtitleEn: data.subtitle_en || DEFAULT_SCHOOL_IDENTITY.subtitleEn,
      address: data.address || DEFAULT_SCHOOL_IDENTITY.address,
      phonePrimary: data.phone_primary || DEFAULT_SCHOOL_IDENTITY.phonePrimary,
      phoneSecondary: data.phone_secondary || DEFAULT_SCHOOL_IDENTITY.phoneSecondary,
      emailPrimary: data.email_primary || DEFAULT_SCHOOL_IDENTITY.emailPrimary,
      emailSecondary: data.email_secondary || DEFAULT_SCHOOL_IDENTITY.emailSecondary,
    };
  } catch {
    return DEFAULT_SCHOOL_IDENTITY;
  }
}
