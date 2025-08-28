import type { Metadata } from "next"


import { Shell } from "@/components/shell"

// Define metadata for the page
export const metadata: Metadata = {
  title: "Warehouse Dashboard",
  description: "Manage warehouse operations, inventory, and stock levels",
}

export default async function WarehousePage() {

  return (
    <Shell>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Warehouse Dashboard
          </h1>
          <p className="text-muted-foreground">
            Manage your warehouse operations, inventory, and stock levels
          </p>
        </div>

        {/* Quick Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <h3 className="text-sm font-medium">Total Products</h3>
            </div>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Products in warehouse
            </p>
          </div>
          
          <div className="rounded-lg border p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <h3 className="text-sm font-medium">Low Stock Items</h3>
            </div>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Items below minimum
            </p>
          </div>
          
          <div className="rounded-lg border p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <h3 className="text-sm font-medium">Pending Orders</h3>
            </div>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Orders to process
            </p>
          </div>
          
          <div className="rounded-lg border p-6">
            <div className="flex items-center justify-between space-y-0 pb-2">
              <h3 className="text-sm font-medium">Total Value</h3>
            </div>
            <div className="text-2xl font-bold">$0</div>
            <p className="text-xs text-muted-foreground">
              Inventory value
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <button className="flex flex-col items-center justify-center p-6 border rounded-lg hover:bg-muted transition-colors">
              <div className="text-2xl mb-2">📦</div>
              <span className="font-medium">Manage Inventory</span>
              <span className="text-sm text-muted-foreground text-center">
                View and update stock levels
              </span>
            </button>
            
            <button className="flex flex-col items-center justify-center p-6 border rounded-lg hover:bg-muted transition-colors">
              <div className="text-2xl mb-2">📋</div>
              <span className="font-medium">Process Orders</span>
              <span className="text-sm text-muted-foreground text-center">
                Handle incoming orders
              </span>
            </button>
            
            <button className="flex flex-col items-center justify-center p-6 border rounded-lg hover:bg-muted transition-colors">
              <div className="text-2xl mb-2">📊</div>
              <span className="font-medium">View Reports</span>
              <span className="text-sm text-muted-foreground text-center">
                Inventory and activity reports
              </span>
            </button>
          </div>
        </div>

        {/* Recent Activity Placeholder */}
        <div className="rounded-lg border p-6">
          <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
          <div className="text-center py-8 text-muted-foreground">
            <div className="text-4xl mb-2">📋</div>
            <p>No recent activity</p>
            <p className="text-sm">Warehouse activities will appear here</p>
          </div>
        </div>
      </div>
    </Shell>
  )
}
