"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { getRoles } from "@/actions/user/user"
import { zodResolver } from "@hookform/resolvers/zod"
import { SellerType } from "@prisma/client"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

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

interface UpdateUserSheetProps
  extends React.ComponentPropsWithRef<typeof Sheet> {
  user: UserWithRoles | null
}

export function UpdateUserSheet({ user, ...props }: UpdateUserSheetProps) {
  const _router = useRouter()
  const [isUpdatePending, setIsUpdatePending] = React.useState(false)
  const [roles, setRoles] = React.useState<{ id: string; name: string }[]>([])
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

  React.useEffect(() => {
    const run = async () => {
      try {
        const res = await getRoles()
        if (res.success) setRoles(res.data)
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
      <SheetContent className="flex flex-col gap-6 sm:max-w-xl">
        <SheetHeader className="text-left">
          <SheetTitle>Update User</SheetTitle>
          <SheetDescription>
            Update the user details and save the changes
          </SheetDescription>
        </SheetHeader>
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
