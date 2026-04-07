import { SellerAssetStatus } from "@prisma/client"
import { z } from "zod"

export const updateAssetInteractionSchema = z.object({
  assetId: z.string().min(1, "Asset ID is required"),
  status: z.nativeEnum(SellerAssetStatus).optional(),
  notes: z.string().optional().nullable(),
})

export type UpdateAssetInteractionInput = z.infer<
  typeof updateAssetInteractionSchema
>
