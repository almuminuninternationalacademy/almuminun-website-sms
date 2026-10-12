import { z } from "zod";

export const attendanceStatusEnum = z.enum(["present", "absent", "late", "excused"]);
export type AttendanceStatus = z.infer<typeof attendanceStatusEnum>;

export const attendanceRecordSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  status: attendanceStatusEnum,
});

export const attendanceBatchSchema = z.object({
  classId: z.string().uuid("Invalid class ID"),
  termId: z.string().uuid("Invalid term ID"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must follow YYYY-MM-DD format"),
  records: z.array(attendanceRecordSchema),
});

export type AttendanceBatchInput = z.infer<typeof attendanceBatchSchema>;

export const studentScoreItemSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  ca1: z
    .number()
    .min(0, "CA1 score cannot be negative")
    .max(20, "CA1 score cannot exceed 20")
    .nullable(),
  ca2: z
    .number()
    .min(0, "CA2 score cannot be negative")
    .max(20, "CA2 score cannot exceed 20")
    .nullable(),
  exam: z
    .number()
    .min(0, "Exam score cannot be negative")
    .max(60, "Exam score cannot exceed 60")
    .nullable(),
  remark: z.string().max(255, "Remark too long").nullable().optional(),
});

export type StudentScoreItem = z.infer<typeof studentScoreItemSchema>;

export const scoreBatchSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID"),
  scores: z.array(studentScoreItemSchema),
});

export type ScoreBatchInput = z.infer<typeof scoreBatchSchema>;

export const submitScoresSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID"),
});

export type SubmitScoresInput = z.infer<typeof submitScoresSchema>;

export const reopenAssignmentSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID"),
});

export type ReopenAssignmentInput = z.infer<typeof reopenAssignmentSchema>;

export const formTeacherRemarkSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  classId: z.string().uuid("Invalid class ID"),
  termId: z.string().uuid("Invalid term ID"),
  remark: z.string().max(1000, "Remark cannot exceed 1000 characters"),
});

export type FormTeacherRemarkInput = z.infer<typeof formTeacherRemarkSchema>;

export const adminCommentSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  classId: z.string().uuid("Invalid class ID"),
  termId: z.string().uuid("Invalid term ID"),
  comment: z.string().max(1000, "Comment cannot exceed 1000 characters"),
});

export type AdminCommentInput = z.infer<typeof adminCommentSchema>;

export const enrollmentToggleSchema = z.object({
  studentId: z.string().uuid("Invalid student ID"),
  sectionSubjectId: z.string().uuid("Invalid section subject ID"),
  classId: z.string().uuid("Invalid class ID"),
  termId: z.string().uuid("Invalid term ID"),
  isActive: z.boolean(),
});

export type EnrollmentToggleInput = z.infer<typeof enrollmentToggleSchema>;
