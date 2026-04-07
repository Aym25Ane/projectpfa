"use client"

import { useState } from "react"
import { Check, ClipboardCopy, MessageCircleMore } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

interface WhatsAppStockConsultBannerProps {
  inboundKey: string
}

export function WhatsAppStockConsultBanner({
  inboundKey,
}: WhatsAppStockConsultBannerProps) {
  const [isCopied, setIsCopied] = useState(false)

  const normalizedPhone = inboundKey.replace(/\D/g, "")
  const canOpenWhatsApp = normalizedPhone.length >= 8
  const stockMessage = encodeURIComponent(
    `Hello, I would like to consult stock availability. Assigned key: ${inboundKey}`
  )
  const whatsappUrl = `https://wa.me/${normalizedPhone}?text=${stockMessage}`

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inboundKey)
      setIsCopied(true)
      window.setTimeout(() => setIsCopied(false), 1200)
    } catch {
      setIsCopied(false)
    }
  }

  return (
    <Card className="border-emerald-500/30 bg-emerald-500/5">
      <CardContent className="p-3 sm:p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex items-center gap-2.5">
            <div className="rounded-full bg-emerald-500/10 p-1.5">
              <MessageCircleMore className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold leading-none">
                  WhatsApp stock consultation enabled
                </p>
                <Badge
                  variant="secondary"
                  className="hidden text-[10px] sm:inline-flex"
                >
                  Assigned
                </Badge>
              </div>
              <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                {inboundKey}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              onClick={handleCopy}
            >
              {isCopied ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5" />
                  Copied
                </>
              ) : (
                <>
                  <ClipboardCopy className="mr-1.5 h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </Button>

            {canOpenWhatsApp ? (
              <Button
                asChild
                size="sm"
                className="h-8 bg-emerald-600 hover:bg-emerald-700"
              >
                <a href={whatsappUrl} target="_blank" rel="noreferrer">
                  Open WhatsApp
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
