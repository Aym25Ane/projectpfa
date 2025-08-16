import { unstable_noStore as noStore } from "next/cache"
import { db } from "@/lib/prisma"
import type { ProductFormOptions } from "../types"

// Get form options (categories, variants, sellers) for product creation
export async function getProductFormOptions(): Promise<ProductFormOptions> {
  noStore()

  try {
    const [categories, providers, productVariants, sellers] = await Promise.all([
      // Get all categories
      db.category.findMany({
        orderBy: { name: "asc" },
      }),
      
      // Get providers (users with provider roles)
      db.user.findMany({
        where: {
          userRoles: {
            some: {
              role: {
                name: "provider",
              },
            },
          },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
        orderBy: [
          { firstName: "asc" },
          { lastName: "asc" },
        ],
      }),
      
      // Get product variants with their details
      db.productVariant.findMany({
        include: {
          color: true,
          size: true,
          customType: true,
        },
        orderBy: [
          { name: "asc" },
          { createdAt: "desc" },
        ],
      }),
      
      // Get sellers (users with seller roles)
      db.user.findMany({
        where: {
          userRoles: {
            some: {
              role: {
                name: {
                  in: ["seller", "affiliate", "warehouse_manager"],
                },
              },
            },
          },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
        orderBy: [
          { firstName: "asc" },
          { lastName: "asc" },
        ],
      }),
    ])

    return {
      categories,
      providers,
      productVariants,
      sellers,
    }
  } catch (_error) {
    console.error("Error fetching product form options:", _error)
    return {
      categories: [],
      providers: [],
      productVariants: [],
      sellers: [],
    }
  }
}

// Check if product code exists (for validation during creation)
export async function checkProductCodeExists(code: string) {
  noStore()

  try {
    const product = await db.product.findFirst({
      where: { code },
      select: { id: true },
    })

    return !!product
  } catch (_error) {
    console.error("Error checking product code existence:", _error)
    return false
  }
}
