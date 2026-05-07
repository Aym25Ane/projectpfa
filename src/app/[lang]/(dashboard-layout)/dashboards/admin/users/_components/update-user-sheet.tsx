"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  getRoles,
  getWarehousesForDeliveryPersonnel,
} from "@/actions/user/user"
import { zodResolver } from "@hookform/resolvers/zod"
import { SellerType, VehicleType } from "@prisma/client"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { X } from "lucide-react"

import type { UpdateUserSchema } from "@/schemas/user-schema"
import type { UserWithRoles } from "./users-table-columns"

import { updateUserSchema } from "@/schemas/user-schema"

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
import { ScrollArea } from "@/components/ui/scroll-area"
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
import { updateUser } from "../_lib/actions"
import { SELLER_TYPE_LABELS, SELLER_TYPE_OPTIONS } from "../_lib/constants"

const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  MOTORCYCLE: "Motorcycle",
  CAR: "Car",
  BICYCLE: "Bicycle",
  ON_FOOT: "On Foot",
}

interface UpdateUserSheetProps
  extends React.ComponentPropsWithRef<typeof Sheet> {
  user: UserWithRoles | null
}

export function UpdateUserSheet({ user, ...props }: UpdateUserSheetProps) {
  const _router = useRouter()
  const [isUpdatePending, setIsUpdatePending] = React.useState(false)
  const [roles, setRoles] = React.useState<{ id: string; name: string }[]>([])
  const [warehouses, setWarehouses] = React.useState<
    { id: number; name: string; city: string }[]
  >([])
  const form = useForm<UpdateUserSchema>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      id: user?.id ?? "",
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
      email: user?.email ?? "",
      roleId: user?.userRoles?.[0]?.role?.id,
      phone: user?.phone ?? "",
      isVerifiedByAdmin: user?.isVerifiedByAdmin ?? false,
      sellerType: user?.sellerType ?? undefined,
      storeName: (user as any)?.storeName ?? "",
      warehouseId: user?.deliveryPersonnel?.warehouseId ?? undefined,
      warehouseIds:
        user?.deliveryPersonnel?.warehouseAssignments?.map(
          (assignment) => assignment.warehouseId
        ) ?? [],
      vehicleType: user?.deliveryPersonnel?.vehicleType ?? undefined,
      vehiclePlate: user?.deliveryPersonnel?.vehiclePlate ?? "",
    },
  })
  const selectedRoleId = form.watch("roleId")
  const selectedRole = React.useMemo(
    () => roles.find((role) => role.id === selectedRoleId),
    [roles, selectedRoleId]
  )

  const isSellerRole = React.useMemo(() => {
    if (selectedRole?.name) {
      return selectedRole.name.toLowerCase() === "seller"
    }

    if (!selectedRoleId && user?.userRoles) {
      return user.userRoles.some(
        (userRole) => userRole.role?.name?.toLowerCase() === "seller"
      )
    }

    return false
  }, [selectedRole, selectedRoleId, user])

  const isDeliveryRole = React.useMemo(() => {
    if (selectedRole?.name) {
      return selectedRole.name.toLowerCase() === "delivery_personnel"
    }

    if (!selectedRoleId && user?.userRoles) {
      return user.userRoles.some(
        (userRole) =>
          userRole.role?.name?.toLowerCase() === "delivery_personnel"
      )
    }

    return false
  }, [selectedRole, selectedRoleId, user])

  React.useEffect(() => {
    const run = async () => {
      try {
        const res = await getRoles()
        if (res.success) setRoles(res.data)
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
      if (user) {
        form.reset({
          id: user.id,
          firstName: user.firstName ?? "",
          lastName: user.lastName ?? "",
          email: user.email ?? "",
          roleId: user.userRoles?.[0]?.role?.id,
          phone: user.phone ?? "",
          isVerifiedByAdmin: user.isVerifiedByAdmin ?? false,
          sellerType: user.sellerType ?? undefined,
          storeName: (user as any)?.storeName ?? "",
          warehouseId: user.deliveryPersonnel?.warehouseId ?? undefined,
          warehouseIds:
            user.deliveryPersonnel?.warehouseAssignments?.map(
              (assignment) => assignment.warehouseId
            ) ?? [],
          vehicleType: user.deliveryPersonnel?.vehicleType ?? undefined,
          vehiclePlate: user.deliveryPersonnel?.vehiclePlate ?? "",
        })
      }
    }
    void run()
  }, [user, form])

  React.useEffect(() => {
    if (isSellerRole) {
      const currentSellerType = form.getValues("sellerType")
      if (!currentSellerType) {
        form.setValue("sellerType", SellerType.NORMAL)
      }
    } else if (form.getValues("sellerType")) {
      form.setValue("sellerType", undefined)
    }
  }, [form, isSellerRole])

  React.useEffect(() => {
    if (isDeliveryRole) {
      if (!form.getValues("vehicleType")) {
        form.setValue("vehicleType", VehicleType.MOTORCYCLE)
      }
    } else {
      form.setValue("warehouseId", undefined)
      form.setValue("warehouseIds", [])
      form.setValue("vehicleType", undefined)
      form.setValue("vehiclePlate", "")
    }
  }, [form, isDeliveryRole])

  function onSubmit(input: UpdateUserSchema) {
    setIsUpdatePending(true)

    // Set a timeout to force refresh if the action takes too long
    const timeoutId = setTimeout(() => {
      console.warn("Update taking too long, forcing refresh")
      window.location.reload()
    }, 10000) // 10 seconds max

    updateUser(input)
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
        toast.success("User updated successfully")

        // Force page refresh to prevent UI blocking
        setTimeout(() => {
          window.location.reload()
        }, 500)
      })
      .catch((error) => {
        clearTimeout(timeoutId)
        toast.error("An error occurred while updating the user")
        console.error("Update error:", error)
        setIsUpdatePending(false)
      })
  }

  return (
    <Sheet {...props}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-lg md:max-w-xl lg:max-w-2xl">
        <SheetClose className="absolute right-4 top-4 z-10 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary">
          <X className="h-5 w-5" />
          <span className="sr-only">Close</span>
        </SheetClose>

        <SheetHeader className="border-b px-4 pb-4 pt-6 text-left sm:px-6">
          <SheetTitle className="text-xl">Update User</SheetTitle>
          <SheetDescription>
            Update the user details and save the changes
          </SheetDescription>
        </SheetHeader>
        <ScrollArea className="flex-1 px-4 py-4 sm:px-6">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-4"
            >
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
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="user@example.com"
                        type="email"
                        {...field}
                      />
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
                      <Input placeholder="+1234567890" type="tel" {...field} />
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
              {isSellerRole && (
                <>
                  <FormField
                    control={form.control}
                    name="sellerType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Seller Type</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value ?? undefined}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a seller type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectGroup>
                              {SELLER_TYPE_OPTIONS.map((option) => (
                                <SelectItem
                                  key={option.value}
                                  value={option.value}
                                >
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
                    name="storeName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Store Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Enter store name"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
              {isDeliveryRole && (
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
                                className="flex cursor-pointer items-start gap-3 rounded-md border p-3"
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
                                      selectedIds[0]
                                    )
                                  }}
                                />
                                <div className="flex flex-col">
                                  <span className="text-sm font-medium">
                                    {warehouse.name}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {warehouse.city}
                                    {selected
                                      ? " • Primary if first selected"
                                      : ""}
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
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
              <FormField
                control={form.control}
                name="isVerifiedByAdmin"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>Verified by Admin</FormLabel>
                    </div>
                  </FormItem>
                )}
              />
              <SheetFooter className="flex-col-reverse gap-2 pt-6 sm:flex-row sm:justify-end sm:space-x-2">
                <SheetClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:w-auto"
                  >
                    Cancel
                  </Button>
                </SheetClose>
                <Button
                  disabled={isUpdatePending}
                  className="w-full sm:w-auto"
                >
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
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
