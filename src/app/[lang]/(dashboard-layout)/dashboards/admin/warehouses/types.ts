import type { DeliveryCompany, User, Warehouse } from "@prisma/client"

export type WarehouseManager = Pick<
  User,
  "id" | "firstName" | "lastName" | "email"
>

export type DeliveryCompanyBasic = Pick<
  DeliveryCompany,
  "id" | "name" | "code" | "logo"
>

export type WarehouseWithManagers = Warehouse & {
  managers: WarehouseManager[]
  deliveryCompany?: DeliveryCompanyBasic | null
}

export type WarehouseRow = WarehouseWithManagers
