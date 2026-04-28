import { SellerType, VariantType } from "@prisma/client"
import { z } from "zod"

import type { EditValidationContext, SpecialSellerPricingInput } from "../types"

// Uploaded file schema - same as creation
export const uploadedFileSchema = z.object({
  url: z.string().url("Invalid file URL"),
  name: z.string().min(1, "File name is required"),
  key: z.string().min(1, "File key is required"),
})

const specialSellerPricingSchema = z.object({
  sellerId: z.string().min(1, "Seller is required for special pricing"),
  price: z.number().positive("Special price must be greater than 0"),
})

// Base edit product schema - similar to create but with additional constraints
export const editProductSchema = z.object({
  id: z.number().int().positive("Product ID is required"),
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
  specialSellerPricing: z.array(specialSellerPricingSchema).default([]),
})

// Enhanced validation for edit mode with context-aware rules
export function createEditProductSchemaWithContext(
  context: EditValidationContext
) {
  return (
    editProductSchema
      // .refine(
      //   (data) => {
      //     // If not public, must have at least one allowed seller
      //     if (!data.isPublic && data.allowedSellerIds.length === 0) {
      //       return false
      //     }
      //     return true
      //   },
      //   {
      //     message:
      //       "When product is not public, at least one seller must be selected",
      //     path: ["allowedSellerIds"],
      //   }
      // )
      .refine(
        (data) => {
          // Product code cannot change if it has existing business relations
          if (
            !context.canChangeCode &&
            data.code !== context.originalProduct.code
          ) {
            return false
          }
          return true
        },
        {
          message:
            "Product code cannot be changed because it has existing stock, orders, or purchases",
          path: ["code"],
        }
      )
      .refine(
        (data) => {
          // Variant type cannot change if it has existing variant assignments with relations
          if (
            !context.canChangeVariantType &&
            data.variantType !== context.originalProduct.variantType
          ) {
            return false
          }
          return true
        },
        {
          message:
            "Variant type cannot be changed because this product has existing variant assignments. Remove all variants first.",
          path: ["variantType"],
        }
      )
      .superRefine((data, ctx) => {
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
          const sellerIds = data.specialSellerPricing.map(
            (entry) => entry.sellerId
          )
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
      })
  )
}

// Variant operation validation
export const variantOperationSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("add"),
    variantId: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("remove"),
    assignmentId: z.number().int().positive(),
    force: z.boolean().optional().default(false),
  }),
  z.object({
    type: z.literal("activate"),
    assignmentId: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("deactivate"),
    assignmentId: z.number().int().positive(),
  }),
])

// Batch variant operations
export const batchVariantOperationsSchema = z.object({
  productId: z.number().int().positive(),
  operations: z
    .array(variantOperationSchema)
    .min(1, "At least one operation is required"),
})

// Safety check for variant deletion
export const variantDeletionSafetySchema = z
  .object({
    assignmentId: z.number().int().positive(),
    hasMainStock: z.boolean(),
    hasWarehouseStock: z.boolean(),
    hasPurchases: z.boolean(),
    hasOrders: z.boolean(),
    hasStockMovements: z.boolean(),
    hasBarcodes: z.boolean(),
    force: z.boolean().default(false),
  })
  .refine(
    (data) => {
      // Cannot delete if has any relations unless forced
      const hasRelations =
        data.hasMainStock ||
        data.hasWarehouseStock ||
        data.hasPurchases ||
        data.hasOrders ||
        data.hasStockMovements ||
        data.hasBarcodes

      if (hasRelations && !data.force) {
        return false
      }
      return true
    },
    {
      message:
        "Cannot delete variant assignment with existing stock, orders, or purchases. Use force flag only if you understand the consequences.",
    }
  )

// Export types
export type EditProductInput = z.infer<typeof editProductSchema>
export type VariantOperationSchema = z.infer<typeof variantOperationSchema>
export type BatchVariantOperations = z.infer<
  typeof batchVariantOperationsSchema
>
export type VariantDeletionSafety = z.infer<typeof variantDeletionSafetySchema>
export type UploadedFile = z.infer<typeof uploadedFileSchema>
export type SpecialSellerPricingSchema = SpecialSellerPricingInput

// Helper function to validate if code change is allowed
export function validateCodeChange(
  originalCode: string,
  newCode: string,
  context: EditValidationContext
): boolean {
  if (originalCode === newCode) return true
  return context.canChangeCode
}

// Helper function to validate if variant type change is allowed
export function validateVariantTypeChange(
  originalType: VariantType,
  newType: VariantType,
  context: EditValidationContext
): boolean {
  if (originalType === newType) return true
  return context.canChangeVariantType
}
