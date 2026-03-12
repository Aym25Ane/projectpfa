"use client"

import * as React from "react"
import Image from "next/image"
import { AlertTriangle, Check, Package, X } from "lucide-react"

import type { RestockCopy } from "../_lib/copy"
import type { ScannedOrderItem } from "../_lib/queries"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { DAMAGE_REASON_LABELS } from "../_lib/schemas"

// Damage reason type matching the schema enum
type DamageReason =
  | "BROKEN"
  | "TORN"
  | "STAINED"
  | "WATER_DAMAGE"
  | "MISSING_PARTS"
  | "WRONG_ITEM"
  | "USED"
  | "OTHER"

export type ItemCondition = "GOOD" | "DAMAGED" | "SPLIT"

export type ReturnItemState = {
  orderItemId: number
  productVariantAssignmentId: number
  quantity: number
  condition: ItemCondition
  restockedQuantity: number
  damagedQuantity: number
  damageReason: DamageReason | null
  damageNotes: string
}

interface ReturnItemRowProps {
  item: ScannedOrderItem
  state: ReturnItemState
  onChange: (state: ReturnItemState) => void
  copy: RestockCopy
}

export function ReturnItemRow({
  item,
  state,
  onChange,
  copy,
}: ReturnItemRowProps) {
  const handleConditionChange = (condition: ItemCondition) => {
    if (condition === "GOOD") {
      onChange({
        ...state,
        condition,
        restockedQuantity: item.quantity,
        damagedQuantity: 0,
        damageReason: null,
        damageNotes: "",
      })
    } else if (condition === "DAMAGED") {
      onChange({
        ...state,
        condition,
        restockedQuantity: 0,
        damagedQuantity: item.quantity,
        damageReason: null,
        damageNotes: "",
      })
    } else {
      // SPLIT - start with 50/50 or sensible default
      const half = Math.floor(item.quantity / 2)
      onChange({
        ...state,
        condition,
        restockedQuantity: item.quantity - half,
        damagedQuantity: half || 1,
        damageReason: null,
        damageNotes: "",
      })
    }
  }

  const handleSplitQuantityChange = (
    field: "restockedQuantity" | "damagedQuantity",
    value: number
  ) => {
    const clamped = Math.max(0, Math.min(item.quantity, value))
    const other = item.quantity - clamped

    if (field === "restockedQuantity") {
      onChange({
        ...state,
        restockedQuantity: clamped,
        damagedQuantity: other,
      })
    } else {
      onChange({
        ...state,
        damagedQuantity: clamped,
        restockedQuantity: other,
      })
    }
  }

  const needsDamageReason = state.damagedQuantity > 0

  return (
    <Card
      className={cn(
        "transition-all",
        state.condition === "GOOD" &&
          "border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20",
        state.condition === "DAMAGED" &&
          "border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20",
        state.condition === "SPLIT" &&
          "border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20"
      )}
    >
      <CardContent className="p-4">
        <div className="flex gap-4">
          {/* Product Image */}
          <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                alt={item.productName}
                fill
                className="object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Package className="h-8 w-8 text-muted-foreground" />
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="font-medium truncate">{item.productName}</h4>
                <p className="text-sm text-muted-foreground">
                  {item.variantName} &bull; {copy.itemRow.sku}: {item.sku}
                </p>
                <Badge variant="secondary" className="mt-1">
                  {copy.itemRow.quantity}: {item.quantity}
                </Badge>
              </div>

              {/* Condition Buttons */}
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant={state.condition === "GOOD" ? "default" : "outline"}
                  className={cn(
                    "gap-1.5",
                    state.condition === "GOOD" &&
                      "bg-green-600 hover:bg-green-700"
                  )}
                  onClick={() => handleConditionChange("GOOD")}
                >
                  <Check className="h-4 w-4" />
                  {copy.itemRow.conditionGood}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={
                    state.condition === "DAMAGED" ? "default" : "outline"
                  }
                  className={cn(
                    "gap-1.5",
                    state.condition === "DAMAGED" &&
                      "bg-red-600 hover:bg-red-700"
                  )}
                  onClick={() => handleConditionChange("DAMAGED")}
                >
                  <X className="h-4 w-4" />
                  {copy.itemRow.conditionDamaged}
                </Button>
                {item.quantity > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      state.condition === "SPLIT" ? "default" : "outline"
                    }
                    className={cn(
                      "gap-1.5",
                      state.condition === "SPLIT" &&
                        "bg-amber-600 hover:bg-amber-700"
                    )}
                    onClick={() => handleConditionChange("SPLIT")}
                  >
                    <AlertTriangle className="h-4 w-4" />
                    {copy.itemRow.conditionSplit}
                  </Button>
                )}
              </div>
            </div>

            {/* Split Quantity Controls */}
            {state.condition === "SPLIT" && (
              <div className="mt-4 flex gap-4">
                <div className="flex-1">
                  <Label className="text-xs text-green-700 dark:text-green-400">
                    {copy.itemRow.restockQuantity}
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={item.quantity}
                    value={state.restockedQuantity}
                    onChange={(e) =>
                      handleSplitQuantityChange(
                        "restockedQuantity",
                        parseInt(e.target.value) || 0
                      )
                    }
                    className="mt-1 h-9"
                  />
                </div>
                <div className="flex-1">
                  <Label className="text-xs text-red-700 dark:text-red-400">
                    {copy.itemRow.damagedQuantity}
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={item.quantity}
                    value={state.damagedQuantity}
                    onChange={(e) =>
                      handleSplitQuantityChange(
                        "damagedQuantity",
                        parseInt(e.target.value) || 0
                      )
                    }
                    className="mt-1 h-9"
                  />
                </div>
              </div>
            )}

            {/* Damage Reason (required if any damaged) */}
            {needsDamageReason && (
              <div className="mt-4 space-y-3 rounded-lg bg-red-100/50 dark:bg-red-950/30 p-3">
                <div>
                  <Label className="text-xs text-red-700 dark:text-red-400">
                    {copy.itemRow.damageReason} *
                  </Label>
                  <Select
                    value={state.damageReason || ""}
                    onValueChange={(value) =>
                      onChange({
                        ...state,
                        damageReason: value as DamageReason,
                      })
                    }
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue
                        placeholder={copy.itemRow.damageReasonPlaceholder}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(DAMAGE_REASON_LABELS).map(
                        ([key, label]) => (
                          <SelectItem key={key} value={key}>
                            {label}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs text-red-700 dark:text-red-400">
                    {copy.itemRow.damageNotes}
                  </Label>
                  <Textarea
                    value={state.damageNotes}
                    onChange={(e) =>
                      onChange({
                        ...state,
                        damageNotes: e.target.value,
                      })
                    }
                    placeholder={copy.itemRow.damageNotesPlaceholder}
                    className="mt-1 h-20 resize-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
