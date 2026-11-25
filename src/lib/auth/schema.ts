import { z } from "zod";
import { detectParentIdentifier } from "./phone";

export const GENERIC_INVALID_CREDENTIALS_MESSAGE =
  "Invalid credentials. Please check your details and try again.";

export const GENERIC_PASSWORD_RESET_MESSAGE =
  "If an account exists for that email or phone number, a password reset link has been sent to the registered email address.";

export const passwordPolicySchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[0-9]/, "Password must contain at least one number");

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const parentLoginSchema = z.object({
  identifier: z
    .string()
    .min(1, "Email or phone number is required")
    .refine(
      (val) => detectParentIdentifier(val).kind !== "invalid",
      "Please enter a valid email address or Nigerian phone number (e.g. 08031234567)"
    ),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters"),
});

export type ParentLoginInput = z.infer<typeof parentLoginSchema>;

export const initialAdminSetupSchema = z.object({
  fullName: z
    .string()
    .min(3, "Full name must be at least 3 characters")
    .max(100, "Full name is too long"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid official email address"),
  password: passwordPolicySchema,
  jobTitle: z
    .string()
    .min(2, "Job title is required"),
});

export type InitialAdminSetupInput = z.infer<typeof initialAdminSetupSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const forgotPasswordIdentifierSchema = z.object({
  identifier: z
    .string()
    .min(1, "Email or phone number is required")
    .refine(
      (val) => detectParentIdentifier(val).kind !== "invalid",
      "Please enter a valid email address or Nigerian phone number (e.g. 08031234567)"
    ),
});

export type ForgotPasswordIdentifierInput = z.infer<typeof forgotPasswordIdentifierSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password",
    path: ["newPassword"],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
