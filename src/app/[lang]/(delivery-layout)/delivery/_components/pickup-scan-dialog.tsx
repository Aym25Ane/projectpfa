"use client"

import * as React from "react"

import type { LocaleType } from "@/types"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useDeliveryDictionary } from "./delivery-i18n-provider"
import { BarcodeScannerClient } from "../scan/_components/barcode-scanner-client"

interface PickupScanDialogProps {
  locale: LocaleType
  open: boolean
  onOpenChange: (open: boolean) => void
  onPickedUp?: (deliveryId: string) => void | Promise<void>
  closeOnPickup?: boolean
}

export function PickupScanDialog({
  locale,
  open,
  onOpenChange,
  onPickedUp,
  closeOnPickup = true,
}: PickupScanDialogProps) {
  const t = useDeliveryDictionary()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-4 sm:p-6">
        <DialogHeader className="pb-1">
          <DialogTitle>{t.scan.title}</DialogTitle>
          <DialogDescription>{t.scan.description}</DialogDescription>
        </DialogHeader>
        <BarcodeScannerClient
          locale={locale}
          embedded
          redirectOnSuccess={false}
          onResolved={async (data) => {
            await onPickedUp?.(data.delivery.id)
            if (closeOnPickup) {
              onOpenChange(false)
            }
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
