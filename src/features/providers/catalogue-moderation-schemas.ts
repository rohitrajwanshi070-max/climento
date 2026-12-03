import { z } from "zod";

export const moderateCatalogueServiceSchema = z.object({
  serviceId: z.string().trim().min(1).max(64),
  decision: z.enum(["APPROVE", "REJECT"]),
  note: z.string().trim().max(500).optional().default(""),
}).superRefine((value, context) => {
  if (value.decision === "REJECT" && value.note.length < 5) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["note"], message: "Add a clear reason of at least 5 characters when rejecting a listing." });
  }
});
