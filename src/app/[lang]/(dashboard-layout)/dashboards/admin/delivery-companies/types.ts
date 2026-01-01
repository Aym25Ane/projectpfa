import type { DeliveryCompany, DeliveryFee, Warehouse } from "@prisma/client"

// Base delivery company type from Prisma
export type DeliveryCompanyType = DeliveryCompany

// Extended type with relations for display
export interface DeliveryCompanyWithStats extends DeliveryCompany {
  _count: {
    deliveryFees: number
    warehouses: number
  }
}

// Delivery company with all relations
export interface DeliveryCompanyWithRelations extends DeliveryCompany {
  warehouses: Pick<Warehouse, "id" | "name" | "city">[]
  deliveryFees: DeliveryFee[]
  _count: {
    deliveryFees: number
    warehouses: number
  }
}

// For creating new delivery company
export interface CreateDeliveryCompanyData {
  name: string
  code: string
  description?: string
  logo?: string
  website?: string
  apiBaseUrl?: string
  isActive?: boolean
}

// For updating existing delivery company
export interface UpdateDeliveryCompanyData extends CreateDeliveryCompanyData {
  id: number
}

// For data table filters - companies
export interface DeliveryCompanyFilters {
  search?: string
  isActive?: boolean
  createdAt?: [Date | undefined, Date | undefined]
}

// API response types
export interface DeliveryCompaniesResponse {
  data: DeliveryCompanyWithStats[]
  totalCount: number
  pageCount: number
}

// Search params for delivery companies table
export interface DeliveryCompanySearchParams {
  page?: string
  per_page?: string
  sort?: string
  name?: string
  code?: string
  isActive?: string
  from?: string
  to?: string
}
