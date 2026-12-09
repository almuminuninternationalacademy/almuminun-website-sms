const PRODUCTION_SUPABASE_PROJECT_REF = "cnsmpfjisbhczpuwrsfo";

/**
 * Hard student deletion (`deleteStudentAction` and its UI Delete buttons) is a
 * dev/staging-only escape hatch. It is OFF by default and ALWAYS forced OFF
 * when connected to the production Supabase project, even if the env var is set.
 */
export function isDevStudentDeleteEnabled(): boolean {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (supabaseUrl.toLowerCase().includes(PRODUCTION_SUPABASE_PROJECT_REF)) {
    return false;
  }
  return process.env.ENABLE_DEV_STUDENT_DELETE === "true";
}
