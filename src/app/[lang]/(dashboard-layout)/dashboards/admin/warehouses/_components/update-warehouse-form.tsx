"use client"

import { useEffect, useState } from "react"

import type * as React from "react"
import type { UseFormReturn } from "react-hook-form"
import type { UpdateWarehouseSchema } from "../_lib/validations"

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
import { getAvailableManagersForWarehouse } from "../_lib/queries"

interface UpdateWarehouseFormProps
  extends Omit<React.ComponentPropsWithRef<"form">, "onSubmit"> {
  children: React.ReactNode
  form: UseFormReturn<UpdateWarehouseSchema>
  onSubmit: (data: UpdateWarehouseSchema) => void
  warehouseId: number
}

export function UpdateWarehouseForm({
  form,
  onSubmit,
  children,
  warehouseId,
}: UpdateWarehouseFormProps) {
  const [availableManagers, setAvailableManagers] = useState<
    {
      id: string
      firstName: string
      lastName: string
      email: string
      managedWarehouseId: number | null
    }[]
  >([])

  useEffect(() => {
    const fetchAvailableManagers = async () => {
      try {
        const managers = await getAvailableManagersForWarehouse(warehouseId)
        setAvailableManagers(managers)
      } catch (error) {
        console.error("Failed to fetch available managers:", error)
      }
    }

    void fetchAvailableManagers()
  }, [warehouseId])

  const managerOptions = availableManagers.map((manager) => ({
    value: manager.id,
    label: `${manager.firstName} ${manager.lastName}`,
    description: manager.email,
  }))

  return (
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
          name="managerIds"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Managers</FormLabel>
              <FormControl>
                <MultiSelect
                  options={managerOptions}
                  onChange={field.onChange}
                  selected={field.value ?? []}
                  placeholder="Select managers"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {children}
      </form>
    </Form>
  )
}
