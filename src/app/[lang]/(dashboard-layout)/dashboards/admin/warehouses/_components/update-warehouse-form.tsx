"use client"

import { useEffect, useState } from "react"
import { Truck, Users, X } from "lucide-react"

import type * as React from "react"
import type { UseFormReturn } from "react-hook-form"
import type { UpdateWarehouseSchema } from "../_lib/validations"

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { MultiSelect } from "@/components/ui/multi-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getDeliveryCompaniesForSelect } from "../_lib/actions"
import { getAvailableManagersForWarehouse } from "../_lib/queries"

interface DeliveryCompanyOption {
  id: number
  name: string
  code: string
  isInternal: boolean
  _count: {
    deliveryFees: number
  }
}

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
  const [deliveryCompanies, setDeliveryCompanies] = useState<
    DeliveryCompanyOption[]
  >([])

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [managers, companiesResult] = await Promise.all([
          getAvailableManagersForWarehouse(warehouseId),
          getDeliveryCompaniesForSelect(),
        ])
        setAvailableManagers(managers)
        if (companiesResult.data) {
          setDeliveryCompanies(companiesResult.data)
        }
      } catch (error) {
        console.error("Failed to fetch data:", error)
      }
    }

    void fetchData()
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

        <FormField
          control={form.control}
          name="deliveryCompanyId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Delivery Company</FormLabel>
              <Select
                value={field.value?.toString() ?? ""}
                onValueChange={(value) =>
                  field.onChange(
                    value === "__none__" || !value ? null : parseInt(value, 10)
                  )
                }
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select delivery company (optional)">
                      {field.value &&
                        deliveryCompanies.find((c) => c.id === field.value) && (
                          <span className="flex items-center gap-2">
                            <Truck className="h-4 w-4" />
                            {
                              deliveryCompanies.find(
                                (c) => c.id === field.value
                              )?.name
                            }
                          </span>
                        )}
                    </SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="__none__">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <X className="h-4 w-4" />
                      No delivery company
                    </span>
                  </SelectItem>
                  {deliveryCompanies.map((company) => (
                    <SelectItem key={company.id} value={company.id.toString()}>
                      <div className="flex items-center gap-2">
                        {company.isInternal ? (
                          <Users className="h-4 w-4 text-green-600" />
                        ) : (
                          <Truck className="h-4 w-4 text-muted-foreground" />
                        )}
                        <span>{company.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({company.code}) • {company._count.deliveryFees}{" "}
                          cities
                        </span>
                        {company.isInternal && (
                          <span className="text-xs font-medium text-green-600">
                            [Internal]
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                The delivery company determines which cities are available for
                order delivery
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {children}
      </form>
    </Form>
  )
}
