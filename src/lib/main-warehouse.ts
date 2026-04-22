import { db } from "@/lib/prisma"

export const MAIN_WAREHOUSE_SYSTEM_TYPE = "MAIN" as const
export const MAIN_WAREHOUSE_DEFAULT_NAME = "Main Warehouse"

type WarehouseClient = Pick<typeof db, "warehouse">

export async function getMainWarehouse(client: WarehouseClient = db) {
  const warehouse = await client.warehouse.findFirst({
    where: {
      isSystem: true,
      systemType: MAIN_WAREHOUSE_SYSTEM_TYPE,
    },
    select: {
      id: true,
      name: true,
      address: true,
      city: true,
      isActive: true,
      isVisibleToSeller: true,
      deliveryCompanyId: true,
      isSystem: true,
      systemType: true,
    },
  })

  if (!warehouse) {
    throw new Error(
      "Main warehouse is not configured. Run the main warehouse bootstrap script first."
    )
  }

  return warehouse
}

export async function getMainWarehouseId(client: WarehouseClient = db) {
  const warehouse = await getMainWarehouse(client)
  return warehouse.id
}

export async function assertMainWarehouseInvariant(
  client: WarehouseClient = db
) {
  const warehouses = await client.warehouse.findMany({
    where: {
      isSystem: true,
      systemType: MAIN_WAREHOUSE_SYSTEM_TYPE,
    },
    select: {
      id: true,
      name: true,
      isActive: true,
    },
    orderBy: {
      id: "asc",
    },
  })

  if (warehouses.length !== 1) {
    throw new Error(
      `Main warehouse invariant violation: expected exactly 1 system MAIN warehouse, found ${warehouses.length}.`
    )
  }

  return warehouses[0]
}
