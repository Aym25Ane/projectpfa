import { z } from "zod"

export const getTicketsSchema = z.object({
  page: z.coerce.number().default(1),
  per_page: z.coerce.number().default(10),
  search: z.string().optional(),
  status: z.union([z.string(), z.array(z.string())]).optional(),
  priority: z.union([z.string(), z.array(z.string())]).optional(),
  category: z.union([z.string(), z.array(z.string())]).optional(),
  assignedTo: z.union([z.string(), z.array(z.string())]).optional(),
  createdAt: z.array(z.string()).optional(),
  sort: z.array(z.string()).optional().default(["createdAt.desc"]),
})

export const createTicketSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title too long"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters")
    .max(5000, "Description too long"),
  category: z.enum([
    "TECHNICAL",
    "BILLING",
    "GENERAL",
    "FEATURE_REQUEST",
    "BUG_REPORT",
    "ACCOUNT_ISSUE",
  ]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
})

export const updateTicketSchema = z.object({
  id: z.string(),
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title too long")
    .optional(),
  status: z
    .enum(["OPEN", "IN_PROGRESS", "WAITING_FOR_USER", "RESOLVED", "CLOSED"])
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  category: z
    .enum([
      "TECHNICAL",
      "BILLING",
      "GENERAL",
      "FEATURE_REQUEST",
      "BUG_REPORT",
      "ACCOUNT_ISSUE",
    ])
    .optional(),
  assignedToId: z.string().nullable().optional(),
})

export const createMessageSchema = z.object({
  ticketId: z.string(),
  content: z
    .string()
    .min(1, "Message cannot be empty")
    .max(5000, "Message too long"),
  isInternal: z.boolean().default(false),
})

export const assignTicketSchema = z.object({
  ticketId: z.string(),
  assignedToId: z.string().nullable(),
})

export const bulkUpdateTicketsSchema = z.object({
  ticketIds: z.array(z.string()).min(1, "At least one ticket must be selected"),
  status: z
    .enum(["OPEN", "IN_PROGRESS", "WAITING_FOR_USER", "RESOLVED", "CLOSED"])
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  assignedToId: z.string().nullable().optional(),
})

// Type exports
export type GetTicketsSchema = z.infer<typeof getTicketsSchema>
export type CreateTicketSchema = z.infer<typeof createTicketSchema>
export type UpdateTicketSchema = z.infer<typeof updateTicketSchema>
export type CreateMessageSchema = z.infer<typeof createMessageSchema>
export type AssignTicketSchema = z.infer<typeof assignTicketSchema>
export type BulkUpdateTicketsSchema = z.infer<typeof bulkUpdateTicketsSchema>
