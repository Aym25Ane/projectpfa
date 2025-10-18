"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Building, Check, ChevronsUpDown, CreditCard } from "lucide-react"

import type { UpdateBankingInfoSchema } from "@/components/dashboards/profile/_lib/validations"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { updateBankingInfo } from "@/components/dashboards/profile/_lib/actions"
import { updateBankingInfoSchema } from "@/components/dashboards/profile/_lib/validations"

// Predefined list of Moroccan banks
const MOROCCAN_BANKS = [
  // Commercial Banks
  "Attijariwafa Bank",
  "Bank of Africa",
  "Banque Populaire du Maroc",
  "BMCI (Banque Marocaine pour le Commerce et l'Industrie)",
  "Crédit du Maroc",
  "CIH Bank (Crédit Immobilier et Hôtelier)",
  "Crédit Agricole du Maroc",
  "Arab Bank PLC (Morocco branch)",
  "Citibank Morocco",
  "Société Générale Marocaine de Banques",

  // Participatory / Islamic Banks
  "Al Akhdar Bank",
  "Bank Al-Yousr",
  "Bank Al-Tamweel wa Al-Inma",
  "Bank As-Safa",
  "Umnia Bank",
]

interface BankingSettingsProps {
  user?: {
    bankName?: string | null
    bankAccountNumber?: string | null
    bankAccountHolderName?: string | null
    iban?: string | null
  }
  dictionary: any
  locale: string
}

export function BankingSettings({
  user,
  dictionary,
  locale: _locale,
}: BankingSettingsProps) {
  const [isPending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)

  const form = useForm<UpdateBankingInfoSchema>({
    resolver: zodResolver(updateBankingInfoSchema),
    defaultValues: {
      bankName: user?.bankName || "",
      bankAccountNumber: user?.bankAccountNumber || "",
      bankAccountHolderName: user?.bankAccountHolderName || "",
      iban: user?.iban || "",
    },
  })

  const onSubmit = async (data: UpdateBankingInfoSchema) => {
    startTransition(async () => {
      try {
        const result = await updateBankingInfo(data)

        if (result.success) {
          toast.success(result.message || dictionary.toasts.updateSuccess)
        } else {
          toast.error(result.message || dictionary.toasts.updateFailed)
        }
      } catch (error) {
        console.error("Banking info update error:", error)
        toast.error(dictionary.toasts.error)
      }
    })
  }

  return (
    <div className="w-full">
      <CardHeader className="px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-4 sm:pb-6">
        <CardTitle className="text-xl sm:text-2xl font-semibold flex items-center gap-2">
          <CreditCard className="h-5 w-5 sm:h-6 sm:w-6" />
          {dictionary.title}
        </CardTitle>
        <CardDescription>{dictionary.description}</CardDescription>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8 space-y-6 sm:space-y-8">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4 sm:space-y-6"
        >
          {/* Bank Selection */}
          <div className="space-y-2">
            <Label htmlFor="bankName">{dictionary.form.bankName.label}</Label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between h-11"
                >
                  {form.watch("bankName") ? (
                    <div className="flex items-center gap-2">
                      <Building className="h-4 w-4 text-muted-foreground" />
                      <span>{form.watch("bankName")}</span>
                    </div>
                  ) : (
                    dictionary.form.bankName.placeholder
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput
                    placeholder={dictionary.form.bankName.searchPlaceholder}
                  />
                  <CommandList>
                    <CommandEmpty>
                      {dictionary.form.bankName.noResults}
                    </CommandEmpty>
                    <CommandGroup>
                      {MOROCCAN_BANKS.map((bank) => (
                        <CommandItem
                          key={bank}
                          value={bank}
                          onSelect={(currentValue) => {
                            form.setValue(
                              "bankName",
                              currentValue === form.watch("bankName")
                                ? ""
                                : currentValue
                            )
                            setOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              form.watch("bankName") === bank
                                ? "opacity-100"
                                : "opacity-0"
                            )}
                          />
                          <div className="flex items-center gap-2">
                            <Building className="h-4 w-4 text-muted-foreground" />
                            <span>{bank}</span>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {form.formState.errors.bankName && (
              <p className="text-sm text-destructive">
                {form.formState.errors.bankName.message}
              </p>
            )}
          </div>

          {/* Account Holder Name */}
          <div className="space-y-2">
            <Label htmlFor="bankAccountHolderName">
              {dictionary.form.accountHolder.label}
            </Label>
            <Input
              id="bankAccountHolderName"
              {...form.register("bankAccountHolderName")}
              className="h-11"
              placeholder={dictionary.form.accountHolder.placeholder}
            />
            {form.formState.errors.bankAccountHolderName && (
              <p className="text-sm text-destructive">
                {form.formState.errors.bankAccountHolderName.message}
              </p>
            )}
          </div>

          {/* Account Number */}
          <div className="space-y-2">
            <Label htmlFor="bankAccountNumber">
              {dictionary.form.accountNumber.label}
            </Label>
            <Input
              id="bankAccountNumber"
              {...form.register("bankAccountNumber")}
              className="h-11 font-mono"
              placeholder={dictionary.form.accountNumber.placeholder}
            />
            {form.formState.errors.bankAccountNumber && (
              <p className="text-sm text-destructive">
                {form.formState.errors.bankAccountNumber.message}
              </p>
            )}
          </div>

          {/* IBAN (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="iban">{dictionary.form.iban.label}</Label>
            <Input
              id="iban"
              {...form.register("iban")}
              className="h-11 font-mono"
              placeholder={dictionary.form.iban.placeholder}
            />
            {form.formState.errors.iban && (
              <p className="text-sm text-destructive">
                {form.formState.errors.iban.message}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end pt-6 border-t">
            <Button
              type="submit"
              disabled={isPending}
              className="min-w-[140px]"
            >
              {isPending ? dictionary.actions.saving : dictionary.actions.save}
            </Button>
          </div>
        </form>
      </CardContent>
    </div>
  )
}
