import type {
  Barcode,
  Category,
  ColorVariant,
  CustomVariantType,
  MainStock,
  Product,
  ProductSellerPrice,
  ProductVariant,
  ProductVariantAssignment,
  SizeVariant,
  Warehouse,
  WarehouseStock,
} from "@prisma/client"

// User details type for provider and sellers
export interface UserDetails {
  id: string
  firstName: string
  lastName: string
  email: string
}

export interface SpecialSellerPriceDetail extends ProductSellerPrice {
  seller: UserDetails
}

// Extended Product type for detail view with all necessary relations
export interface ProductDetailData extends Product {
  category: Category
  provider?: UserDetails | null
  allowedSellers?: UserDetails[] | null
  specialSellerPrices: SpecialSellerPriceDetail[]
  productVariantAssignments: Array<
    ProductVariantAssignment & {
      productVariant: ProductVariant & {
        color: ColorVariant | null
        size: SizeVariant | null
        customType: CustomVariantType | null
      }
      barcodes: Barcode[] // Barcodes are now on ProductVariantAssignment
      mainStock: MainStock | null // MainStock is now on ProductVariantAssignment
      warehouseStocks: Array<
        WarehouseStock & {
          warehouse: Warehouse
        }
      > // WarehouseStocks are now on ProductVariantAssignment
    }
  >
  barcodes: Barcode[]
  _count: {
    productVariantAssignments: number
    barcodes: number
  }
}

// Grouped variants for display purposes
export interface VariantsByColor {
  [colorName: string]: Array<
    ProductVariantAssignment & {
      productVariant: ProductVariant & {
        color: ColorVariant | null
        size: SizeVariant | null
        customType: CustomVariantType | null
      }
      barcodes: Barcode[] // Barcodes are now on ProductVariantAssignment
      mainStock: MainStock | null // MainStock is now on ProductVariantAssignment
      warehouseStocks: Array<
        WarehouseStock & {
          warehouse: Warehouse
        }
      > // WarehouseStocks are now on ProductVariantAssignment
    }
  >
}

// Stock summary for inventory overview
export interface StockSummary {
  totalStock: number
  totalReserved: number
  totalAvailable: number
  variantCount: number
  colorCount: number
  barcodeCount: number
  warehouseCount: number
}

// Pricing summary for charts and comparisons
export interface PricingSummary {
  buyPrice: number
  sellingPrice: number
  posPrice: number
  warehousePrice: number
  sellingMargin: number
  posMargin: number
  warehouseMargin: number
  maxPrice: number
}

export interface BarcodeGenerationConfig {
  selectedVariants: Record<number, number>
  barcodeType: "code128" | "ean13" | "qrcode"
  paperSize: "a4" | "letter" | "label" | "thermal"
  orientation: "portrait" | "landscape"
  density: number
  labelsPerRow: number
  labelsPerColumn: number
  includeOptions: {
    sku: boolean
    price: boolean
    name: boolean
    variant: boolean
  }
}
