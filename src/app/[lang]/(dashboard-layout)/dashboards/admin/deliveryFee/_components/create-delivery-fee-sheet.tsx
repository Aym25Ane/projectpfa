"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Loader2, X } from "lucide-react"

import type { Warehouse } from "@prisma/client"
import type { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { MultiSelect } from "@/components/ui/multi-select"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { createDeliveryFee } from "../_lib/actions"
import { createDeliveryFeeSchema } from "../_lib/validations"

interface CreateDeliveryFeeSheetProps
  extends React.ComponentPropsWithRef<typeof Sheet> {
  warehouses: Warehouse[]
}

type CreateDeliveryFeeFormData = z.infer<typeof createDeliveryFeeSchema>

export function CreateDeliveryFeeSheet({
  warehouses,
  onOpenChange,
  ...props
}: CreateDeliveryFeeSheetProps) {
  const [isCreatePending, setIsCreatePending] = React.useState(false)

  const warehouseOptions = React.useMemo(
    () =>
      warehouses.map((warehouse) => ({
        label: `${warehouse.name} (${warehouse.city})`,
        value: warehouse.id.toString(),
      })),
    [warehouses]
  )

  const form = useForm<CreateDeliveryFeeFormData>({
    resolver: zodResolver(createDeliveryFeeSchema),
    defaultValues: {
      reference: "",
      city: "",
      warehouseIds: [],
      fee: 0,
      localFee: undefined,
      returnFee: 0,
      deliveryType: "INTER_CITY",
      isDefault: false,
    },
  })

  async function onSubmit(input: CreateDeliveryFeeFormData) {
    setIsCreatePending(true)

    const { data, error } = await createDeliveryFee(input)

    if (error) {
      toast.error(error)
      setIsCreatePending(false)
      return
    }

    if (data) {
      toast.success("Delivery fee created successfully")
      form.reset()
      onOpenChange?.(false)
    }

    setIsCreatePending(false)
  }

  return (
    <Sheet onOpenChange={onOpenChange} {...props}>
      <SheetContent className="flex flex-col gap-6 w-full sm:max-w-lg lg:max-w-xl">
        <SheetHeader className="text-left">
          <div className="flex items-center justify-between">
            <SheetTitle>Create delivery fee</SheetTitle>
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-full"
              >
                <X className="size-4" />
                <span className="sr-only">Close</span>
              </Button>
            </SheetClose>
          </div>
          <SheetDescription>
            Add a new delivery fee for a city and warehouse combination
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="flex-1 pr-6">
          <Form {...form}>
            <form
              id="create-delivery-fee-form"
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-4"
            >
              <FormField
                control={form.control}
                name="reference"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reference</FormLabel>
                    <FormControl>
                      <Input placeholder="REF-001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input placeholder="Casablanca" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="warehouseIds"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Warehouses (Optional)</FormLabel>
                    <FormControl>
                      <MultiSelect
                        options={warehouseOptions}
                        selected={field.value?.map(String) ?? []}
                        onChange={(values) =>
                          field.onChange(values.map((v) => parseInt(v)))
                        }
                        placeholder="Select warehouses for local fee..."
                      />
                    </FormControl>
                    <div className="text-sm text-muted-foreground">
                      Link warehouses to apply local delivery fee when shipping
                      from these warehouses
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="deliveryType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select delivery type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="LOCAL">Local (Same City)</SelectItem>
                        <SelectItem value="INTER_CITY">Inter-City</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="fee"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Inter-City Delivery Fee ($)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="40.00"
                        {...field}
                        onChange={(e) =>
                          field.onChange(parseFloat(e.target.value) || 0)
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
                    <FormLabel>Local Delivery Fee ($) - Optional</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="15.00"
                        {...field}
                        value={field.value || ""}
                        onChange={(e) =>
                          field.onChange(
                            e.target.value ? parseFloat(e.target.value) : null
                          )
                        }
                      />
                    </FormControl>
                    <div className="text-sm text-muted-foreground">
                      Special price for same-city deliveries (warehouse city =
                      delivery city)
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="returnFee"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Return Fee ($)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="3.00"
                        {...field}
                        onChange={(e) =>
                          field.onChange(parseFloat(e.target.value) || 0)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isDefault"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                    <div className="space-y-0.5">
                      <FormLabel>Default Fee</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Use as default for inter-city deliveries
                      </div>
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
            </form>
          </Form>
        </ScrollArea>
        <SheetFooter className="gap-2 pt-2 sm:space-x-0">
          <SheetClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </SheetClose>
          <Button
            disabled={isCreatePending}
            type="submit"
            form="create-delivery-fee-form"
          >
            {isCreatePending && (
              <Loader2
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            Create
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
