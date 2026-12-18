import { z } from "zod";
import { passwordPolicySchema } from "@/lib/auth/schema";
import { isValidIsoDate } from "@/lib/academic/school-days";

export const sessionSchema = z.object({
  label: z
    .string()
    .min(4, "Session label must be at least 4 characters")
    .regex(/^\d{4}\/\d{4}$/, "Session must follow YYYY/YYYY format (e.g. 2026/2027)"),
  makeCurrent: z.boolean(),
  activeTerm: z.enum(["first", "second", "third"]),
});

export type SessionInput = z.infer<typeof sessionSchema>;

const isoDateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format")
  .refine((val) => isValidIsoDate(val), "Please enter a valid calendar date");

export const updateTermDatesSchema = z
  .object({
    termId: z.string().uuid("Invalid term ID"),
    startsOn: isoDateField,
    endsOn: z
      .union([isoDateField, z.literal(""), z.null()])
      .transform((v) => (v === "" ? null : v)),
    nextTermBegins: z
      .union([isoDateField, z.literal(""), z.null()])
      .optional()
      .transform((v) => (v === undefined || v === "" ? null : v)),
  })
  .refine((data) => data.endsOn === null || data.endsOn >= data.startsOn, {
    message: "Term end date cannot be earlier than the start date",
    path: ["endsOn"],
  })
  .refine(
    (data) =>
      data.nextTermBegins === null ||
      (data.nextTermBegins >= data.startsOn &&
        (data.endsOn === null || data.nextTermBegins >= data.endsOn)),
    {
      message: "Next term resumption date cannot be earlier than the term end date",
      path: ["nextTermBegins"],
    }
  );

export type UpdateTermDatesInput = z.input<typeof updateTermDatesSchema>;

export const classSchema = z.object({
  name: z.string().min(2, "Class name must be at least 2 characters"),
  academicSection: z.enum(["primary", "jss", "sss", "daarul_quran"]),
  sessionId: z.string().uuid("Invalid session ID"),
});

export type ClassInput = z.infer<typeof classSchema>;

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters")
    .max(100, "Subject name is too long"),
  abbreviation: z
    .string()
    .trim()
    .min(2, "Abbreviation must be at least 2 characters")
    .max(6, "Abbreviation must be at most 6 characters")
    .toUpperCase(),
  nameAr: z
    .string()
    .trim()
    .max(120, "Arabic name is too long")
    .optional(),
});

export type SubjectInput = z.infer<typeof subjectSchema>;

export const updateSubjectNameSchema = z.object({
  subjectId: z.string().uuid("Invalid subject ID"),
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters")
    .max(100, "Subject name is too long"),
  nameAr: z
    .string()
    .trim()
    .max(120, "Arabic name is too long")
    .optional(),
});

export type UpdateSubjectNameInput = z.infer<typeof updateSubjectNameSchema>;

export const sectionOfferingSchema = z.object({
  academicSection: z.enum(["primary", "jss", "sss", "daarul_quran"]),
  subjectId: z.string().uuid("Invalid subject ID"),
});

export type SectionOfferingInput = z.infer<typeof sectionOfferingSchema>;

export const teacherProvisionSchema = z.object({
  fullName: z.string().min(3, "Full name must be at least 3 characters"),
  email: z.string().email("Valid email address required"),
  password: passwordPolicySchema,
  phone: z.string().optional(),
  role: z.enum(["teacher", "admin"]),
  jobTitle: z.string().optional(),
  sectionScope: z.enum(["all", "primary", "secondary", "daarul_quran"]).optional(),
});

export type TeacherProvisionInput = z.infer<typeof teacherProvisionSchema>;
export const staffProvisionSchema = teacherProvisionSchema;
export type StaffProvisionInput = TeacherProvisionInput;

export const promoteTeacherToAdminSchema = z.object({
  teacherId: z.string().uuid("Please select a provisioned teacher"),
  jobTitle: z
    .string()
    .trim()
    .min(2, "Job title must be at least 2 characters")
    .max(80, "Job title is too long"),
  sectionScope: z.enum(["all", "primary", "secondary", "daarul_quran"]),
});

export type PromoteTeacherToAdminInput = z.infer<typeof promoteTeacherToAdminSchema>;

export const formMasterAssignmentSchema = z.object({
  teacherId: z.string().uuid("Invalid teacher ID"),
  classId: z.string().uuid("Invalid class ID"),
  termId: z.string().uuid("Invalid term ID"),
});

export type FormMasterAssignmentInput = z.infer<typeof formMasterAssignmentSchema>;

export const subjectTeacherAssignmentSchema = z.object({
  teacherId: z.string().uuid("Invalid teacher ID"),
  sectionSubjectId: z.string().uuid("Invalid section subject ID"),
  classId: z.string().uuid("Invalid class ID"),
  termId: z.string().uuid("Invalid term ID"),
});

export type SubjectTeacherAssignmentInput = z.infer<typeof subjectTeacherAssignmentSchema>;

export const batchSubjectAssignmentSchema = z.object({
  teacherId: z.string().uuid("Please select a teacher"),
  classId: z.string().uuid("Please select a class"),
  termId: z.string().uuid("Active term is required"),
  sectionSubjectIds: z
    .array(z.string().uuid("Invalid section subject ID"))
    .min(1, "Select at least one subject"),
  mode: z.enum(["check", "overwrite", "unassigned_only"]),
});

export type BatchSubjectAssignmentInput = z.infer<typeof batchSubjectAssignmentSchema>;

export const studentOnboardingSchema = z.object({
  fullName: z.string().min(3, "Full name must be at least 3 characters"),
  classId: z.string().uuid("Please select a class"),
  enrollmentYear: z
    .number()
    .int("Must be an integer year")
    .min(2015, "Enrollment year must be 2015 or later")
    .max(new Date().getFullYear() + 1, "Enrollment year cannot be in the distant future"),
});

export type StudentOnboardingInput = z.infer<typeof studentOnboardingSchema>;

export const bulkStudentRowSchema = z.object({
  fullName: z.string().min(2, "Full name required"),
  className: z.string().min(1, "Class name required"),
  enrollmentYear: z.number().int().min(2015),
});

export type BulkStudentRow = z.infer<typeof bulkStudentRowSchema>;

export const updateStudentNameSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  fullName: z
    .string()
    .trim()
    .min(2, "Student name must be at least 2 characters")
    .max(120, "Student name is too long"),
});

export type UpdateStudentNameInput = z.infer<typeof updateStudentNameSchema>;

export const deleteStudentSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
});

export type DeleteStudentInput = z.infer<typeof deleteStudentSchema>;
