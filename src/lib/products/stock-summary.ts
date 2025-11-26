import type { SellerVisibilityContext } from "@/lib/seller-visibility"
import type { Prisma, VariantType } from "@prisma/client"

import { db } from "@/lib/prisma"
import { buildProductVisibilityWhere } from "@/lib/seller-visibility"

const SIZE_LABEL_ORDER = [
  "2XS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "XXL",
  "3XL",
  "XXXL",
  "4XL",
  "5XL",
  "T1",
  "T2",
  "T3",
  "T4",
]

export interface ProductStockSummary {
  id: number
  name: string
  code: string
  totalStock: number
  reservedStock: number
  availableStock: number
}

export interface ColorSizeMatrix {
  colors: string[]
  sizes: string[]
  quantities: number[][]
}

export interface VariantStockSummary {
  label: string
  availableStock: number
}

export interface ProductStockDetail extends ProductStockSummary {
  variantType: VariantType
  variants: VariantStockSummary[]
  colorSizeMatrix?: ColorSizeMatrix
}

type ProductSummarySource = {
  id: number
  name: string
  code: string
  productVariantAssignments: {
    mainStock: {
      quantity: number
      reservedQuantity: number | null
    } | null
    warehouseStocks: {
      quantity: number
      reservedQuantity: number | null
    }[]
  }[]
}

const PRODUCT_SUMMARY_SELECT = {
  id: true,
  name: true,
  code: true,
  productVariantAssignments: {
    where: { isActive: true },
    select: {
      mainStock: {
        select: {
          quantity: true,
          reservedQuantity: true,
        },
      },
      warehouseStocks: {
        select: {
          quantity: true,
          reservedQuantity: true,
        },
      },
    },
  },
} satisfies Prisma.ProductSelect

function mapToProductStockSummary(
  product: ProductSummarySource
): ProductStockSummary {
  let totalStock = 0
  let reservedStock = 0

  for (const assignment of product.productVariantAssignments) {
    if (assignment.mainStock) {
      totalStock += assignment.mainStock.quantity
      reservedStock += assignment.mainStock.reservedQuantity ?? 0
    }

    for (const warehouseStock of assignment.warehouseStocks) {
      totalStock += warehouseStock.quantity
      reservedStock += warehouseStock.reservedQuantity ?? 0
    }
  }

  const availableStock = Math.max(totalStock - reservedStock, 0)

  return {
    id: product.id,
    name: product.name,
    code: product.code,
    totalStock,
    reservedStock,
    availableStock,
  }
}

export async function getTopProductStockSummaries(
  limit = 5
): Promise<ProductStockSummary[]> {
  const products = await db.product.findMany({
    orderBy: { name: "asc" },
    take: limit,
    select: PRODUCT_SUMMARY_SELECT,
  })

  return products.map(mapToProductStockSummary)
}

export async function getProductStockSummariesForSeller(
  visibility: SellerVisibilityContext,
  options?: { limit?: number }
): Promise<ProductStockSummary[]> {
  const where = buildProductVisibilityWhere(visibility)

  const products = await db.product.findMany({
    where,
    orderBy: { name: "asc" },
    take: options?.limit,
    select: PRODUCT_SUMMARY_SELECT,
  })

  return products.map(mapToProductStockSummary)
}

