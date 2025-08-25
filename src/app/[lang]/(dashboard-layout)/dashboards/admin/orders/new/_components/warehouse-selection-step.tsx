"use client"

import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Warehouse, MapPin, User, Package } from "lucide-react"
import type { WarehouseForOrder } from "../types"

interface WarehouseSelectionStepProps {
  warehouses: WarehouseForOrder[]
  selectedWarehouseId?: number
}

export function WarehouseSelectionStep({ 
  warehouses, 
  selectedWarehouseId 
}: WarehouseSelectionStepProps) {
  const router = useRouter()

  const handleWarehouseSelect = (warehouseId: number) => {
    router.push(`/dashboards/admin/orders/new?warehouseId=${warehouseId}&step=2&mode=scanner`)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Warehouse className="h-5 w-5" />
            Select Warehouse for Order Fulfillment
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Choose the warehouse that will fulfill this order. All products must come from the selected warehouse.
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {warehouses.map((warehouse) => (
              <Card 
                key={warehouse.id}
                className={`cursor-pointer transition-all hover:shadow-md ${
                  selectedWarehouseId === warehouse.id 
                    ? 'ring-2 ring-primary' 
                    : 'hover:border-primary/50'
                }`}
                onClick={() => handleWarehouseSelect(warehouse.id)}
              >
                <CardContent className="pt-6">
                  <div className="space-y-4">
                    {/* Warehouse Header */}
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <h3 className="font-semibold">{warehouse.name}</h3>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          <span>{warehouse.city}</span>
                        </div>
                      </div>
                      {warehouse.isActive && (
                        <Badge variant="secondary" className="text-xs">
                          Active
                        </Badge>
                      )}
                    </div>

                    {/* Address */}
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {warehouse.address}
                    </p>

                    {/* Manager Info */}
                    <div className="flex items-center gap-2 text-sm">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Manager:</span>
                      <span className="font-medium">{warehouse.managerName}</span>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Package className="h-3 w-3" />
                        <span>{warehouse.totalProducts} products</span>
                      </div>
                      
                      <Button 
                        size="sm" 
                        variant={selectedWarehouseId === warehouse.id ? "default" : "outline"}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleWarehouseSelect(warehouse.id)
                        }}
                      >
                        {selectedWarehouseId === warehouse.id ? "Selected" : "Select"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {warehouses.length === 0 && (
            <div className="text-center py-12">
              <Warehouse className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Warehouses Available</h3>
              <p className="text-muted-foreground">
                No active warehouses with stock found. Please ensure at least one warehouse has available products.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Help Text */}
      <Card className="bg-muted/30">
        <CardContent className="pt-6">
          <div className="space-y-2">
            <h4 className="font-medium text-sm">Important Notes:</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• All products in an order must come from the same warehouse</li>
              <li>• Only warehouses with available stock are shown</li>
              <li>• Delivery fees may vary based on warehouse location</li>
              <li>• You cannot change the warehouse after adding products</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
