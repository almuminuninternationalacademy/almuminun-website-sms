import { z } from "zod";

export const HIFZ_PROGRESS_UNITS = ["hizb", "surah"] as const;
export type HifzProgressUnit = (typeof HIFZ_PROGRESS_UNITS)[number];

export const HIFZ_RATINGS = ["EXCELLENT", "V.GOOD", "GOOD", "FAIR", "POOR"] as const;
export type HifzRating = (typeof HIFZ_RATINGS)[number];

export const QUARTERS_PER_HIZB = 4;
export const QUARTERS_PER_JUZ = 8;
export const MAX_HIZB = 60;
export const MAX_RUB = 240; // 60 Hizb = 30 Juz = 240 quarters (rub')
export const MAX_SURAH = 114;

/**
 * Converts Hizb (0..60) + Quarter (0..3) into total quarters (rub': 0..240).
 */
export function hizbQuartersToRub(hizb: number, quarters: number): number {
  const safeHizb = Math.max(0, Math.min(MAX_HIZB, Math.trunc(hizb)));
  const safeQ = Math.max(0, Math.min(QUARTERS_PER_HIZB - 1, Math.trunc(quarters)));
  return Math.min(MAX_RUB, safeHizb * QUARTERS_PER_HIZB + safeQ);
}

/**
 * Converts total quarters (rub': 0..240) into { hizb, quarters }.
 */
export function rubToHizbQuarters(rub: number): { hizb: number; quarters: number } {
  const clamped = Math.max(0, Math.min(MAX_RUB, Math.trunc(rub)));
  return {
    hizb: Math.floor(clamped / QUARTERS_PER_HIZB),
    quarters: clamped % QUARTERS_PER_HIZB,
  };
}

/**
 * Formats rub' (quarters) as "X Hizb Y Quarters" (with optional Juz equivalent).
 */
export function formatRubAsHizbQuarters(
  rub: number | null | undefined,
  includeJuz = false
): string {
  if (rub === null || rub === undefined || Number.isNaN(rub)) return "";
  const { hizb, quarters } = rubToHizbQuarters(rub);
  const base = `${hizb} Hizb ${quarters} ${quarters === 1 ? "Quarter" : "Quarters"}`;
  if (!includeJuz) return base;
  const juz = Math.round((rub / QUARTERS_PER_JUZ) * 100) / 100;
  return `${base} (${juz} Juz)`;
}

/**
 * Formats rub' (quarters) as whole Hizb only (NO Quarters), e.g. "10 Hizb".
 */
export function formatRubAsWholeHizb(rub: number | null | undefined): string {
  if (rub === null || rub === undefined || Number.isNaN(rub)) return "";
  const { hizb } = rubToHizbQuarters(rub);
  return `${hizb} Hizb`;
}

/**
 * Formats Surah count (0..114) as "N Surahs".
 */
export function formatSurahCount(count: number | null | undefined): string {
  if (count === null || count === undefined || Number.isNaN(count)) return "";
  const clamped = Math.max(0, Math.min(MAX_SURAH, Math.trunc(count)));
  return `${clamped} ${clamped === 1 ? "Surah" : "Surahs"}`;
}

export interface HifzTermRecordView {
  progressUnit: HifzProgressUnit;
  hifzStartRub: number | null;
  hifzEndRub: number | null;
  termTargetRub: number | null;
  nextTermTargetRub: number | null;
  surahStartCount: number | null;
  surahEndCount: number | null;
  termTargetSurah: number | null;
  nextTermTargetSurah: number | null;
  portionFrom: string | null;
  portionTo: string | null;
  revisionFrom: string | null;
  revisionTo: string | null;
  retention: HifzRating | null;
  murojaConsistency: HifzRating | null;
  fluency: HifzRating | null;
  adab: HifzRating | null;
  hifzRemark: string | null;
  resumptionTestResult: string | null;
  resumptionTestRating: HifzRating | null;
  submittedAt: string | null;
}