export async function getProductStockDetail(
  productId: number,
  options?: { visibility?: SellerVisibilityContext }
): Promise<ProductStockDetail | null> {
  const visibilityWhere = options?.visibility
    ? buildProductVisibilityWhere(options.visibility)
    : null

  const product = await db.product.findFirst({
    where: visibilityWhere
      ? { AND: [{ id: productId }, visibilityWhere] }
      : { id: productId },
    select: {
      id: true,
      name: true,
      code: true,
      variantType: true,
      productVariantAssignments: {
        where: { isActive: true },
        select: {
          productVariant: {
            select: {
              name: true,
              color: { select: { name: true } },
              size: { select: { name: true } },
              customType: { select: { name: true } },
              customValue: true,
            },
          },
          mainStock: {
            select: {
              quantity: true,
              reservedQuantity: true,
            },
          },
          warehouseStocks: {
            select: {
              quantity: true,
              reservedQuantity: true,
            },
          },
        },
      },
    },
  })

  if (!product) {
    return null
  }

  let totalStock = 0
  let reservedStock = 0

  const variants: VariantStockSummary[] = []
  const colorMap = new Map<string, Map<string, number>>()
  const sizeSet = new Set<string>()

  for (const assignment of product.productVariantAssignments) {
    const { productVariant } = assignment

    const mainQuantity = assignment.mainStock?.quantity ?? 0
    const mainReserved = assignment.mainStock?.reservedQuantity ?? 0
    const warehouseQuantity = assignment.warehouseStocks.reduce(
      (total, stock) => total + stock.quantity,
      0
    )
    const warehouseReserved = assignment.warehouseStocks.reduce(
      (total, stock) => total + (stock.reservedQuantity ?? 0),
      0
    )

    const assignmentTotal = mainQuantity + warehouseQuantity
    const assignmentReserved = mainReserved + warehouseReserved
    const availableStock = Math.max(assignmentTotal - assignmentReserved, 0)

    totalStock += assignmentTotal
    reservedStock += assignmentReserved

    const label = resolveVariantLabel(product.variantType, productVariant)
    variants.push({ label, availableStock })

    if (product.variantType === "COLOR_SIZE") {
      const colorName = productVariant.color?.name ?? "Unspecified"
      const sizeName = productVariant.size?.name ?? "Unspecified"
      sizeSet.add(sizeName)

      if (!colorMap.has(colorName)) {
        colorMap.set(colorName, new Map<string, number>())
      }

      const sizeMap = colorMap.get(colorName)!
      sizeMap.set(sizeName, (sizeMap.get(sizeName) ?? 0) + availableStock)
    }
  }

  const availableStock = Math.max(totalStock - reservedStock, 0)

  let colorSizeMatrix: ColorSizeMatrix | undefined

  if (product.variantType === "COLOR_SIZE" && colorMap.size > 0) {
    const colors = Array.from(colorMap.keys())
    const sizes = Array.from(sizeSet).sort(sortSizes)

    const quantities = colors.map((color) => {
      const sizeMap = colorMap.get(color)!
      return sizes.map((size) => sizeMap.get(size) ?? 0)
    })

    colorSizeMatrix = { colors, sizes, quantities }
  }

  return {
    id: product.id,
    name: product.name,
    code: product.code,
    variantType: product.variantType,
    totalStock,
    reservedStock,
    availableStock,
    variants,
    colorSizeMatrix,
  }
}

function resolveVariantLabel(
  variantType: VariantType,
  variant: {
    name: string
    color?: { name: string | null } | null
    size?: { name: string | null } | null
    customType?: { name: string | null } | null
    customValue?: string | null
  }
) {
  if (variantType === "COLOR_SIZE") {
    const color = variant.color?.name ?? "Unspecified"
    const size = variant.size?.name ?? "Unspecified"
    return `${color} / ${size}`
  }

  if (variantType === "CUSTOM") {
    const type = variant.customType?.name ?? "Option"
    const value = variant.customValue ?? variant.name
    return `${type}: ${value}`
  }

  return variant.name
}

function sortSizes(a: string, b: string) {
  const priorityA = getSizePriority(a)
  const priorityB = getSizePriority(b)

  if (priorityA !== priorityB) {
    return priorityA - priorityB
  }

  return a.localeCompare(b, undefined, { sensitivity: "base" })
}

function getSizePriority(label: string) {
  const normalised = label.toUpperCase()
  const predefinedIndex = SIZE_LABEL_ORDER.indexOf(normalised)

  if (predefinedIndex !== -1) {
    return predefinedIndex
  }

  const numericMatch = normalised.match(/^[0-9]+(?:\.[0-9]+)?$/u)

  if (numericMatch) {
    return 100 + Number(numericMatch[0])
  }

  return 200 + normalised.charCodeAt(0)
}
