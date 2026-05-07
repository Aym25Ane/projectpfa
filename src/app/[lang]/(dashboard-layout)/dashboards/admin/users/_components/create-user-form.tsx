"use client"

import { useEffect, useState } from "react"
import {
  getAffiliates,
  getRoles,
  getWarehousesForDeliveryPersonnel,
} from "@/actions/user/user"
import { SellerType, VehicleType } from "@prisma/client"

import type { CreateUserSchema } from "@/schemas/user-schema"
import type * as React from "react"
import type { UseFormReturn } from "react-hook-form"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SELLER_TYPE_LABELS, SELLER_TYPE_OPTIONS } from "../_lib/constants"

const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  MOTORCYCLE: "Motorcycle",
  CAR: "Car",
  BICYCLE: "Bicycle",
  ON_FOOT: "On Foot",
}

interface CreateUserFormProps
  extends Omit<React.ComponentPropsWithRef<"form">, "onSubmit"> {
  children: React.ReactNode
  form: UseFormReturn<CreateUserSchema>
  onSubmit: (data: CreateUserSchema) => void
}

export function CreateUserForm({
  form,
  onSubmit,
  children,
}: CreateUserFormProps) {
  const [roles, setRoles] = useState<{ id: string; name: string }[]>([])
  const [affiliates, setAffiliates] = useState<
    { id: string; firstName: string; lastName: string }[]
  >([])
  const [warehouses, setWarehouses] = useState<
    { id: number; name: string; city: string }[]
  >([])
  const [showAffiliateFields, setShowAffiliateFields] = useState(false)
  const [showDeliveryPersonnelFields, setShowDeliveryPersonnelFields] =
    useState(false)

  // Get the current selected role
  const selectedRoleId = form.watch("roleId")

  useEffect(() => {
    const run = async () => {
      try {
        const rolesRes = await getRoles()
        if (rolesRes.success)
          setRoles(rolesRes.data.map((r) => ({ id: r.id, name: r.name })))
      } catch (e) {
        console.log({ e })
      }
      try {
        const affiliatesRes = await getAffiliates()
        if (affiliatesRes.success && Array.isArray(affiliatesRes.data)) {
          setAffiliates(
            affiliatesRes.data.map((a) => ({
              id: a.id,
              firstName: a.firstName,
              lastName: a.lastName,
            }))
          )
        }
      } catch (e) {
        console.log({ e })
      }
      try {
        const warehousesRes = await getWarehousesForDeliveryPersonnel()
        if (warehousesRes.success && Array.isArray(warehousesRes.data)) {
          setWarehouses(warehousesRes.data)
        }
      } catch (e) {
        console.log({ e })
      }
    }
    void run()
  }, [])

  // Check if the selected role is "Seller" (case-insensitive) to show seller-specific fields
  useEffect(() => {
    const selectedRole = roles.find((role) => role.id === selectedRoleId)
    const shouldShowSellerFields =
      selectedRole?.name?.toLowerCase() === "seller"
    const shouldShowDeliveryFields =
      selectedRole?.name?.toLowerCase() === "delivery_personnel"

    setShowAffiliateFields(Boolean(shouldShowSellerFields))
    setShowDeliveryPersonnelFields(Boolean(shouldShowDeliveryFields))
  }, [selectedRoleId, roles])

  useEffect(() => {
    if (showAffiliateFields) {
      const currentSellerType = form.getValues("sellerType")
      if (!currentSellerType) {
        form.setValue("sellerType", SellerType.NORMAL)
      }
    } else if (form.getValues("sellerType") !== SellerType.NORMAL) {
      form.setValue("sellerType", SellerType.NORMAL)
    }
  }, [form, showAffiliateFields])

  useEffect(() => {
    if (showDeliveryPersonnelFields) {
      if (!form.getValues("vehicleType")) {
        form.setValue("vehicleType", VehicleType.MOTORCYCLE)
      }
    } else {
      form.setValue("warehouseId", null)
      form.setValue("warehouseIds", [])
      form.setValue("vehicleType", null)
      form.setValue("vehiclePlate", null)
    }
  }, [form, showDeliveryPersonnelFields])

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>First Name</FormLabel>
                <FormControl>
                  <Input placeholder="John" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Last Name</FormLabel>
                <FormControl>
                  <Input placeholder="Doe" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="john.doe@example.com"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
              <FormControl>
                <Input type="password" placeholder="••••••••" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone</FormLabel>
              <FormControl>
                <Input type="tel" placeholder="+1234567890" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="roleId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Role</FormLabel>
              <Select
                onValueChange={field.onChange}
                value={field.value ?? undefined}
              >
                <FormControl>
                  <SelectTrigger className="capitalize">
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectGroup>
                    {roles.map((role) => (
                      <SelectItem
                        key={role.id}
                        value={role.id}
                        className="capitalize"
                      >
                        {role.name.toLowerCase()}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Conditional fields for Sellers */}
        {showAffiliateFields && (
          <>
            <FormField
              control={form.control}
              name="sellerType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Seller Type</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value ?? SellerType.NORMAL}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a seller type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectGroup>
                        {SELLER_TYPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {SELLER_TYPE_LABELS[option.value]}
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
              name="affiliateId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Affiliate</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value ?? undefined}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an affiliate" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectGroup>
                        {affiliates.map((affiliate) => (
                          <SelectItem key={affiliate.id} value={affiliate.id}>
                            {affiliate.firstName} {affiliate.lastName}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        )}

        {/* Conditional fields for Affiliates */}
        {roles.find((role) => role.id === selectedRoleId)?.name ===
          "Affiliate" && (
          <FormField
            control={form.control}
            name="commissionRate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Commission Rate (%)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    placeholder="10"
                    min="0"
                    max="100"
                    step="0.1"
                    onChange={(e) =>
                      field.onChange(Number.parseFloat(e.target.value))
                    }
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {/* Conditional fields for Delivery Personnel */}
        {showDeliveryPersonnelFields && (
          <>
            <FormField
              control={form.control}
              name="warehouseIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Warehouses *</FormLabel>
                  <div className="space-y-2 rounded-lg border p-3">
                    {warehouses.map((warehouse) => {
                      const selected = field.value?.includes(warehouse.id)
                      return (
                        <label
                          key={warehouse.id}
                          className="flex items-start gap-3 rounded-md border p-3 cursor-pointer"
                        >
                          <Checkbox
                            checked={selected}
                            onCheckedChange={(checked) => {
                              const next = new Set(field.value ?? [])
                              if (checked) {
                                next.add(warehouse.id)
                              } else {
                                next.delete(warehouse.id)
                              }
                              const selectedIds = Array.from(next)
                              field.onChange(selectedIds)
                              form.setValue(
                                "warehouseId",
                                selectedIds[0] ?? null
                              )
                            }}
                          />
                          <div className="flex flex-col">
                            <span className="text-sm font-medium">
                              {warehouse.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {warehouse.city}
                              {selected ? " • Primary if first selected" : ""}
                            </span>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="vehicleType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vehicle Type *</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select vehicle type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectGroup>
                          {Object.values(VehicleType).map((type) => (
                            <SelectItem key={type} value={type}>
                              {VEHICLE_TYPE_LABELS[type]}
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
                name="vehiclePlate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vehicle Plate</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="ABC-1234"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </>
        )}

        {children}
      </form>
    </Form>
  )
}
