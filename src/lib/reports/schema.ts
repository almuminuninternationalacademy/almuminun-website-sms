import { z } from "zod";

export const publishTermSchema = z.object({
  classId: z.string().uuid("Invalid class ID format"),
  termId: z.string().uuid("Invalid term ID format"),
  nextTermBegins: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Resumption date must be in YYYY-MM-DD format")
    .optional()
    .or(z.literal("")),
});

export const unpublishTermSchema = z.object({
  classId: z.string().uuid("Invalid class ID format"),
  termId: z.string().uuid("Invalid term ID format"),
});

export type PublishTermInput = z.infer<typeof publishTermSchema>;
export type UnpublishTermInput = z.infer<typeof unpublishTermSchema>;
