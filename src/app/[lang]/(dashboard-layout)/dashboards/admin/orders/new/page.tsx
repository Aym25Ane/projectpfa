import * as React from "react"
import { Suspense } from "react"
import { redirect } from "next/navigation"
import { Shell } from "@/components/shell"
import { Card, CardContent } from "@/components/ui/card"
import { getWarehousesForOrder } from "./_lib/queries"
import { orderCreationSearchParamsSchema } from "./_lib/validations"

import { OrderCreationProgress } from "./_components/order-creation-progress"
import { WarehouseSelectionStep } from "./_components/warehouse-selection-step"
import { CustomerInfoStep } from "./_components/customer-info-step"
import { ProductSelectionStep } from "./_components/product-selection-step"

interface CreateOrderPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function CreateOrderPage(props: CreateOrderPageProps) {
  const searchParams = await props.searchParams
  const parsedParams = orderCreationSearchParamsSchema.parse(searchParams)
  
  const warehouses = await getWarehousesForOrder()
  
  if (warehouses.length === 0) {
    return (
      <Shell className="gap-6">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold mb-4">No Warehouses Available</h1>
          <p className="text-muted-foreground">
            No active warehouses with stock found. Please ensure at least one warehouse has available products.
          </p>
        </div>
      </Shell>
    )
  }

  // If no warehouse selected and we're past step 1, redirect to step 1
  if (!parsedParams.warehouseId && parsedParams.step !== '1') {
    redirect('/dashboards/admin/orders/new?step=1')
  }

  // If warehouse selected but we're on step 1, move to step 2
  if (parsedParams.warehouseId && parsedParams.step === '1') {
    redirect(`/dashboards/admin/orders/new?warehouseId=${parsedParams.warehouseId}&step=2&mode=${parsedParams.mode}`)
  }

  const selectedWarehouseId = parsedParams.warehouseId ? parseInt(parsedParams.warehouseId) : undefined
  const selectedWarehouse = selectedWarehouseId ? warehouses.find(w => w.id === selectedWarehouseId) : undefined

  return (
    <Shell className="gap-6">

      {/* Progress Indicator */}
      <OrderCreationProgress 
        currentStep={parseInt(parsedParams.step)} 
        warehouseSelected={!!selectedWarehouseId}
      />

      {/* Main Content */}
      <Suspense fallback={<CreateOrderPageSkeleton />}>
        <CreateOrderPageContent 
          step={parsedParams.step}
          warehouses={warehouses}
          selectedWarehouseId={selectedWarehouseId}
          selectedWarehouse={selectedWarehouse}
          mode={parsedParams.mode}
        />
      </Suspense>
    </Shell>
  )
}

interface CreateOrderPageContentProps {
  step: '1' | '2' | '3'
  warehouses: any[]
  selectedWarehouseId?: number
  selectedWarehouse?: any
  mode: 'scanner' | 'manual'
}

async function CreateOrderPageContent({ 
  step, 
  warehouses, 
  selectedWarehouseId, 
  selectedWarehouse,
  mode 
}: CreateOrderPageContentProps) {
  switch (step) {
    case '1':
      return (
        <WarehouseSelectionStep 
          warehouses={warehouses}
          selectedWarehouseId={selectedWarehouseId}
        />
      )
    
    case '2':
      if (!selectedWarehouseId || !selectedWarehouse) {
        redirect('/dashboards/admin/orders/new?step=1')
      }
      return (
        <ProductSelectionStep 
          warehouseId={selectedWarehouseId}
          warehouse={selectedWarehouse}
          mode={mode}
        />
      )
    
    case '3':
      if (!selectedWarehouseId || !selectedWarehouse) {
        redirect('/dashboards/admin/orders/new?step=1')
      }
      return (
        <CustomerInfoStep 
          warehouseId={selectedWarehouseId}
          warehouse={selectedWarehouse}
        />
      )
    
    default:
      redirect('/dashboards/admin/orders/new?step=1')
  }
}

function CreateOrderPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Progress skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center space-x-2">
              <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
              <div className="h-4 w-20 bg-muted animate-pulse rounded" />
              {i < 2 && <div className="h-0.5 w-8 bg-muted animate-pulse" />}
            </div>
          ))}
        </div>
      </div>

      {/* Content skeleton */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-6">
            <div className="h-8 w-64 bg-muted animate-pulse rounded" />
            <div className="h-4 w-96 bg-muted animate-pulse rounded" />
            
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
