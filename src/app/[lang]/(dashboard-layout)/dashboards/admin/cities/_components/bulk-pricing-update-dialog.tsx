"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { BulkUpdateCityPricingSchema } from "../_lib/validations"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Icons } from "@/components/icons"
import { bulkUpdateCityPricing } from "../_lib/actions"
import { bulkUpdateCityPricingSchema } from "../_lib/validations"

interface BulkPricingUpdateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedCityIds: number[]
}

export function BulkPricingUpdateDialog({
  open,
  onOpenChange,
  selectedCityIds,
}: BulkPricingUpdateDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<BulkUpdateCityPricingSchema>({
    resolver: zodResolver(bulkUpdateCityPricingSchema),
    defaultValues: {
      cityIds: [],
      applyToAll: false,
      baseFee: 0,
      localFee: null,
      returnFee: 0,
      currency: "MAD",
    },
  })

  React.useEffect(() => {
    form.setValue("cityIds", selectedCityIds)
  }, [form, selectedCityIds])

  const applyToAll = form.watch("applyToAll")

  function onSubmit(input: BulkUpdateCityPricingSchema) {
    startTransition(async () => {
      const result = await bulkUpdateCityPricing({
        ...input,
        cityIds: selectedCityIds,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success(
        `Pricing updated for ${result.data?.updatedCities ?? 0} cities`
      )
      onOpenChange(false)
      form.reset({
        cityIds: selectedCityIds,
        applyToAll: false,
        baseFee: input.baseFee,
        localFee: input.localFee,
        returnFee: input.returnFee,
        currency: input.currency,
      })
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bulk pricing update</DialogTitle>
          <DialogDescription>
            Update city pricing for selected cities or apply the same pricing to
            all active cities.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="applyToAll"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-md border p-3">
                  <div>
                    <FormLabel>Apply to all active cities</FormLabel>
                    <p className="text-xs text-muted-foreground">
                      {applyToAll
                        ? "All active cities will be updated"
                        : `Updating ${selectedCityIds.length} selected cities`}
                    </p>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="baseFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Base fee</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      value={field.value}
                      onChange={(event) =>
                        field.onChange(Number(event.target.value))
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="localFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Local fee (optional)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      value={field.value ?? ""}
                      placeholder="Leave empty for none"
                      onChange={(event) => {
                        const next = event.target.value
                        field.onChange(next === "" ? null : Number(next))
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="returnFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Return fee</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      value={field.value}
                      onChange={(event) =>
                        field.onChange(Number(event.target.value))
                      }
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Currency</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="MAD" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && (
                  <Icons.spinner className="mr-2 size-4 animate-spin" />
                )}
                Apply pricing
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
