export const PRODUCTION_SUPABASE_PROJECT_REF = "cnsmpfjisbhczpuwrsfo";

export function extractProjectRef(supabaseUrl: string): string {
  try {
    const host = new URL(supabaseUrl).hostname;
    const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : host;
  } catch {
    return supabaseUrl;
  }
}

export function isProductionSupabaseUrl(supabaseUrl?: string | null): boolean {
  if (!supabaseUrl) return false;
  return supabaseUrl.toLowerCase().includes(PRODUCTION_SUPABASE_PROJECT_REF);
}

/**
 * Hard production safety guard for destructive tooling and write-test suites.
 * Unconditionally aborts if the target Supabase URL points to the production
 * project (`cnsmpfjisbhczpuwrsfo`), regardless of any environment flags.
 */
export function assertNotProduction(
  scriptName: string,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL
): void {
  if (!supabaseUrl) {
    console.error(
      `[SAFETY BLOCK] ${scriptName}: NEXT_PUBLIC_SUPABASE_URL is not set. Refusing to run.`
    );
    process.exit(1);
  }

  if (isProductionSupabaseUrl(supabaseUrl)) {
    console.error(
      [
        "",
        "======================================================================",
        `[PRODUCTION DATA PROTECTION BLOCK] Refusing to run ${scriptName}`,
        "======================================================================",
        `Target Supabase project (${PRODUCTION_SUPABASE_PROJECT_REF}) is PRODUCTION.`,
        "Destructive scripts and write-test suites are permanently blocked",
        "against production regardless of any flags or environment variables.",
        "",
        "Point .env.local at a separate STAGING Supabase project to run this.",
        "======================================================================",
        "",
      ].join("\n")
    );
    process.exit(1);
  }
}
