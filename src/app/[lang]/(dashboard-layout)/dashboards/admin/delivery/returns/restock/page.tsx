"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, PackageCheck } from "lucide-react"

import type { ScannedOrderData } from "./_lib/queries"

import { Button } from "@/components/ui/button"
import { ScannedOrderDisplay } from "./_components/scanned-order-display"
import { TrackingScanner } from "./_components/tracking-scanner"
import { Shell } from "@/components/shell"

export default function RestockPage() {
  const [scannedOrder, setScannedOrder] =
    React.useState<ScannedOrderData | null>(null)

  const handleScanSuccess = (data: ScannedOrderData) => {
    setScannedOrder(data)
  }

  const handleBack = () => {
    setScannedOrder(null)
  }

  const handleProcessed = () => {
    setScannedOrder(null)
  }

  return (
    <Shell className="gap-6 max-w-4xl">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="../returns">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <PackageCheck className="h-6 w-6" />
              Restock Returns
            </h1>
            <p className="text-muted-foreground">
              Scan returned orders and process items for restocking
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      {scannedOrder ? (
        <ScannedOrderDisplay
          order={scannedOrder}
          onBack={handleBack}
          onProcessed={handleProcessed}
        />
      ) : (
        <div className="space-y-6">
          {/* Scanner */}
          <TrackingScanner onScanSuccess={handleScanSuccess} disabled={false} />

          {/* Instructions */}
          <div className="rounded-lg border border-dashed p-6 text-center">
            <PackageCheck className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 font-semibold">Ready to Process Returns</h3>
            <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
              Scan the delivery tracking number on the returned package to view
              the order items and process them for restocking. Damaged items can
              be marked separately.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span>Good items → Restocked</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-red-500" />
                <span>Damaged items → Recorded</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-amber-500" />
                <span>Split → Partial restock</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Shell>
  )
}
