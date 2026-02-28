"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { UpdateWarehouseSchema } from "../_lib/validations"
import type { WarehouseWithManagers } from "../types"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Icons } from "@/components/icons"
import { updateWarehouse } from "../_lib/actions"
import { updateWarehouseSchema } from "../_lib/validations"
import { UpdateWarehouseForm } from "./update-warehouse-form"

interface UpdateWarehouseSheetProps
  extends React.ComponentPropsWithRef<typeof Sheet> {
  warehouse: WarehouseWithManagers | null
}

export function UpdateWarehouseSheet({
  warehouse,
  ...props
}: UpdateWarehouseSheetProps) {
  const _router = useRouter()
  const [isUpdatePending, setIsUpdatePending] = React.useState(false)

  const form = useForm<UpdateWarehouseSchema>({
    resolver: zodResolver(updateWarehouseSchema),
    defaultValues: {
      id: warehouse?.id ?? 0,
      name: warehouse?.name ?? "",
      address: warehouse?.address ?? "",
      city: warehouse?.city ?? "",
      managerIds: warehouse?.managers?.map((m) => m.id) ?? [],
      isActive: warehouse?.isActive ?? true,
      isVisibleToSeller: warehouse?.isVisibleToSeller ?? true,
      deliveryCompanyId: warehouse?.deliveryCompany?.id ?? null,
    },
  })

  React.useEffect(() => {
    if (warehouse) {
      form.reset({
        id: warehouse.id,
        name: warehouse.name ?? "",
        address: warehouse.address ?? "",
        city: warehouse.city ?? "",
        managerIds: warehouse.managers?.map((m) => m.id) ?? [],
        isActive: warehouse.isActive ?? true,
        isVisibleToSeller: warehouse.isVisibleToSeller ?? true,
        deliveryCompanyId: warehouse.deliveryCompany?.id ?? null,
      })
    }
  }, [warehouse, form])

  //TODO: This must use a async await not a promise .
  function onSubmit(input: UpdateWarehouseSchema) {
    setIsUpdatePending(true)

    // Set a timeout to force refresh if the action takes too long
    const timeoutId = setTimeout(() => {
      console.warn("Update taking too long, forcing refresh")
      window.location.reload()
    }, 10000) // 10 seconds max

    updateWarehouse(input)
      .then((result) => {
        clearTimeout(timeoutId)

        if (result.error) {
          toast.error(result.error)
          setIsUpdatePending(false)
          return
        }

        // Close sheet first
        props.onOpenChange?.(false)

        // Show success message
        toast.success("Warehouse updated successfully")
        setIsUpdatePending(false)
      })
      .catch((error) => {
        clearTimeout(timeoutId)
        toast.error("An error occurred while updating the warehouse")
        console.error("Update error:", error)
        setIsUpdatePending(false)
      })
  }

  return (
    <Sheet {...props}>
      <SheetContent
        className="flex flex-col gap-6 sm:max-w-lg"
        onInteractOutside={(e) => {
          // Prevent sheet from closing when clicking on popover content
          const target = e.target as HTMLElement
          if (target.closest("[data-radix-popper-content-wrapper]")) {
            e.preventDefault()
          }
        }}
      >
        <SheetHeader className="text-left">
          <SheetTitle>Update Warehouse</SheetTitle>
          <SheetDescription>
            Update the warehouse details and save the changes
          </SheetDescription>
        </SheetHeader>
        <UpdateWarehouseForm
          form={form}
          onSubmit={onSubmit}
          warehouseId={warehouse?.id ?? 0}
        >
          <div className="flex flex-row items-start space-x-3 space-y-0">
            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Active</FormLabel>
                  </div>
                </FormItem>
              )}
            />
          </div>
          <div className="flex flex-row items-start space-x-3 space-y-0">
            <FormField
              control={form.control}
              name="isVisibleToSeller"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(Boolean(checked))
                      }
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Visible on seller dashboard</FormLabel>
                  </div>
                </FormItem>
              )}
            />
          </div>
          <SheetFooter className="gap-2 pt-2 sm:space-x-0">
            <SheetClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </SheetClose>
            <Button disabled={isUpdatePending}>
              {isUpdatePending && (
                <Icons.spinner
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              Save
            </Button>
          </SheetFooter>
        </UpdateWarehouseForm>
      </SheetContent>
    </Sheet>
  )
}
