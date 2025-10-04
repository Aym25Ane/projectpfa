const DEFAULT_ATTRIBUTE_LABEL = "Standard"

function normalizeLabel(value: string | null | undefined) {
  return value?.trim() || ""
}

export interface VariantDisplaySource {
  variantName?: string | null
  colorName?: string | null
  sizeName?: string | null
  color?: {
    name?: string | null
    hexCode?: string | null
  } | null
  size?: {
    name?: string | null
  } | null
  colorHex?: string | null
}

export interface VariantMatrixResult<TVariant> {
  hasVariants: boolean
  totalVariants: number
  allSizes: string[]
  variantsByColor: Map<
    string,
    {
      sample: TVariant
      bySize: Map<string, TVariant>
    }
  >
}

export interface VariantMatrixOptions<TVariant> {
  getColorName?: (variant: TVariant) => string
  getSizeName?: (variant: TVariant) => string
}

export function parseVariantNameSegment(
  variantName: string | undefined | null,
  segmentIndex: number
) {
  if (!variantName) {
    return DEFAULT_ATTRIBUTE_LABEL
  }

  const segments = variantName
    .split(" - ")
    .map((segment) => segment.trim())
    .filter(Boolean)

  if (segments.length === 0) {
    return DEFAULT_ATTRIBUTE_LABEL
  }

  const boundedIndex = Math.min(segmentIndex, segments.length - 1)
  const value = segments[boundedIndex]

  return value || DEFAULT_ATTRIBUTE_LABEL
}

export function resolveVariantColorName(
  variant: VariantDisplaySource,
  fallback = DEFAULT_ATTRIBUTE_LABEL
) {
  return (
    normalizeLabel(variant.color?.name) ||
    normalizeLabel(variant.colorName) ||
    parseVariantNameSegment(variant.variantName, 0) ||
    fallback
  )
}

export function resolveVariantSizeName(
  variant: VariantDisplaySource,
  fallback = DEFAULT_ATTRIBUTE_LABEL
) {
  return (
    normalizeLabel(variant.size?.name) ||
    normalizeLabel(variant.sizeName) ||
    parseVariantNameSegment(variant.variantName, 1) ||
    fallback
  )
}

export function resolveVariantColorHex(variant: VariantDisplaySource) {
  const explicitHex =
    normalizeLabel(variant.color?.hexCode) || normalizeLabel(variant.colorHex)

  if (explicitHex) {
    return explicitHex.startsWith("#") ? explicitHex : `#${explicitHex}`
  }

  return "#CCCCCC"
}

export function buildVariantMatrix<TVariant extends VariantDisplaySource>(
  variantsInput: TVariant[] | null | undefined,
  options?: VariantMatrixOptions<TVariant>
): VariantMatrixResult<TVariant> {
  const variants = variantsInput ?? []

  if (variants.length === 0) {
    return {
      hasVariants: false,
      totalVariants: 0,
      allSizes: [],
      variantsByColor: new Map(),
    }
  }

  const getColorName =
    options?.getColorName ??
    ((variant: TVariant) => resolveVariantColorName(variant))
  const getSizeName =
    options?.getSizeName ??
    ((variant: TVariant) => resolveVariantSizeName(variant))

  const sizeOrder = new Map<string, number>()
  const variantsByColor = new Map<
    string,
    {
      sample: TVariant
      bySize: Map<string, TVariant>
    }
  >()

  variants.forEach((variant) => {
    const colorName = getColorName(variant)
    const sizeName = getSizeName(variant)

    if (!sizeOrder.has(sizeName)) {
      sizeOrder.set(sizeName, sizeOrder.size)
    }

    const existingColorEntry = variantsByColor.get(colorName)

    if (existingColorEntry) {
      existingColorEntry.bySize.set(sizeName, variant)
    } else {
      variantsByColor.set(colorName, {
        sample: variant,
        bySize: new Map([[sizeName, variant]]),
      })
    }
  })

  const allSizes = Array.from(sizeOrder.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([size]) => size)

  return {
    hasVariants: true,
    totalVariants: variants.length,
    allSizes,
    variantsByColor,
  }
}

export const DEFAULT_VARIANT_ATTRIBUTE = DEFAULT_ATTRIBUTE_LABEL
