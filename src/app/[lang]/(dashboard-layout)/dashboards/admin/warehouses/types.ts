import type { User, Warehouse } from "@prisma/client"

export type WarehouseWithManager = Warehouse & {
  manager: Pick<User, "id" | "firstName" | "lastName" | "email">
}

export type WarehouseRow = WarehouseWithManager
