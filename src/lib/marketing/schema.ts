import { z } from "zod";

export const applicationSchema = z.object({
  studentFullName: z
    .string()
    .min(3, "Student full name must be at least 3 characters")
    .max(120, "Student full name is too long"),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must be in YYYY-MM-DD format"),
  gender: z.enum(["male", "female"], {
    message: "Please select student gender",
  }),
  applyingForSection: z.enum(["primary", "jss", "sss", "daarul_quran"], {
    message: "Please select academic section",
  }),
  applyingForGrade: z
    .string()
    .min(2, "Please select or specify the class level"),
  parentFullName: z
    .string()
    .min(3, "Parent/Guardian full name must be at least 3 characters"),
  parentPhone: z
    .string()
    .min(10, "Please enter a valid phone number (minimum 10 digits)")
    .max(20, "Phone number is too long"),
  parentEmail: z
    .string()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal("")),
  residentialAddress: z
    .string()
    .min(5, "Please enter full residential address"),
  previousSchool: z
    .string()
    .optional()
    .or(z.literal("")),
});

export const statusLookupSchema = z.object({
  referenceNumber: z
    .string()
    .min(5, "Reference number is required (e.g. APP/2026/0001)")
    .trim(),
  parentPhone: z
    .string()
    .min(8, "Parent phone number is required")
    .trim(),
});

export const contactInquirySchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().min(10, "Please provide a valid phone number"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  subject: z.string().min(3, "Subject must be at least 3 characters"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;
export type StatusLookupInput = z.infer<typeof statusLookupSchema>;
export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
