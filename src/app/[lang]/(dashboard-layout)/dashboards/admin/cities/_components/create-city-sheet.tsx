"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { Warehouse } from "@prisma/client"
import type { CreateCitySchema } from "../_lib/validations"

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
import { createCity } from "../_lib/actions"
import { createCitySchema } from "../_lib/validations"

interface CreateCitySheetProps extends React.ComponentPropsWithRef<
  typeof Sheet
> {
  warehouses: Pick<
    Warehouse,
    "id" | "name" | "city" | "isSystem" | "systemType"
  >[]
}

export function CreateCitySheet({
  warehouses,
  ...props
}: CreateCitySheetProps) {
  const [isPending, startTransition] = React.useTransition()

  const normalizedWarehouseOptions = React.useMemo(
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

  const form = useForm<CreateCitySchema>({
    resolver: zodResolver(createCitySchema),
    defaultValues: {
      name: "",
      isActive: true,
      baseFee: 0,
      localFee: null,
      returnFee: 0,
      currency: "MAD",
      linkedWarehouseIds: [],
    },
  })

  function onSubmit(input: CreateCitySchema) {
    startTransition(async () => {
      const result = await createCity(input)

      if (result.error) {
        toast.error(result.error)
        return
      }

      props.onOpenChange?.(false)
      form.reset()
      toast.success("City created successfully")
    })
  }

  return (
    <Sheet {...props}>
      <SheetContent className="flex flex-col gap-6 sm:max-w-lg">
        <SheetHeader className="text-left">
          <SheetTitle>Create City</SheetTitle>
          <SheetDescription>
            Add a canonical city used by routing and delivery
          </SheetDescription>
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
                      options={normalizedWarehouseOptions}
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
                Create City
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
