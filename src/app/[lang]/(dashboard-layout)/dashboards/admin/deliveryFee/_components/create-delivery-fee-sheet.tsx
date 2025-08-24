"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { z } from "zod"
import type { Warehouse } from "@prisma/client"

import { createDeliveryFee } from "../_lib/actions"
import { createDeliveryFeeSchema } from "../_lib/validations"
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

  const form = useForm<CreateDeliveryFeeFormData>({
    resolver: zodResolver(createDeliveryFeeSchema),
    defaultValues: {
      reference: "",
      city: "",
      warehouseId: undefined,
      fee: 0,
      returnFee: 0,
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
      <SheetContent className="flex flex-col gap-6 sm:max-w-md">
        <SheetHeader className="text-left">
          <SheetTitle>Create delivery fee</SheetTitle>
          <SheetDescription>
            Add a new delivery fee for a city and warehouse combination
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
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
                    <Input
                      placeholder="REF-001"
                      {...field}
                    />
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
                    <Input
                      placeholder="Casablanca"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="warehouseId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Warehouse (Optional)</FormLabel>
                  <Select
                    value={field.value?.toString() ?? "none"}
                    onValueChange={(value) =>
                      field.onChange(value === "none" ? undefined : parseInt(value))
                    }
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select warehouse (optional)" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">No specific warehouse</SelectItem>
                      {warehouses.map((warehouse) => (
                        <SelectItem
                          key={warehouse.id}
                          value={warehouse.id.toString()}
                        >
                          {warehouse.name} ({warehouse.city})
                        </SelectItem>
                      ))}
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
                  <FormLabel>Delivery Fee ($)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="5.00"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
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
                  <FormLabel>Return Fee ($)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="3.00"
                      {...field}
                      onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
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
            <SheetFooter className="gap-2 pt-2 sm:space-x-0">
              <SheetClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </SheetClose>
              <Button disabled={isCreatePending}>
                {isCreatePending && (
                  <Loader2
                    className="mr-2 size-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Create
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
