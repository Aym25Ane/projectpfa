"use client"

import * as React from "react"
import { toast } from "sonner"
import { Copy } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useDeliveryDictionary } from "./delivery-i18n-provider"

interface PickupCodeChipProps {
  value: string
}

export function PickupCodeChip({ value }: PickupCodeChipProps) {
  const t = useDeliveryDictionary()

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t.toasts.codeCopied)
    } catch (_error) {
      toast.error(t.toasts.copyFailed)
    }
  }

  return (
    <div
      className="inline-flex max-w-full items-center gap-1 rounded-md border bg-background px-2 py-1 text-xs"
      title={value}
    >
      <span className="font-mono text-[11px] font-medium leading-tight">
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-5 w-5 shrink-0"
        onClick={handleCopy}
        aria-label={t.common.copyCode}
      >
        <Copy className="h-3 w-3" />
      </Button>
    </div>
  )
}
