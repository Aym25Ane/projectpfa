"use client"

import * as React from "react"
import { formatDistanceToNow } from "date-fns"
import { Loader2, Package, Phone, Search, Users } from "lucide-react"

import type { POSCartHoldWithItems } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

interface CartHoldDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  holds: POSCartHoldWithItems[]
  isLoading: boolean
  onResume: (holdId: string) => void
  onCancel: (holdId: string) => void
}

export function CartHoldDrawer({
  open,
  onOpenChange,
  holds,
  isLoading,
  onResume,
  onCancel,
}: CartHoldDrawerProps) {
  const [query, setQuery] = React.useState("")

  const filteredHolds = React.useMemo(() => {
    if (!query.trim()) {
      return holds
    }

    const normalized = query.toLowerCase()

    return holds.filter((hold) => {
      return (
        hold.holdNumber.toLowerCase().includes(normalized) ||
        (hold.customerName?.toLowerCase().includes(normalized) ?? false) ||
        (hold.customerPhone?.toLowerCase().includes(normalized) ?? false)
      )
    })
  }, [holds, query])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full max-w-md">
        <SheetHeader>
          <SheetTitle>Waiting customers</SheetTitle>
          <SheetDescription>
            Restore or release carts being held for customers.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by customer or hold ID"
              className="pl-9"
            />
          </div>

          <ScrollArea className="h-[70vh] pr-3">
            {isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading
                waiting list
              </div>
            ) : filteredHolds.length === 0 ? (
              <div className="text-center text-muted-foreground py-10 text-sm">
                No holds found. Create one from the cart sidebar.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredHolds.map((hold) => {
                  const quantity = hold.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                  )
                  const total = hold.items.reduce(
                    (sum, item) => sum + item.unitPrice * item.quantity,
                    0
                  )

                  return (
                    <Card key={hold.id} className="shadow-sm">
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold">
                              {hold.holdNumber}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(hold.createdAt), {
                                addSuffix: true,
                              })}
                            </p>
                          </div>
                          <Badge>{hold.status.toLowerCase()}</Badge>
                        </div>

                        <div className="grid gap-2 text-sm">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Users className="h-4 w-4" />
                            {hold.customerName ?? "Walk-in customer"}
                          </div>
                          {hold.customerPhone && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Phone className="h-4 w-4" />
                              {hold.customerPhone}
                            </div>
                          )}
                          {hold.notes && (
                            <p className="text-xs text-muted-foreground italic">
                              “{hold.notes}”
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between rounded-md bg-muted/60 p-2 text-xs">
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Package className="h-3.5 w-3.5" /> {quantity} pcs
                          </span>
                          <span className="font-semibold">
                            {total.toFixed(2)} MAD
                          </span>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            className="flex-1"
                            onClick={() => onResume(hold.id)}
                            disabled={isLoading}
                          >
                            Restore cart
                          </Button>
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() => onCancel(hold.id)}
                            disabled={isLoading}
                          >
                            Cancel hold
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </ScrollArea>
        </div>
      </SheetContent>
    </Sheet>
  )
}
