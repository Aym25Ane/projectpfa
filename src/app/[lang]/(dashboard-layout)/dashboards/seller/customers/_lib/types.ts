import type { OrderStatus } from "@prisma/client"

export type SellerCustomersSegment =
  | "all"
  | "repeat"
  | "new"
  | "inactive"
  | "blacklisted"
  | "at-risk"

export type SellerCustomersActivity = "all" | "30d" | "90d" | "over90d"

export type SellerCustomersSort = "recent" | "revenue" | "orders" | "name"

export interface SellerCustomersSearch {
  page: number
  perPage: number
  search?: string
  segment: SellerCustomersSegment
  activity: SellerCustomersActivity
  sort: SellerCustomersSort
  customerId?: number
}

export interface SellerCustomerListItem {
  customerId: number
  name: string | null
  phone: string
  isBlacklisted: boolean
  blacklistReason: string | null
  firstOrderAt: Date
  lastOrderAt: Date
  lastDestinationCityName: string | null
  lastOrderNumber: string
  lastOrderStatus: OrderStatus
  totalOrders: number
  completedOrders: number
  returnedOrders: number
  cancelledOrders: number
  totalRevenue: number
  averageOrderValue: number
}

export interface SellerCustomersMetrics {
  totalCustomers: number
  repeatCustomers: number
  activeCustomers: number
  blacklistedCustomers: number
  atRiskCustomers: number
}

export interface SellerCustomerRecentOrder {
  id: number
  orderNumber: string
  status: OrderStatus
  totalPrice: number
  deliveryFeeAmount: number
  destinationCityName: string | null
  createdAt: Date
}

export interface SellerCustomerTopProduct {
  assignmentId: number
  productName: string
  variantName: string
  quantity: number
  orderCount: number
  revenue: number
}

export interface SellerCustomerDetail extends SellerCustomerListItem {
  recentOrders: SellerCustomerRecentOrder[]
  topProducts: SellerCustomerTopProduct[]
}

export interface SellerCustomersResult {
  data: SellerCustomerListItem[]
  pageCount: number
  totalCount: number
}
