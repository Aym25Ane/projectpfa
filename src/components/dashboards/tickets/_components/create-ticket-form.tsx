"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import type { CreateTicketSchema } from "../_lib/validations"

import { Button } from "@/components/ui/button"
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Icons } from "@/components/icons"
import { createTicketSchema } from "../_lib/validations"

const priorityOptions = [
  { value: "LOW", fallbackLabel: "Low" },
  { value: "MEDIUM", fallbackLabel: "Medium" },
  { value: "HIGH", fallbackLabel: "High" },
  { value: "CRITICAL", fallbackLabel: "Critical" },
]

const categoryOptions = [
  { value: "TECHNICAL", fallbackLabel: "Technical Support" },
  { value: "BILLING", fallbackLabel: "Billing & Payment" },
  { value: "GENERAL", fallbackLabel: "General Support" },
  { value: "FEATURE_REQUEST", fallbackLabel: "Feature Request" },
  { value: "BUG_REPORT", fallbackLabel: "Bug Report" },
  { value: "ACCOUNT_ISSUE", fallbackLabel: "Account Issue" },
]

export interface CreateTicketFormProps {
  onSubmit: (data: CreateTicketSchema) => void
  isSubmitting?: boolean
  dictionary?: {
    titleLabel?: string
    titlePlaceholder?: string
    categoryLabel?: string
    categoryPlaceholder?: string
    priorityLabel?: string
    priorityPlaceholder?: string
    descriptionLabel?: string
    descriptionPlaceholder?: string
    submitLabel?: string
    priorityOptions?: Partial<Record<string, string>>
    categoryOptions?: Partial<Record<string, string>>
  }
}

export function CreateTicketForm({
  onSubmit,
  isSubmitting = false,
  dictionary,
}: CreateTicketFormProps) {
  const form = useForm<CreateTicketSchema>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      title: "",
      description: "",
      category: "GENERAL",
      priority: "MEDIUM",
    },
  })

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{dictionary?.titleLabel ?? "Title"}</FormLabel>
              <FormControl>
                <Input
                  placeholder={
                    dictionary?.titlePlaceholder ??
                    "Brief description of your issue..."
                  }
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{dictionary?.categoryLabel ?? "Category"}</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          dictionary?.categoryPlaceholder ?? "Select category"
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {categoryOptions.map((category) => (
                      <SelectItem key={category.value} value={category.value}>
                        {dictionary?.categoryOptions?.[category.value] ??
                          category.fallbackLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{dictionary?.priorityLabel ?? "Priority"}</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={isSubmitting}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          dictionary?.priorityPlaceholder ?? "Select priority"
                        }
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {priorityOptions.map((priority) => (
                      <SelectItem key={priority.value} value={priority.value}>
                        {dictionary?.priorityOptions?.[priority.value] ??
                          priority.fallbackLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
              <FormLabel>
                {dictionary?.descriptionLabel ?? "Description"}
              </FormLabel>
              <FormControl>
                <Textarea
                  placeholder={
                    dictionary?.descriptionPlaceholder ??
                    "Please provide detailed information about your issue..."
                  }
                  className="min-h-[120px]"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end space-x-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && (
              <Icons.spinner className="mr-2 size-4 animate-spin" />
            )}
            {dictionary?.submitLabel ?? "Create Ticket"}
          </Button>
        </div>
      </form>
    </Form>
  )
}
