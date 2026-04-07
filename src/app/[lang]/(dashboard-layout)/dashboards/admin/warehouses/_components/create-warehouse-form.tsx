"use client"

import { useEffect, useState } from "react"
import { Truck } from "lucide-react"

import type * as React from "react"
import type { UseFormReturn } from "react-hook-form"
import type { CreateWarehouseSchema } from "../_lib/validations"

import { Checkbox } from "@/components/ui/checkbox"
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
import { getAvailableManagers } from "../_lib/queries"

interface DeliveryCompanyOption {
  id: number
  name: string
  code: string
  _count: {
    deliveryFees: number
  }
}

interface CreateWarehouseFormProps
  extends Omit<React.ComponentPropsWithRef<"form">, "onSubmit"> {
  children: React.ReactNode
  form: UseFormReturn<CreateWarehouseSchema>
  onSubmit: (data: CreateWarehouseSchema) => void
}

export function CreateWarehouseForm({
  form,
  onSubmit,
  children,
}: CreateWarehouseFormProps) {
  const [availableManagers, setAvailableManagers] = useState<
    { id: string; firstName: string; lastName: string; email: string }[]
  >([])
  const [deliveryCompanies, setDeliveryCompanies] = useState<
    DeliveryCompanyOption[]
  >([])

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [managers, companiesResult] = await Promise.all([
          getAvailableManagers(),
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
  }, [])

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
                  field.onChange(value ? parseInt(value, 10) : null)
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
                  {deliveryCompanies.map((company) => (
                    <SelectItem key={company.id} value={company.id.toString()}>
                      <div className="flex items-center gap-2">
                        <Truck className="h-4 w-4 text-muted-foreground" />
                        <span>{company.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({company.code}) - {company._count.deliveryFees}{" "}
                          cities
                        </span>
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

        <FormField
          control={form.control}
          name="isVisibleToSeller"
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
                <FormLabel>Visible on seller dashboard</FormLabel>
                <FormDescription>
                  Disable this to hide this warehouse from seller dashboards
                  while keeping it active for admin and warehouse teams.
                </FormDescription>
              </div>
            </FormItem>
          )}
        />

        {children}
      </form>
    </Form>
  )
}
