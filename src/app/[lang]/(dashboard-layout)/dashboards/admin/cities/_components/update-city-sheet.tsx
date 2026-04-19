"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { Warehouse } from "@prisma/client"
import type { UpdateCitySchema } from "../_lib/validations"
import type { CityWithRelations } from "../types"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Icons } from "@/components/icons"
import { updateCity } from "../_lib/actions"
import { updateCitySchema } from "../_lib/validations"

interface UpdateCitySheetProps extends React.ComponentPropsWithRef<
  typeof Sheet
> {
  city: CityWithRelations | null
  warehouses: Pick<
    Warehouse,
    "id" | "name" | "city" | "isSystem" | "systemType"
  >[]
}

export function UpdateCitySheet({
  city,
  warehouses,
  ...props
}: UpdateCitySheetProps) {
  const [isPending, startTransition] = React.useTransition()

  const warehouseOptions = React.useMemo(
    () =>
      warehouses.map((warehouse) => ({
        label: `${warehouse.name} (${warehouse.city})`,
        description: `#${warehouse.id}`,
        badge: warehouse.isSystem
          ? (warehouse.systemType ?? "SYSTEM")
          : "REGULAR",
        value: warehouse.id.toString(),
      })),
    [warehouses]
  )

  const form = useForm<UpdateCitySchema>({
    resolver: zodResolver(updateCitySchema),
    defaultValues: {
      id: city?.id ?? 0,
      name: city?.name ?? "",
      isActive: city?.isActive ?? true,
      baseFee: city?.pricingPolicies[0]?.baseFee ?? 0,
      localFee: city?.pricingPolicies[0]?.localFee ?? null,
      returnFee: city?.pricingPolicies[0]?.returnFee ?? 0,
      currency: city?.pricingPolicies[0]?.currency ?? "MAD",
      linkedWarehouseIds:
        city?.warehousePricingOverrides.map(
          (override) => override.warehouseId
        ) ?? [],
    },
  })

  React.useEffect(() => {
    if (!city) return

    form.reset({
      id: city.id,
      name: city.name,
      isActive: city.isActive,
      baseFee: city.pricingPolicies[0]?.baseFee ?? 0,
      localFee: city.pricingPolicies[0]?.localFee ?? null,
      returnFee: city.pricingPolicies[0]?.returnFee ?? 0,
      currency: city.pricingPolicies[0]?.currency ?? "MAD",
      linkedWarehouseIds: city.warehousePricingOverrides.map(
        (override) => override.warehouseId
      ),
    })
  }, [city, form])

  function onSubmit(input: UpdateCitySchema) {
    startTransition(async () => {
      const result = await updateCity(input)

      if (result.error) {
        toast.error(result.error)
        return
      }

      props.onOpenChange?.(false)
      toast.success("City updated successfully")
    })
  }

  return (
    <Sheet {...props}>
      <SheetContent className="flex flex-col gap-6 sm:max-w-lg">
        <SheetHeader className="text-left">
          <SheetTitle>Update City</SheetTitle>
          <SheetDescription>Update canonical city information</SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>City Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Casablanca" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-3">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(Boolean(checked))
                      }
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Active</FormLabel>
                  </div>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="baseFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Base Fee</FormLabel>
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
                  <FormLabel>Local Fee (optional)</FormLabel>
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
                  <FormLabel>Return Fee</FormLabel>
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

            <FormField
              control={form.control}
              name="linkedWarehouseIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Linked Warehouses (Local Links)</FormLabel>
                  <FormControl>
                    <MultiSelect
                      options={warehouseOptions}
                      selected={field.value.map(String)}
                      onChange={(values) =>
                        field.onChange(values.map((value) => Number(value)))
                      }
                      placeholder="Select warehouses"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => props.onOpenChange?.(false)}
              >
                Cancel
              </Button>
              <Button disabled={isPending}>
                {isPending && (
                  <Icons.spinner
                    className="mr-2 size-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Save
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
