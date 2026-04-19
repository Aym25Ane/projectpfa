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
import {
  findWarehouseNameConflicts,
  getDeliveryCompaniesForSelect,
} from "../_lib/actions"
import { getAvailableManagersForWarehouse } from "../_lib/queries"

interface DeliveryCompanyOption {
  id: number
  name: string
  code: string
  isInternal: boolean
  _count: {
    cities: number
  }
}

interface UpdateWarehouseFormProps extends Omit<
  React.ComponentPropsWithRef<"form">,
  "onSubmit"
> {
  children: React.ReactNode
  form: UseFormReturn<UpdateWarehouseSchema>
  onSubmit: (data: UpdateWarehouseSchema) => void
  warehouseId: number
  showManagersField?: boolean
  isSystemWarehouse?: boolean
}

export function UpdateWarehouseForm({
  form,
  onSubmit,
  children,
  warehouseId,
  showManagersField = true,
  isSystemWarehouse = false,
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
  const [nameConflicts, setNameConflicts] = useState<
    Array<{
      id: number
      city: string
      isSystem: boolean
      systemType: string | null
      isActive: boolean
    }>
  >([])
  const [lastCheckedName, setLastCheckedName] = useState("")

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

  const warehouseName = form.watch("name")

  useEffect(() => {
    const normalized = warehouseName?.trim() ?? ""
    if (!normalized || normalized === lastCheckedName) {
      return
    }

    const timeout = setTimeout(() => {
      void findWarehouseNameConflicts({
        name: normalized,
        excludeId: warehouseId,
      }).then((result) => {
        if (!result.error) {
          setNameConflicts(
            (result.data ?? []).map((row) => ({
              id: row.id,
              city: row.city,
              isSystem: row.isSystem,
              systemType: row.systemType ?? null,
              isActive: row.isActive,
            }))
          )
          setLastCheckedName(normalized)
        }
      })
    }, 250)

    return () => clearTimeout(timeout)
  }, [warehouseName, lastCheckedName, warehouseId])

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
                <Input
                  placeholder="Main Warehouse"
                  disabled={isSystemWarehouse}
                  {...field}
                />
              </FormControl>
              {nameConflicts.length > 0 ? (
                <FormDescription className="text-amber-600 dark:text-amber-400">
                  Same name already exists:{" "}
                  {nameConflicts
                    .map(
                      (conflict) =>
                        `${conflict.isSystem ? "[SYSTEM] " : ""}${conflict.city} (#${conflict.id})`
                    )
                    .join(", ")}
                </FormDescription>
              ) : null}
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
                <Input
                  placeholder="123 Industrial Street"
                  disabled={isSystemWarehouse}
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
                  placeholder="New York"
                  disabled={isSystemWarehouse}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="routingPriority"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Routing Priority</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={0}
                  step={1}
                  value={field.value ?? 0}
                  onChange={(event) =>
                    field.onChange(Number(event.target.value))
                  }
                />
              </FormControl>
              <FormDescription>
                Lower value means higher fallback routing priority.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {showManagersField ? (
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
        ) : null}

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
                          ({company.code}) • {company._count.cities} cities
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
