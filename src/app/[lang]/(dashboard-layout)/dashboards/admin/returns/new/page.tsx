"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"

import type { ReturnItem } from "./types"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ManualPurchaseSelector } from "./_components/manual-purchase-selector"
import { QRScannerInput } from "./_components/qr-scanner-input"
import { ReturnCart } from "./_components/return-cart"
import { Shell } from "@/components/shell"
import { processReturn } from "./_lib/actions"

export default function NewReturnPage() {
  const params = useParams()
  const router = useRouter()
  const lang = typeof params.lang === "string" ? params.lang : "en"
  const [returnItems, setReturnItems] = React.useState<ReturnItem[]>([])
  const [notes, setNotes] = React.useState("")
  const [isProcessing, setIsProcessing] = React.useState(false)

  const handleItemScanned = React.useCallback((item: ReturnItem) => {
    setReturnItems((prev) => {
      const existing = prev.find(
        (i) => i.productVariantAssignmentId === item.productVariantAssignmentId
      )
      if (existing) {
        return prev.map((i) =>
          i.productVariantAssignmentId === item.productVariantAssignmentId
            ? {
                ...i,
                quantity: Math.min(i.availableQuantity, i.quantity + 1),
                totalPrice:
                  Math.min(i.availableQuantity, i.quantity + 1) * i.unitPrice,
              }
            : i
        )
      }
      return [...prev, item]
    })
  }, [])

  const handleItemSelected = React.useCallback((item: ReturnItem) => {
    setReturnItems((prev) => {
      const existing = prev.find(
        (i) => i.productVariantAssignmentId === item.productVariantAssignmentId
      )
      if (existing) {
        toast.info("Item already in return cart")
        return prev
      }
      return [...prev, item]
    })
    toast.success(`Added ${item.productName} to return cart`)
  }, [])

  const handleUpdateQuantity = React.useCallback(
    (assignmentId: number, quantity: number) => {
      setReturnItems((prev) =>
        prev.map((item) =>
          item.productVariantAssignmentId === assignmentId
            ? {
                ...item,
                quantity,
                totalPrice: quantity * item.unitPrice,
              }
            : item
        )
      )
    },
    []
  )

  const handleUpdateReason = React.useCallback(
    (assignmentId: number, reason: string) => {
      setReturnItems((prev) =>
        prev.map((item) =>
          item.productVariantAssignmentId === assignmentId
            ? { ...item, reason }
            : item
        )
      )
    },
    []
  )

  const handleRemoveItem = React.useCallback((assignmentId: number) => {
    setReturnItems((prev) =>
      prev.filter((item) => item.productVariantAssignmentId !== assignmentId)
    )
    toast.success("Item removed from return cart")
  }, [])

  const handleProcessReturn = React.useCallback(async () => {
    if (returnItems.length === 0) {
      toast.error("No items to return")
      return
    }

    setIsProcessing(true)
    try {
      const returnData = {
        items: returnItems.map((item) => ({
          productVariantAssignmentId: item.productVariantAssignmentId,
          quantity: item.quantity,
          reason: item.reason,
        })),
        notes,
      }

      const result = await processReturn(returnData)

      if (result.success && result.batchId) {
        toast.success("Return processed successfully!")
        router.push(`/${lang}/dashboards/admin/returns/${result.batchId}`)
      } else {
        toast.error(result.error || "Failed to process return")
      }
    } catch (error) {
      console.error("Error processing return:", error)
      toast.error(
        error instanceof Error ? error.message : "Failed to process return"
      )
    } finally {
      setIsProcessing(false)
    }
  }, [lang, notes, returnItems, router])

  return (
    <Shell className="gap-6">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left Column - Input Methods with Tabs (spans 3 columns) */}
        <div className="lg:col-span-3">
          <Tabs defaultValue="scanner" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="scanner">QR Scanner</TabsTrigger>
              <TabsTrigger value="manual">Manual Selection</TabsTrigger>
            </TabsList>

            <TabsContent value="scanner" className="mt-6">
              <QRScannerInput
                onItemScanned={handleItemScanned}
                cart={returnItems}
              />
            </TabsContent>

            <TabsContent value="manual" className="mt-6">
              <ManualPurchaseSelector
                onItemSelected={handleItemSelected}
                cart={returnItems}
              />
            </TabsContent>
          </Tabs>
        </div>

        {/* Right Column - Return Cart (spans 2 columns) */}
        <div className="lg:col-span-2">
          <div className="sticky top-6">
            <ReturnCart
              items={returnItems}
              onUpdateQuantity={handleUpdateQuantity}
              onUpdateReason={handleUpdateReason}
              onRemoveItem={handleRemoveItem}
              notes={notes}
              onNotesChange={setNotes}
              onProcessReturn={handleProcessReturn}
              isProcessing={isProcessing}
            />
          </div>
        </div>
      </div>
    </Shell>
  )
}
