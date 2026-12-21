import { z } from "zod";
import { getTodayNigeriaDate } from "@/lib/academic/school-days";

export const SIGNATORY_ROLE_KEYS = [
  "principal",
  "headmistress",
  "hod_quran",
  "school_stamp",
] as const;
export type SignatoryRoleKey = (typeof SIGNATORY_ROLE_KEYS)[number];

export const SIGNATURE_SLOT_ROLE_KEYS = [
  "principal",
  "headmistress",
  "hod_quran",
] as const;
export type SignatureSlotRoleKey = (typeof SIGNATURE_SLOT_ROLE_KEYS)[number];

export const SIGNATURE_SECTION_KEYS = [
  "primary_nursery",
  "secondary",
  "daarul_quran",
] as const;
export type SignatureSectionKey = (typeof SIGNATURE_SECTION_KEYS)[number];

export const REPORT_SIGNATURES_BUCKET = "report-signatures";

/**
 * Exact normalized geometry from `signature-assets/manifest.json` (version 3).
 * All fractions are relative to `stamp_school.png` (width = 1.0, height = 1.0).
 */
export const STAMP_MANIFEST = {
  aspectRatio: 1.7785,
  widthMm: 40,
  heightMm: Number((40 / 1.7785).toFixed(2)), // 22.49 mm
  principalSignaturePlacement: {
    x: 0.2847,
    y: 0.4019,
    width: 0.4146,
    height: 0.269,
  },
  signLine: {
    xStart: 0.2171,
    xEnd: 0.9199,
    y: 0.6709,
  },
  dateLine: {
    xStart: 0.2242,
    xEnd: 0.9253,
    y: 0.8829,
  },
} as const;

export interface ReportSignatoryRow {
  id: string;
  role_key: SignatoryRoleKey;
  label_en: string;
  label_ar: string;
  storage_path: string;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  uploaded_at: string;
}

export interface ReportSignatureLayoutRow {
  section_key: SignatureSectionKey;
  left_role_key: SignatureSlotRoleKey | null;
  right_role_key: SignatureSlotRoleKey;
  show_stamp: boolean;
}

export interface ReportSignatureSlot {
  roleKey: SignatureSlotRoleKey;
  labelEn: string;
  labelAr: string;
  /** Base64 PNG data URI embedded server-side; null when unpublished or asset missing. */
  imageDataUri: string | null;
}

export interface ResolvedReportSignatures {
  sectionKey: SignatureSectionKey | null;
  isPublished: boolean;
  signaturesRequirePublished: boolean;
  showImages: boolean;
  leftSlot: ReportSignatureSlot | null;
  rightSlot: ReportSignatureSlot | null;
  showStamp: boolean;
  stampDataUri: string | null;
  stampFillSignAndDate: boolean;
  principalDataUriForStamp: string | null;
  warnings: string[];
}

export const DEFAULT_SIGNATORY_LABELS: Record<
  SignatoryRoleKey,
  { labelEn: string; labelAr: string }
> = {
  principal: {
    labelEn: "PRINCIPAL'S SIGNATURE",
    labelAr: "توقيع العميد",
  },
  headmistress: {
    labelEn: "HEADMISTRESS'S SIGNATURE",
    labelAr: "توقيع المديرة",
  },
  hod_quran: {
    labelEn: "HOD DAARUL-QUR'AN SIGNATURE",
    labelAr: "توقيع رئيس قسم دار القرآن",
  },
  school_stamp: {
    labelEn: "OFFICIAL SCHOOL STAMP",
    labelAr: "الختم الرسمي للمدرسة",
  },
};

export const DEFAULT_SECTION_LAYOUTS: Record<
  SignatureSectionKey,
  ReportSignatureLayoutRow
> = {
  primary_nursery: {
    section_key: "primary_nursery",
    left_role_key: "headmistress",
    right_role_key: "principal",
    show_stamp: true,
  },
  secondary: {
    section_key: "secondary",
    left_role_key: null,
    right_role_key: "principal",
    show_stamp: true,
  },
  daarul_quran: {
    section_key: "daarul_quran",
    left_role_key: "hod_quran",
    right_role_key: "principal",
    show_stamp: true,
  },
};