export interface FormattedHifzDisplay {
  progressUnit: HifzProgressUnit;
  startLabel: string;
  endLabel: string;
  thisTermLabel: string;
  targetLabel: string;
  nextTermTargetLabel: string;
  achievedDelta: number | null;
  targetValue: number | null;
}

/**
 * Computes unit-aware display strings for a student's Hifz record (never mixes
 * or auto-converts between Hizb and Surah units).
 */
export function formatHifzRecordDisplay(
  rec: Pick<
    HifzTermRecordView,
    | "progressUnit"
    | "hifzStartRub"
    | "hifzEndRub"
    | "termTargetRub"
    | "nextTermTargetRub"
    | "surahStartCount"
    | "surahEndCount"
    | "termTargetSurah"
    | "nextTermTargetSurah"
  > | null | undefined
): FormattedHifzDisplay {
  if (!rec) {
    return {
      progressUnit: "hizb",
      startLabel: "",
      endLabel: "",
      thisTermLabel: "",
      targetLabel: "",
      nextTermTargetLabel: "",
      achievedDelta: null,
      targetValue: null,
    };
  }

  if (rec.progressUnit === "surah") {
    const start = rec.surahStartCount;
    const end = rec.surahEndCount;
    const delta =
      start !== null && end !== null && end >= start ? end - start : null;
    return {
      progressUnit: "surah",
      startLabel: formatSurahCount(start),
      endLabel: formatSurahCount(end),
      thisTermLabel: formatSurahCount(delta),
      targetLabel: formatSurahCount(rec.termTargetSurah),
      nextTermTargetLabel: formatSurahCount(rec.nextTermTargetSurah),
      achievedDelta: delta,
      targetValue: rec.termTargetSurah,
    };
  }

  const start = rec.hifzStartRub;
  const end = rec.hifzEndRub;
  const delta = start !== null && end !== null && end >= start ? end - start : null;
  return {
    progressUnit: "hizb",
    startLabel: formatRubAsHizbQuarters(start, false),
    endLabel: formatRubAsHizbQuarters(end, true),
    thisTermLabel: formatRubAsHizbQuarters(delta, false),
    targetLabel: formatRubAsHizbQuarters(rec.termTargetRub, false),
    nextTermTargetLabel: formatRubAsHizbQuarters(rec.nextTermTargetRub, false),
    achievedDelta: delta,
    targetValue: rec.termTargetRub,
  };
}

/**
 * Resolves the default opening unit and opening balance for a student in a new
 * term from their previous term's Hifz record. Never auto-converts between units.
 */
export function resolveHifzOpeningDefaults(
  previousRecord:
    | Pick<
        HifzTermRecordView,
        | "progressUnit"
        | "hifzEndRub"
        | "surahEndCount"
        | "nextTermTargetRub"
        | "nextTermTargetSurah"
      >
    | null
    | undefined
): {
  progressUnit: HifzProgressUnit;
  hifzStartRub: number | null;
  surahStartCount: number | null;
  termTargetRub: number | null;
  termTargetSurah: number | null;
} {
  if (!previousRecord) {
    return {
      progressUnit: "hizb",
      hifzStartRub: 0,
      surahStartCount: null,
      termTargetRub: null,
      termTargetSurah: null,
    };
  }

  if (previousRecord.progressUnit === "surah") {
    return {
      progressUnit: "surah",
      hifzStartRub: null,
      surahStartCount: previousRecord.surahEndCount ?? 0,
      termTargetRub: null,
      termTargetSurah: previousRecord.nextTermTargetSurah ?? null,
    };
  }

  return {
    progressUnit: "hizb",
    hifzStartRub: previousRecord.hifzEndRub ?? 0,
    surahStartCount: null,
    termTargetRub: previousRecord.nextTermTargetRub ?? null,
    termTargetSurah: null,
  };
}

const optionalRatingSchema = z.enum(HIFZ_RATINGS).nullable().optional();

