import { getCurrentUserWarehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/queries"

// Helper function to get current warehouse ID from user session
export async function getCurrentWarehouseId(): Promise<number> {
  try {
    const warehouse = await getCurrentUserWarehouse()
    
    if (!warehouse) {
      throw new Error("User is not assigned to any warehouse")
    }
    
    return warehouse.id
  } catch (error) {
    console.error("Error getting current warehouse ID:", error)
    throw new Error("Unable to get warehouse ID")
  }
}
