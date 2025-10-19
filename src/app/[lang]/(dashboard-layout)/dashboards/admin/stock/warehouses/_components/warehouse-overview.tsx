import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatCurrency } from "@/lib/utils"
import {
  Package, 
  PackageCheck, 
  PackageX, 
  AlertTriangle, 
  DollarSign,
  MapPin,
  User,
  Mail
} from "lucide-react"
import { getPriceLabelForRole} from "../../_lib/price-utils"
import type {UserRole} from "../../_lib/price-utils"
import type { WarehouseWithStats } from "../types"

interface WarehouseOverviewProps {
  warehouse: WarehouseWithStats
  role?: UserRole
  showValue?: boolean
}

export function WarehouseOverview({ warehouse, role = 'admin', showValue = true }: WarehouseOverviewProps) {
  const { stats } = warehouse

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const stockPercentage = stats.totalQuantity > 0 
    ? Math.round((stats.availableQuantity / stats.totalQuantity) * 100)
    : 0

  const priceLabel = getPriceLabelForRole(role)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-xl flex items-center gap-2">
              <MapPin className="h-5 w-5 text-muted-foreground" />
              {warehouse.name}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {warehouse.address}, {warehouse.city}
            </p>
          </div>
          <div className="text-right space-y-1">
            <div className="flex items-center gap-2 text-sm">
              <User className="h-4 w-4" />
              <span>{warehouse.managerName}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Mail className="h-4 w-4" />
              <span>{warehouse.managerEmail}</span>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
          {/* Total Products */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Products</span>
            </div>
            <p className="text-2xl font-bold">{stats.totalProducts}</p>
            <p className="text-xs text-muted-foreground">
              {stats.totalVariants} variants
            </p>
          </div>

          {/* Total Quantity */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium">Total Stock</span>
            </div>
            <p className="text-2xl font-bold text-blue-600">{stats.totalQuantity}</p>
            <p className="text-xs text-muted-foreground">
              units total
            </p>
          </div>

          {/* Available Quantity */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium">Available</span>
            </div>
            <p className="text-2xl font-bold text-green-600">{stats.availableQuantity}</p>
            <p className="text-xs text-muted-foreground">
              {stockPercentage}% of total
            </p>
          </div>

          {/* Reserved Quantity */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-medium">Reserved</span>
            </div>
            <p className="text-2xl font-bold text-orange-600">{stats.reservedQuantity}</p>
            <p className="text-xs text-muted-foreground">
              units reserved
            </p>
          </div>

          {/* Total Value */}
          {showValue && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-purple-500" />
                <span className="text-sm font-medium">{priceLabel}</span>
              </div>
              <p className="text-2xl font-bold text-purple-600">
                {formatPrice(stats.totalValue)}
              </p>
              <p className="text-xs text-muted-foreground">
                inventory value
              </p>
            </div>
          )}

          {/* Low Stock */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
              <span className="text-sm font-medium">Low Stock</span>
            </div>
            <p className="text-2xl font-bold text-yellow-600">{stats.lowStockCount}</p>
            <p className="text-xs text-muted-foreground">
              items low
            </p>
          </div>

          {/* Out of Stock */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <PackageX className="h-4 w-4 text-red-500" />
              <span className="text-sm font-medium">Out of Stock</span>
            </div>
            <p className="text-2xl font-bold text-red-600">{stats.outOfStockCount}</p>
            <p className="text-xs text-muted-foreground">
              items out
            </p>
          </div>

          {/* Stock Health */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Health</span>
            </div>
            <div className="space-y-1">
              {stats.outOfStockCount === 0 && stats.lowStockCount === 0 && (
                <Badge variant="default" className="bg-green-500 text-white">
                  Excellent
                </Badge>
              )}
              {stats.outOfStockCount === 0 && stats.lowStockCount > 0 && stats.lowStockCount <= 5 && (
                <Badge variant="default" className="bg-yellow-500 text-white">
                  Good
                </Badge>
              )}
              {(stats.outOfStockCount > 0 || stats.lowStockCount > 5) && (
                <Badge variant="destructive">
                  Needs Attention
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              stock status
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