export const hifzRecordUpsertSchema = z
  .object({
    studentId: z.string().uuid("Invalid student ID"),
    progressUnit: z.enum(HIFZ_PROGRESS_UNITS),
    hifzStartRub: z.number().int().min(0).max(MAX_RUB).nullable().optional(),
    hifzEndRub: z.number().int().min(0).max(MAX_RUB).nullable().optional(),
    termTargetRub: z.number().int().min(0).max(MAX_RUB).nullable().optional(),
    nextTermTargetRub: z.number().int().min(0).max(MAX_RUB).nullable().optional(),
    surahStartCount: z.number().int().min(0).max(MAX_SURAH).nullable().optional(),
    surahEndCount: z.number().int().min(0).max(MAX_SURAH).nullable().optional(),
    termTargetSurah: z.number().int().min(0).max(MAX_SURAH).nullable().optional(),
    nextTermTargetSurah: z.number().int().min(0).max(MAX_SURAH).nullable().optional(),
    portionFrom: z.string().trim().max(120).nullable().optional(),
    portionTo: z.string().trim().max(120).nullable().optional(),
    revisionFrom: z.string().trim().max(120).nullable().optional(),
    revisionTo: z.string().trim().max(120).nullable().optional(),
    retention: optionalRatingSchema,
    murojaConsistency: optionalRatingSchema,
    fluency: optionalRatingSchema,
    adab: optionalRatingSchema,
    hifzRemark: z.string().trim().max(300).nullable().optional(),
    resumptionTestResult: z.string().trim().max(200).nullable().optional(),
    resumptionTestRating: optionalRatingSchema,
  })
  .superRefine((val, ctx) => {
    if (val.progressUnit === "hizb") {
      if (val.hifzStartRub === null || val.hifzStartRub === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Start Hizb/Quarters is required in Hizb mode.",
          path: ["hifzStartRub"],
        });
      }
      if (val.hifzEndRub === null || val.hifzEndRub === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End Hizb/Quarters is required in Hizb mode.",
          path: ["hifzEndRub"],
        });
      }
      if (
        val.hifzStartRub != null &&
        val.hifzEndRub != null &&
        val.hifzEndRub < val.hifzStartRub
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End memorized amount cannot be less than Start memorized amount.",
          path: ["hifzEndRub"],
        });
      }
      if (
        val.hifzStartRub != null &&
        val.hifzEndRub != null &&
        val.hifzEndRub > val.hifzStartRub &&
        (!val.portionFrom || !val.portionTo)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Portion From and Portion To are required when memorization progressed.",
          path: ["portionFrom"],
        });
      }
    } else {
      if (val.surahStartCount === null || val.surahStartCount === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Start Surah count is required in Surah mode.",
          path: ["surahStartCount"],
        });
      }
      if (val.surahEndCount === null || val.surahEndCount === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End Surah count is required in Surah mode.",
          path: ["surahEndCount"],
        });
      }
      if (
        val.surahStartCount != null &&
        val.surahEndCount != null &&
        val.surahEndCount < val.surahStartCount
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End Surah count cannot be less than Start Surah count.",
          path: ["surahEndCount"],
        });
      }
      if (
        val.surahStartCount != null &&
        val.surahEndCount != null &&
        val.surahEndCount > val.surahStartCount &&
        (!val.portionFrom || !val.portionTo)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Portion From and Portion To are required when memorization progressed.",
          path: ["portionFrom"],
        });
      }
    }
  });

export type HifzRecordUpsertInput = z.input<typeof hifzRecordUpsertSchema>;

export const hifzBatchUpsertSchema = z.object({
  classId: z.string().uuid("Invalid class ID"),
  termId: z.string().uuid("Invalid term ID"),
  records: z.array(hifzRecordUpsertSchema).min(1),
});

export type HifzBatchUpsertInput = z.input<typeof hifzBatchUpsertSchema>;
