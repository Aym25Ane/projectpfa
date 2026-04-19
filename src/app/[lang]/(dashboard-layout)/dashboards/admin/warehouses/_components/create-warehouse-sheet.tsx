"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { CreateWarehouseSchema } from "../_lib/validations"

import { Button } from "@/components/ui/button"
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
import { createWarehouse } from "../_lib/actions"
import { createWarehouseSchema } from "../_lib/validations"
import { CreateWarehouseForm } from "./create-warehouse-form"

interface CreateWarehouseSheetProps extends React.ComponentPropsWithRef<
  typeof Sheet
> {}

export function CreateWarehouseSheet({ ...props }: CreateWarehouseSheetProps) {
  const [isCreatePending, startCreateTransition] = React.useTransition()

  const form = useForm<CreateWarehouseSchema>({
    resolver: zodResolver(createWarehouseSchema),
    defaultValues: {
      name: "",
      address: "",
      city: "",
      managerIds: [],
      isVisibleToSeller: true,
      routingPriority: 0,
    },
  })

  function onSubmit(input: CreateWarehouseSchema) {
    startCreateTransition(async () => {
      const result = await createWarehouse(input)

      if (result.error) {
        toast.error(result.error)
        return
      }

      props.onOpenChange?.(false)
      form.reset()
      toast.success("Warehouse created successfully")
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
          <SheetTitle>Create Warehouse</SheetTitle>
          <SheetDescription>Add a new warehouse to the system</SheetDescription>
        </SheetHeader>
        <CreateWarehouseForm form={form} onSubmit={onSubmit}>
          <SheetFooter className="gap-2 pt-2 sm:space-x-0">
            <SheetClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </SheetClose>
            <Button disabled={isCreatePending}>
              {isCreatePending && (
                <Icons.spinner
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              Create Warehouse
            </Button>
          </SheetFooter>
        </CreateWarehouseForm>
      </SheetContent>
    </Sheet>
  )
}
