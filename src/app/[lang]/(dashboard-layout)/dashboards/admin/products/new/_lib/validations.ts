import { SellerType, VariantType } from "@prisma/client"
import { z } from "zod"

// Uploaded file schema
export const uploadedFileSchema = z.object({
  url: z.string().url("Invalid file URL"),
  name: z.string().min(1, "File name is required"),
  key: z.string().min(1, "File key is required"),
})

// Create product schema
const specialSellerPricingSchema = z.object({
  sellerId: z.string().min(1, "Seller is required for special pricing"),
  price: z.number().positive("Special price must be greater than 0"),
})

export const createProductSchema = z.object({
  name: z
    .string()
    .min(1, "Product name is required")
    .max(255, "Product name is too long"),
  code: z
    .string()
    .min(1, "Product code is required")
    .max(50, "Product code is too long"),
  providerId: z.string().min(1, "Provider is required"),
  categoryId: z.number().int().positive("Category is required"),
  buyPrice: z.number().positive("Buy price must be greater than 0"),
  sellingPrice: z.number().positive("Selling price must be greater than 0"),
  oldPrice: z.number().positive("Old price must be greater than 0").optional(),
  posPrice: z.number().positive("POS price must be greater than 0"),
  wareHousePrice: z.number().positive("Warehouse price must be greater than 0"),
  images: z.array(uploadedFileSchema).min(1, "At least one image is required"),
  video: z.array(uploadedFileSchema).optional(),
  description: z.string().optional(),
  ratingStars: z
    .number()
    .int("Rating must be an integer")
    .min(0, "Rating cannot be negative")
    .max(5, "Rating cannot exceed 5"),
  minimumSellerType: z.nativeEnum(SellerType),
  variantType: z.nativeEnum(VariantType),
  isPublic: z.boolean(),
  allowedSellerIds: z.array(z.string()).default([]),
  productVariantIds: z
    .array(z.number().int().positive())
    .min(1, "At least one product variant is required"),
  specialSellerPricing: z.array(specialSellerPricingSchema).default([]),
})

// Refined validation with custom logic
export const createProductSchemaRefined = createProductSchema.superRefine(
  (data, ctx) => {
    if (!data.isPublic && data.allowedSellerIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "When product is not public, at least one seller must be selected",
        path: ["allowedSellerIds"],
      })
    }

    if (data.sellingPrice <= data.buyPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Selling price must be higher than buy price",
        path: ["sellingPrice"],
      })
    }

    if (
      typeof data.oldPrice === "number" &&
      data.oldPrice <= data.sellingPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Old price must be higher than selling price",
        path: ["oldPrice"],
      })
    }

    if (data.specialSellerPricing.length > 0) {
      const sellerIds = data.specialSellerPricing.map((entry) => entry.sellerId)
      const uniqueIds = new Set(sellerIds)

      if (uniqueIds.size !== sellerIds.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Each seller can only have one special price",
          path: ["specialSellerPricing"],
        })
      }

      if (!data.isPublic) {
        const allowedSet = new Set(data.allowedSellerIds)
        const missingSeller = data.specialSellerPricing.find(
          (entry) => !allowedSet.has(entry.sellerId)
        )

        if (missingSeller) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Special pricing sellers must also be allowed to view the product",
            path: ["specialSellerPricing"],
          })
        }
      }
    }
  }
)

// Export types
export type CreateProductInput = z.infer<typeof createProductSchemaRefined>
export type UploadedFile = z.infer<typeof uploadedFileSchema>
export type SpecialSellerPricingInput = z.infer<
  typeof specialSellerPricingSchema
>
