"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, PackageCheck } from "lucide-react"

import type { RestockCopy } from "../_lib/copy"
import type { ScannedOrderData } from "../_lib/queries"

import { Button } from "@/components/ui/button"
import { Shell } from "@/components/shell"
import { ScannedOrderDisplay } from "./scanned-order-display"
import { TrackingScanner } from "./tracking-scanner"

interface RestockPageClientProps {
  copy: RestockCopy
  backHref: string
  scopeWarehouseId?: number
  headerIcon?: React.ReactNode
}

export function RestockPageClient({
  copy,
  backHref,
  scopeWarehouseId,
  headerIcon,
}: RestockPageClientProps) {
  const [scannedOrder, setScannedOrder] =
    React.useState<ScannedOrderData | null>(null)

  return (
    <Shell className="gap-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href={backHref} aria-label={copy.backAriaLabel}>
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              {headerIcon ?? <PackageCheck className="h-6 w-6" />}
              {copy.pageTitle}
            </h1>
            <p className="text-muted-foreground">{copy.pageDescription}</p>
          </div>
        </div>
      </div>

      {scannedOrder ? (
        <ScannedOrderDisplay
          order={scannedOrder}
          onBack={() => setScannedOrder(null)}
          onProcessed={() => setScannedOrder(null)}
          scopeWarehouseId={scopeWarehouseId}
          copy={copy}
        />
      ) : (
        <div className="space-y-6">
          <TrackingScanner
            onScanSuccess={setScannedOrder}
            disabled={false}
            scopeWarehouseId={scopeWarehouseId}
            copy={copy}
          />

          <div className="rounded-lg border border-dashed p-6 text-center">
            <PackageCheck className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 font-semibold">{copy.readyTitle}</h3>
            <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
              {copy.readyDescription}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span>{copy.legendGood}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-red-500" />
                <span>{copy.legendDamaged}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-amber-500" />
                <span>{copy.legendSplit}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Shell>
  )
}
