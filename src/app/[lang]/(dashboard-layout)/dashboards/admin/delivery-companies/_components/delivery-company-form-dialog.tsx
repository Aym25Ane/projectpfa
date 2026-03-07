"use client"

import { useEffect, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Truck, Users } from "lucide-react"

import type {
  CreateDeliveryCompanyInput,
  UpdateDeliveryCompanyInput,
} from "../_lib/validations"
import type { DeliveryCompanyWithStats } from "../types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { createDeliveryCompany, updateDeliveryCompany } from "../_lib/actions"
import {
  createDeliveryCompanySchema,
  updateDeliveryCompanySchema,
} from "../_lib/validations"

interface DeliveryCompanyFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company?: DeliveryCompanyWithStats | null
  onSuccess?: () => void
}

// Helper function to generate code from name
function generateCode(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 5)
}

export function DeliveryCompanyFormDialog({
  open,
  onOpenChange,
  company,
  onSuccess,
}: DeliveryCompanyFormDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const isEditing = !!company

  const form = useForm<CreateDeliveryCompanyInput | UpdateDeliveryCompanyInput>(
    {
      resolver: zodResolver(
        isEditing ? updateDeliveryCompanySchema : createDeliveryCompanySchema
      ),
      defaultValues: {
        name: "",
        code: "",
        description: "",
        logo: "",
        website: "",
        apiBaseUrl: "",
        isActive: true,
        isInternal: false,
        blMode: "COMPANY_API" as const,
      },
    }
  )

  const isInternalValue = form.watch("isInternal")

  // Reset form when dialog opens/closes or company changes
  useEffect(() => {
    if (open) {
      if (isEditing && company) {
        form.reset({
          id: company.id,
          name: company.name,
          code: company.code,
          description: company.description || "",
          logo: company.logo || "",
          website: company.website || "",
          apiBaseUrl: company.apiBaseUrl || "",
          isActive: company.isActive,
          isInternal: company.isInternal,
          blMode: (company as any).blMode || "COMPANY_API",
        })
      } else {
        form.reset({
          name: "",
          code: "",
          description: "",
          logo: "",
          website: "",
          apiBaseUrl: "",
          isActive: true,
          isInternal: false,
          blMode: "COMPANY_API" as const,
        })
      }
    }
  }, [open, company, isEditing, form])

  // Auto-generate code from name (only when creating)
  const nameValue = form.watch("name")
  useEffect(() => {
    if (!isEditing && nameValue) {
      const code = generateCode(nameValue)
      form.setValue("code", code, { shouldValidate: false })
    }
  }, [nameValue, isEditing, form])

  async function onSubmit(
    data: CreateDeliveryCompanyInput | UpdateDeliveryCompanyInput
  ) {
    setIsLoading(true)

    try {
      const result = isEditing
        ? await updateDeliveryCompany(data as UpdateDeliveryCompanyInput)
        : await createDeliveryCompany(data as CreateDeliveryCompanyInput)

      if (result.success) {
        toast.success(
          isEditing
            ? "Delivery company updated successfully"
            : "Delivery company created successfully"
        )
        onOpenChange(false)
        form.reset()
        onSuccess?.()
      } else {
        toast.error(result.error || "Something went wrong")
      }
    } catch (error) {
      toast.error("Something went wrong")
      console.error("Delivery company form submission error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} >
      <DialogContent className="sm:max-w-[580px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isInternalValue ? (
              <Users className="h-5 w-5 text-green-600" />
            ) : (
              <Truck className="h-5 w-5" />
            )}
            {isEditing
              ? "Edit Delivery Integration"
              : "Create Delivery Integration"}
            {isInternalValue && (
              <Badge
                variant="secondary"
                className="ml-1 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
              >
                Internal
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the delivery integration information below."
              : "Add a new delivery integration to work with your warehouses."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Integration type toggle — shown first to guide the rest of the form */}
            <FormField
              control={form.control}
              name="isInternal"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 bg-muted/30">
                  <div className="space-y-0.5">
                    <FormLabel className="flex items-center gap-2">
                      {field.value ? (
                        <Users className="h-4 w-4 text-green-600" />
                      ) : (
                        <Truck className="h-4 w-4 text-blue-600" />
                      )}
                      {field.value
                        ? "Internal Delivery"
                        : "External Delivery Company"}
                    </FormLabel>
                    <FormDescription className="text-xs">
                      {field.value
                        ? "Uses your own warehouse delivery personnel — no API credentials needed. Configure the cities this warehouse covers."
                        : "Integrates with a third-party delivery company via API (e.g., Ozone Express)."}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isLoading}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Integration Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={
                          isInternalValue
                            ? "e.g., Casablanca Local"
                            : "e.g., Ozone Express"
                        }
                        {...field}
                        disabled={isLoading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., CASINT"
                        {...field}
                        disabled={isLoading}
                        className="uppercase"
                      />
                    </FormControl>
                    <FormDescription className="text-xs">
                      Short code (2-10 chars)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={
                        isInternalValue
                          ? "e.g., Internal delivery for Casablanca and surrounding areas"
                          : "Brief description of the delivery company (optional)"
                      }
                      className="resize-none"
                      rows={2}
                      {...field}
                      disabled={isLoading}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* External-only fields: website, logo, API */}
            {!isInternalValue && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="website"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Website</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="https://example.com"
                            type="url"
                            {...field}
                            disabled={isLoading}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="logo"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Logo URL</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="https://example.com/logo.png"
                            type="url"
                            {...field}
                            disabled={isLoading}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="apiBaseUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>API Base URL (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="https://api.example.com"
                          type="url"
                          {...field}
                          disabled={isLoading}
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        For API integration with the delivery company
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="blMode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>BL Generation Mode</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        disabled={isLoading}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select BL mode" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="COMPANY_API">
                            Via Company API
                          </SelectItem>
                          <SelectItem value="SELF_GENERATED">
                            Self-Generated (Our PDF)
                          </SelectItem>
                          <SelectItem value="NONE">
                            No BL Support
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription className="text-xs">
                        {field.value === "COMPANY_API"
                          ? "BL documents are generated via the company's API"
                          : field.value === "SELF_GENERATED"
                            ? "BL documents are generated internally using our PDF generator"
                            : "This company does not support BL generation"}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Active Status</FormLabel>
                    <FormDescription className="text-xs">
                      Inactive integrations won&apos;t be available for
                      warehouse assignment
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isLoading}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading
                  ? isEditing
                    ? "Saving..."
                    : "Creating..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Integration"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
