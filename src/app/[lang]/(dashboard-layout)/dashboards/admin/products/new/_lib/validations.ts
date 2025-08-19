import { z } from "zod"
import { SellerType, VariantType } from "@prisma/client"

// Uploaded file schema
export const uploadedFileSchema = z.object({
  url: z.string().url("Invalid file URL"),
  name: z.string().min(1, "File name is required"),
  key: z.string().min(1, "File key is required"),
})

// Create product schema
export const createProductSchema = z.object({
  name: z.string().min(1, "Product name is required").max(255, "Product name is too long"),
  code: z.string().min(1, "Product code is required").max(50, "Product code is too long"),
  providerId: z.string().min(1, "Provider is required"),
  categoryId: z.number().int().positive("Category is required"),
  buyPrice: z.number().positive("Buy price must be greater than 0"),
  sellingPrice: z.number().positive("Selling price must be greater than 0"),
  affiliatePrice: z.number().positive("Affiliate price must be greater than 0"),
  wareHousePrice: z.number().positive("Warehouse price must be greater than 0"),
  images: z.array(uploadedFileSchema).min(1, "At least one image is required"),
  video: z.array(uploadedFileSchema).optional(),
  description: z.string().optional(),
  minimumSellerType: z.nativeEnum(SellerType),
  variantType: z.nativeEnum(VariantType),
  isPublic: z.boolean(),
  allowedSellerIds: z.array(z.string()).default([]),
  productVariantIds: z.array(z.number().int().positive()).min(1, "At least one product variant is required"),
})

// Refined validation with custom logic
export const createProductSchemaRefined = createProductSchema.refine(
  (data) => {
    // If not public, must have at least one allowed seller
    if (!data.isPublic && data.allowedSellerIds.length === 0) {
      return false
    }
    return true
  },
  {
    message: "When product is not public, at least one seller must be selected",
    path: ["allowedSellerIds"],
  }
).refine(
  (data) => {
    // Selling price should be higher than buy price
    return data.sellingPrice > data.buyPrice
  },
  {
    message: "Selling price must be higher than buy price",
    path: ["sellingPrice"],
  }
).refine(
  (data) => {
    // Affiliate price should be between buy price and selling price
    return data.affiliatePrice >= data.buyPrice && data.affiliatePrice <= data.sellingPrice
  },
  {
    message: "Affiliate price must be between buy price and selling price",
    path: ["affiliatePrice"],
  }
).refine(
  (data) => {
    // Warehouse price should be higher than affiliate price
    return data.wareHousePrice >= data.affiliatePrice
  },
  {
    message: "Warehouse price must be at least equal to affiliate price",
    path: ["wareHousePrice"],
  }
)

// Export types
export type CreateProductInput = z.infer<typeof createProductSchemaRefined>
export type UploadedFile = z.infer<typeof uploadedFileSchema>
