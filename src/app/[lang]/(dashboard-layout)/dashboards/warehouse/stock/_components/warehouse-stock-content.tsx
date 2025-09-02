import { getWarehousesWithStats } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/warehouses/_lib/queries"
import { WarehouseOverview } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/warehouses/_components/warehouse-overview"



export default async function WarehouseStockContent() {
  const warehouses = await getWarehousesWithStats('warehouse') // Warehouse sees warehouse prices

  return (
    <div className="space-y-6">
      <div className="grid gap-6">
        {warehouses.map((warehouse) => (
          <WarehouseOverview 
            key={warehouse.id} 
            warehouse={warehouse}
            role="warehouse"
            showValue={false} // Warehouse users should not see cost values
          />
        ))}
      </div>
      
      {warehouses.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No warehouses found</p>
        </div>
      )}
    </div>
  )
}
