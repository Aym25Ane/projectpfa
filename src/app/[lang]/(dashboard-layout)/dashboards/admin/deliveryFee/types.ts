import type {
  DeliveryFee,
  DeliveryFeeWarehouse,
  DeliveryType,
  Warehouse,
} from "@prisma/client"

// Extended types with relations
export type DeliveryFeeWithRelations = DeliveryFee & {
  warehouses: (DeliveryFeeWarehouse & {
    warehouse: Warehouse
  })[]
}

// Search and filter types
export interface DeliveryFeeSearchParams {
  page?: string
  perPage?: string
  search?: string
  warehouseId?: string
  city?: string
  deliveryType?: DeliveryType
  sort?: string[]
}

// Component prop types
export interface DeliveryFeeCardProps {
  deliveryFee: DeliveryFeeWithRelations
  onEdit: (id: number) => void
  onDelete: (id: number) => void
}

export interface DeliveryFeeTableProps {
  promises: [
    Promise<{
      data: DeliveryFeeWithRelations[]
      pageCount: number
      total: number
    }>,
    Promise<{ warehouses: Warehouse[] }>,
  ]
}

// Form data types
export interface CreateDeliveryFeeData {
  reference: string
  city: string
  warehouseIds?: number[]
  fee: number
  returnFee: number
  deliveryType: DeliveryType
  isDefault: boolean
}

export interface UpdateDeliveryFeeData extends CreateDeliveryFeeData {
  id: number
}

// Statistics types
export interface DeliveryFeeStatistics {
  totalFees: number
  totalCities: number
  totalWarehouses: number
  averageDeliveryFee: number
  averageReturnFee: number
}

// Table filter options
export interface FilterOption {
  label: string
  value: string
  count?: number
}

export interface DeliveryFeeFilters {
  warehouses: FilterOption[]
  cities: FilterOption[]
}
