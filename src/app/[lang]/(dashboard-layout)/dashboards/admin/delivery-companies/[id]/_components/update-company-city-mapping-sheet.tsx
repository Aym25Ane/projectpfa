"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Check, ChevronsUpDown } from "lucide-react"

import type { CompanyCityMappingRow } from "../_lib/queries"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Icons } from "@/components/icons"
import { updateCompanyCityMapping } from "../_lib/actions"

const formSchema = z.object({
  cityId: z.number().int().positive().nullable().optional(),
  externalCityId: z.string().optional(),
  externalName: z.string().optional(),
  isActive: z.boolean(),
})

type FormValues = z.infer<typeof formSchema>

interface UpdateCompanyCityMappingSheetProps extends React.ComponentPropsWithRef<
  typeof Sheet
> {
  companyId: number
  mapping: CompanyCityMappingRow | null
}

export function UpdateCompanyCityMappingSheet({
  companyId,
  mapping,
  ...props
}: UpdateCompanyCityMappingSheetProps) {
  const [isPending, startTransition] = React.useTransition()
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      cityId: mapping?.cityId ?? null,
      externalCityId: mapping?.externalCityId ?? "",
      externalName: mapping?.externalName ?? "",
      isActive: mapping?.isActive ?? true,
    },
  })

  React.useEffect(() => {
    if (!mapping) return

    form.reset({
      cityId: mapping.cityId,
      externalCityId: mapping.externalCityId ?? "",
      externalName: mapping.externalName ?? "",
      isActive: mapping.isActive,
    })
  }, [mapping, form])

  function onSubmit(values: FormValues) {
    if (!mapping) return

    startTransition(async () => {
      const result = await updateCompanyCityMapping({
        companyId,
        mappingId: mapping.id,
        cityId:
          typeof values.cityId === "number" && values.cityId > 0
            ? values.cityId
            : undefined,
        externalCityId: values.externalCityId?.trim() || null,
        externalName: values.externalName?.trim() || null,
        isActive: values.isActive,
      })

      if (!result.success) {
        toast.error(result.error || "Failed to update mapping")
        return
      }

      props.onOpenChange?.(false)
      toast.success("City mapping updated")
    })
  }

  return (
    <Sheet {...props}>
      <SheetContent className="flex flex-col gap-6 sm:max-w-lg">
        <SheetHeader className="text-left">
          <SheetTitle>Edit City Mapping</SheetTitle>
          <SheetDescription>
            Update external provider fields for {mapping?.cityName ?? "city"}.
          </SheetDescription>
        </SheetHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="cityId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Canonical City</FormLabel>
                  <FormControl>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          role="combobox"
                          className="w-full justify-between"
                        >
                          {mapping
                            ? `${mapping.cityName} (${mapping.normalizedName})`
                            : "City is selected inline in table"}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                        <Command>
                          <CommandInput placeholder="Search canonical city..." />
                          <CommandList className="max-h-[240px]">
                            <CommandEmpty>
                              Use the inline city combobox in the table row to
                              remap city.
                            </CommandEmpty>
                            <CommandGroup>
                              <CommandItem
                                value="inline-city-combobox"
                                onSelect={() => {
                                  field.onChange(
                                    mapping?.cityId ?? field.value ?? null
                                  )
                                }}
                              >
                                <Check className="mr-2 h-4 w-4 opacity-100" />
                                <span>
                                  City remapping is now inline in table
                                </span>
                              </CommandItem>
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    Change canonical city directly from the inline table
                    combobox.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="externalCityId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>External City ID</FormLabel>
                  <FormControl>
                    <Input placeholder="Provider city id" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="externalName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>External Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Provider city name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isActive"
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
                    <FormLabel>Active mapping</FormLabel>
                  </div>
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => props.onOpenChange?.(false)}
              >
                Cancel
              </Button>
              <Button disabled={isPending}>
                {isPending && (
                  <Icons.spinner
                    className="mr-2 size-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Save
              </Button>
            </div>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
