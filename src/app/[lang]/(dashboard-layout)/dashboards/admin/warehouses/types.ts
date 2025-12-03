import type { User, Warehouse } from "@prisma/client"

export type WarehouseManager = Pick<
  User,
  "id" | "firstName" | "lastName" | "email"
>

export type WarehouseWithManagers = Warehouse & {
  managers: WarehouseManager[]
}

export type WarehouseRow = WarehouseWithManagers
