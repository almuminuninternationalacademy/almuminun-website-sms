import { getGradeAndRemark, type GradeInfo } from "@/lib/reports/engine";

/**
 * Character, conduct, and diligence remark templates for Form Masters
 * (homeroom teachers).
 */
export const FORM_MASTER_REMARK_TEMPLATES: readonly string[] = [
  "An obedient and hardworking student who demonstrates consistent effort.",
  "Shows impressive intellectual curiosity, commendable character, and good conduct.",
  "Pleasant and attentive; with greater focus on revisions, results will soar.",
  "Needs to apply greater diligence and active participation in class discussions.",
  "A quiet, polite pupil who would benefit from more regular home study.",
];

/**
 * Academic performance remark templates for Admins (Principal, Headmistress,
 * and HOD Daarul-Qur'an), grouped by letter grade band (A–F).
 */
export const ADMIN_REMARK_TEMPLATES_BY_GRADE: Record<
  GradeInfo["grade"],
  readonly string[]
> = {
  A: [
    "An outstanding academic performance this term. Keep up the excellent work.",
    "Exceptional mastery across subjects. A commendable result — continue striving for excellence.",
    "Brilliant performance and strong academic consistency. Well done.",
  ],
  B: [
    "A very good academic performance this term. With a little more effort, excellence is within reach.",
    "Commendable results across most subjects. Keep working hard to reach the top.",
  ],
  C: [
    "A good and encouraging performance. More focus on weaker subjects will raise the overall average.",
    "Satisfactory result this term. Greater consistency in revision will yield even better grades.",
  ],
  D: [
    "A fair performance. The student is capable of much better results with increased diligence and regular study.",
    "Below full potential this term. Extra attention and guided revision are strongly advised.",
  ],
  E: [
    "A weak academic performance this term. Consistent study habits and closer monitoring at home are needed.",
    "Needs significant improvement across core subjects next term.",
  ],
  F: [
    "A poor academic performance this term. Urgent intervention, daily revision, and close follow-up are required.",
    "Results are well below expectations. Parents and teachers should work closely to support recovery next term.",
  ],
};

export const GRADE_BAND_LABELS: Record<GradeInfo["grade"], string> = {
  A: "A (70–100%)",
  B: "B (60–69%)",
  C: "C (50–59%)",
  D: "D (45–49%)",
  E: "E (40–44%)",
  F: "F (0–39%)",
};

export interface SuggestedAdminTemplates {
  grade: GradeInfo["grade"];
  remark: GradeInfo["remark"];
  bandLabel: string;
  templates: readonly string[];
}

/**
 * Returns the grade-matched academic remark templates for a student's
 * percentage score (using the exact school 70/60/50/45/40 scale).
 */
export function getSuggestedAdminTemplates(
  percentage: number
): SuggestedAdminTemplates {
  const info = getGradeAndRemark(percentage);
  return {
    grade: info.grade,
    remark: info.remark,
    bandLabel: GRADE_BAND_LABELS[info.grade],
    templates: ADMIN_REMARK_TEMPLATES_BY_GRADE[info.grade],
  };
}
