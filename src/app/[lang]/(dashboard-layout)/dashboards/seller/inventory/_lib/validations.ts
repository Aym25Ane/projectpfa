import { z } from "zod"

export const sellerInventorySearchParamsSchema = z.object({
  warehouseId: z.coerce.number().optional(),
  search: z.string().optional(),
  category: z.string().optional(),
  stockLevel: z.enum(['all', 'in-stock', 'low-stock', 'out-of-stock']).default('all'),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  sort: z.string().default('name'),
  order: z.enum(['asc', 'desc']).default('asc'),
})

export type SellerInventorySearchParams = z.infer<typeof sellerInventorySearchParamsSchema>
