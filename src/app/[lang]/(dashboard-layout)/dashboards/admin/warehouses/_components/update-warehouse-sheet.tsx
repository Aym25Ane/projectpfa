"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { UpdateWarehouseSchema } from "../_lib/validations"
import type { WarehouseWithManager } from "../types"

import { updateWarehouseSchema } from "../_lib/validations"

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
import {
  Select,
  SelectContent,
  SelectGroup,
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
import { Icons } from "@/components/icons"
import { updateWarehouse } from "../_lib/actions"

interface UpdateWarehouseSheetProps
  extends React.ComponentPropsWithRef<typeof Sheet> {
  warehouse: WarehouseWithManager | null
}

export function UpdateWarehouseSheet({ warehouse, ...props }: UpdateWarehouseSheetProps) {
  const _router = useRouter()
  const [isUpdatePending, setIsUpdatePending] = React.useState(false)
  const [availableManagers, setAvailableManagers] = React.useState<
    { id: string; firstName: string; lastName: string; email: string }[]
  >([])
  
  const form = useForm<UpdateWarehouseSchema>({
    resolver: zodResolver(updateWarehouseSchema),
    defaultValues: {
      id: warehouse?.id ?? 0,
      name: warehouse?.name ?? "",
      address: warehouse?.address ?? "",
      city: warehouse?.city ?? "",
      managerId: warehouse?.managerId ?? "",
      isActive: warehouse?.isActive ?? true,
    },
  })

  React.useEffect(() => {
    const getAvailableManagers = async () => {
      try {
        // In a real app, you would fetch available managers from an API
        const response = await fetch('/api/warehouses/available-managers')
        if (response.ok) {
          const data = await response.json()
          setAvailableManagers(data)
        }
      } catch (error) {
        console.error('Failed to fetch available managers:', error)
      }
      
      if (warehouse) {
        form.reset({
          id: warehouse.id,
          name: warehouse.name ?? "",
          address: warehouse.address ?? "",
          city: warehouse.city ?? "",
          managerId: warehouse.managerId ?? "",
          isActive: warehouse.isActive ?? true,
        })
      }
    }
    void getAvailableManagers()
  }, [warehouse, form])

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
      <SheetContent className="flex flex-col gap-6 sm:max-w-xl">
        <SheetHeader className="text-left">
          <SheetTitle>Update Warehouse</SheetTitle>
          <SheetDescription>
            Update the warehouse details and save the changes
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
                  <FormLabel>Warehouse Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Main Warehouse" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address</FormLabel>
                  <FormControl>
                    <Input placeholder="123 Industrial Street" {...field} />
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
                    <Input placeholder="New York" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="managerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Manager</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value ?? undefined}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a manager" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectGroup>
                        {availableManagers.map((manager) => (
                          <SelectItem key={manager.id} value={manager.id}>
                            {manager.firstName} {manager.lastName} ({manager.email})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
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
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