/**
 * Maps `classes.academic_section` to the 3 report signature sections:
 * - Nursery + Primary (`primary`) -> `primary_nursery`
 * - JSS + SSS (`jss`, `sss`) -> `secondary`
 * - Every Daarul-Qur'an Circle (`daarul_quran`) -> `daarul_quran`
 * - Unknown / unmappable -> `null` (NEVER guess!)
 */
export function mapAcademicSectionToSignatureSection(
  academicSection: string | null | undefined
): SignatureSectionKey | null {
  if (!academicSection) return null;
  const normalized = academicSection.trim().toLowerCase();
  if (normalized === "primary") return "primary_nursery";
  if (normalized === "jss" || normalized === "sss") return "secondary";
  if (normalized === "daarul_quran") return "daarul_quran";
  return null;
}

/**
 * Resolves the YYYY-MM-DD effective reference date used to select historical
 * signatories:
 * 1. Term's publish date (in Africa/Lagos) if published
 * 2. Term's end date (`ends_on`) if not yet published
 * 3. Today (Africa/Lagos) as final fallback
 */
export function resolveSignatureReferenceDate(params: {
  publishedAt?: string | null;
  termEndsOn?: string | null;
  fallbackDate?: string;
}): string {
  if (params.publishedAt) {
    const d = new Date(params.publishedAt);
    if (!Number.isNaN(d.getTime())) {
      return getTodayNigeriaDate(d);
    }
  }
  if (params.termEndsOn && /^\d{4}-\d{2}-\d{2}$/.test(params.termEndsOn)) {
    return params.termEndsOn;
  }
  return params.fallbackDate ?? getTodayNigeriaDate();
}

/**
 * Pure effective-date selector for a signatory role.
 * Picks the active row covering `referenceDateIso` (`effective_from <= date`
 * and `effective_to IS NULL OR effective_to >= date`), preferring the latest
 * `effective_from`, then latest `uploaded_at`.
 */
export function selectEffectiveSignatory(
  rows: ReportSignatoryRow[],
  roleKey: SignatoryRoleKey,
  referenceDateIso: string
): ReportSignatoryRow | null {
  const candidates = rows.filter(
    (r) =>
      r.role_key === roleKey &&
      r.is_active &&
      r.effective_from <= referenceDateIso &&
      (r.effective_to === null || r.effective_to >= referenceDateIso)
  );
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (a.effective_from !== b.effective_from) {
      return b.effective_from.localeCompare(a.effective_from);
    }
    return b.uploaded_at.localeCompare(a.uploaded_at);
  });

  return candidates[0] ?? null;
}

/**
 * Pure assembler that builds `ResolvedReportSignatures` from layout, signatory
 * rows, and server-loaded image data URIs. Never falls back to another role's
 * signature if a required asset is missing or inactive.
 */
