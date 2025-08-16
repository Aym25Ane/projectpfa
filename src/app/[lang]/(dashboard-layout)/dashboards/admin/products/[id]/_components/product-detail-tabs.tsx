"use client"

import * as React from "react"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ProductInfo } from "./product-info"
import { ProductPricing } from "./product-pricing"
import { ProductStockOverview } from "./product-stock-overview"
import { Package, DollarSign, BarChart3 } from "lucide-react"
import type { ProductDetailData, StockSummary } from "../types"

interface ProductDetailTabsProps {
  product: ProductDetailData
  stockSummary: StockSummary
}

export function ProductDetailTabs({ product, stockSummary }: ProductDetailTabsProps) {
  return (
    <Card>
      <Tabs defaultValue="information" className="w-full">
        <TabsList className="grid w-full grid-cols-3 bg-muted p-1 h-auto gap-1">
          <TabsTrigger 
            value="information" 
            className="flex items-center gap-1 sm:gap-2 py-2 sm:py-3 px-2 sm:px-4 data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs sm:text-sm"
          >
            <Package className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Product Information</span>
            <span className="sm:hidden">Info</span>
          </TabsTrigger>
          <TabsTrigger 
            value="pricing" 
            className="flex items-center gap-1 sm:gap-2 py-2 sm:py-3 px-2 sm:px-4 data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs sm:text-sm"
          >
            <DollarSign className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Pricing Overview</span>
            <span className="sm:hidden">Pricing</span>
          </TabsTrigger>
          <TabsTrigger 
            value="inventory" 
            className="flex items-center gap-1 sm:gap-2 py-2 sm:py-3 px-2 sm:px-4 data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs sm:text-sm"
          >
            <BarChart3 className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Inventory Overview</span>
            <span className="sm:hidden">Stock</span>
          </TabsTrigger>
        </TabsList>
        
        <div className="p-0">
          <TabsContent value="information" className="mt-0">
            <ProductInfo product={product} />
          </TabsContent>
          
          <TabsContent value="pricing" className="mt-0">
            <ProductPricing product={product} />
          </TabsContent>
          
          <TabsContent value="inventory" className="mt-0">
            <ProductStockOverview stockSummary={stockSummary} />
          </TabsContent>
        </div>
      </Tabs>
    </Card>
  )
}
