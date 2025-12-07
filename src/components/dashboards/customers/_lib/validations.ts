import { z } from "zod"

// Search params schema for customer list
export const getCustomersSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  sort: z.string().optional(),
  search: z.string().optional(),
  phone: z.string().optional(),
  name: z.string().optional(),
  status: z.string().optional(), // "active" | "blacklisted" | "all"
  hasLoyaltyCard: z.string().optional(), // "yes" | "no" | "all"
  from: z.string().optional(),
  to: z.string().optional(),
})

export type GetCustomersSchema = z.infer<typeof getCustomersSchema>

// Schema for updating customer
export const updateCustomerSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  phone: z.string().optional(),
})

export type UpdateCustomerSchema = z.infer<typeof updateCustomerSchema>

// Schema for blacklisting customer
export const blacklistCustomerSchema = z.object({
  id: z.number(),
  reason: z.string().min(1, "Reason is required"),
})

export type BlacklistCustomerSchema = z.infer<typeof blacklistCustomerSchema>

// Schema for unblacklisting customer
export const unblacklistCustomerSchema = z.object({
  id: z.number(),
})

export type UnblacklistCustomerSchema = z.infer<
  typeof unblacklistCustomerSchema
>

// Schema for creating loyalty card
export const createLoyaltyCardSchema = z.object({
  customerId: z.number(),
  cardNumber: z.string().optional(), // Auto-generate if not provided
  initialPoints: z.number().default(0),
})

export type CreateLoyaltyCardSchema = z.infer<typeof createLoyaltyCardSchema>

// Schema for adding loyalty points
export const addLoyaltyPointsSchema = z.object({
  customerId: z.number(),
  points: z.number(),
  description: z.string().optional(),
})

export type AddLoyaltyPointsSchema = z.infer<typeof addLoyaltyPointsSchema>

// Schema for deleting customers
export const deleteCustomersSchema = z.object({
  ids: z.array(z.number()),
})

export type DeleteCustomersSchema = z.infer<typeof deleteCustomersSchema>

// Schema for toggling loyalty card active status
export const toggleLoyaltyCardSchema = z.object({
  customerId: z.number(),
  isActive: z.boolean(),
})

export type ToggleLoyaltyCardSchema = z.infer<typeof toggleLoyaltyCardSchema>