export function buildResolvedReportSignatures(params: {
  academicSection: string | null | undefined;
  isPublished: boolean;
  publishedAt: string | null;
  termEndsOn: string | null;
  signaturesRequirePublished: boolean;
  stampFillSignAndDate: boolean;
  layouts: ReportSignatureLayoutRow[];
  signatories: ReportSignatoryRow[];
  imageDataUriByPath: Map<string, string>;
}): ResolvedReportSignatures {
  const {
    academicSection,
    isPublished,
    publishedAt,
    termEndsOn,
    signaturesRequirePublished,
    stampFillSignAndDate,
    layouts,
    signatories,
    imageDataUriByPath,
  } = params;

  const sectionKey = mapAcademicSectionToSignatureSection(academicSection);
  const showImages = !signaturesRequirePublished || isPublished;
  const warnings: string[] = [];

  if (!sectionKey) {
    warnings.push(
      `Class section "${academicSection ?? "unknown"}" could not be mapped to a signature layout; no signatures will render.`
    );
    return {
      sectionKey: null,
      isPublished,
      signaturesRequirePublished,
      showImages: false,
      leftSlot: null,
      rightSlot: null,
      showStamp: false,
      stampDataUri: null,
      stampFillSignAndDate,
      principalDataUriForStamp: null,
      warnings,
    };
  }

  const layout =
    layouts.find((l) => l.section_key === sectionKey) ??
    DEFAULT_SECTION_LAYOUTS[sectionKey];

  const refDate = resolveSignatureReferenceDate({
    publishedAt: isPublished ? publishedAt : null,
    termEndsOn,
  });

  const resolveSlot = (
    roleKey: SignatureSlotRoleKey | null
  ): ReportSignatureSlot | null => {
    if (!roleKey) return null;
    const row = selectEffectiveSignatory(signatories, roleKey, refDate);
    if (!row) {
      const defaults = DEFAULT_SIGNATORY_LABELS[roleKey];
      warnings.push(
        `No active "${roleKey}" signature configured for effective date ${refDate}.`
      );
      return {
        roleKey,
        labelEn: defaults.labelEn,
        labelAr: defaults.labelAr,
        imageDataUri: null,
      };
    }

    const dataUri = imageDataUriByPath.get(row.storage_path) ?? null;
    if (!dataUri) {
      warnings.push(
        `Signature image file missing in private storage for "${row.label_en}" (${row.storage_path}).`
      );
    }

    return {
      roleKey,
      labelEn: row.label_en,
      labelAr: row.label_ar,
      imageDataUri: showImages ? dataUri : null,
    };
  };

  const leftSlot = resolveSlot(layout.left_role_key);
  const rightSlot = resolveSlot(layout.right_role_key);

  let stampDataUri: string | null = null;
  let principalDataUriForStamp: string | null = null;

  if (layout.show_stamp) {
    const stampRow = selectEffectiveSignatory(signatories, "school_stamp", refDate);
    if (!stampRow) {
      warnings.push(
        `No active "school_stamp" asset configured for effective date ${refDate}.`
      );
    } else {
      const loadedStamp = imageDataUriByPath.get(stampRow.storage_path) ?? null;
      if (!loadedStamp) {
        warnings.push(
          `School stamp image file missing in private storage (${stampRow.storage_path}).`
        );
      } else if (showImages) {
        stampDataUri = loadedStamp;
      }
    }

    if (stampFillSignAndDate && showImages) {
      // Stamp's internal Sign line specifically uses the Principal's effective signature
      const principalRow = selectEffectiveSignatory(signatories, "principal", refDate);
      if (principalRow) {
        principalDataUriForStamp = imageDataUriByPath.get(principalRow.storage_path) ?? null;
      }
    }
  }

  return {
    sectionKey,
    isPublished,
    signaturesRequirePublished,
    showImages,
    leftSlot,
    rightSlot,
    showStamp: layout.show_stamp,
    stampDataUri,
    stampFillSignAndDate,
    principalDataUriForStamp,
    warnings,
  };
}

/**
 * Zod schemas for Admin Report Signatures management.
 */
export const updateSignatureLayoutSchema = z.object({
  sectionKey: z.enum(SIGNATURE_SECTION_KEYS),
  leftRoleKey: z.enum(SIGNATURE_SLOT_ROLE_KEYS).nullable(),
  rightRoleKey: z.enum(SIGNATURE_SLOT_ROLE_KEYS),
  showStamp: z.boolean(),
});

export type UpdateSignatureLayoutInput = z.infer<typeof updateSignatureLayoutSchema>;

export const updateSignatureSettingsSchema = z.object({
  stampFillSignAndDate: z.boolean(),
  signaturesRequirePublished: z.boolean(),
});

export type UpdateSignatureSettingsInput = z.infer<typeof updateSignatureSettingsSchema>;

export const replaceSignatorySchema = z.object({
  roleKey: z.enum(SIGNATORY_ROLE_KEYS),
  labelEn: z.string().trim().min(2, "English label is required").max(80),
  labelAr: z.string().trim().min(2, "Arabic label is required").max(120),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Effective date must be YYYY-MM-DD"),
});

export type ReplaceSignatoryInput = z.infer<typeof replaceSignatorySchema>;
