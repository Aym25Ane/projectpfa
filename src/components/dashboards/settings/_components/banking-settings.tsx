"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CreditCard, Building, AlertTriangle, CheckCircle2, Shield, Check, ChevronsUpDown } from "lucide-react"
import { updateBankingInfo } from "@/components/dashboards/profile/_lib/actions"
import { updateBankingInfoSchema } from "@/components/dashboards/profile/_lib/validations"
import type { UpdateBankingInfoSchema } from "@/components/dashboards/profile/_lib/validations"
import { cn } from "@/lib/utils"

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

export function BankingSettings({ user, dictionary, locale: _locale }: BankingSettingsProps) {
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

  const clearBankingInfo = () => {
    form.reset({
      bankName: "",
      bankAccountNumber: "",
      bankAccountHolderName: "",
      iban: "",
    })
  }

  const hasBankingInfo = user?.bankAccountNumber || user?.bankName || user?.bankAccountHolderName || user?.iban
  
  return (
    <div className="w-full">
      <CardHeader className="px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-4 sm:pb-6">
        <CardTitle className="text-xl sm:text-2xl font-semibold flex items-center gap-2">
          <CreditCard className="h-5 w-5 sm:h-6 sm:w-6" />
          {dictionary.title}
        </CardTitle>
        <CardDescription>
          {dictionary.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8 space-y-6 sm:space-y-8">
        {/* Status Alert */}
        {hasBankingInfo ? (
          <Alert className="bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800 dark:text-green-200">
              {dictionary.status.complete}
            </AlertDescription>
          </Alert>
        ) : (
          <Alert className="bg-orange-50 border-orange-200 dark:bg-orange-950 dark:border-orange-800">
            <AlertTriangle className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-800 dark:text-orange-200">
              {dictionary.status.incomplete}
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 sm:space-y-6">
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
                  <CommandInput placeholder={dictionary.form.bankName.searchPlaceholder} />
                  <CommandList>
                    <CommandEmpty>{dictionary.form.bankName.noResults}</CommandEmpty>
                    <CommandGroup>
                      {MOROCCAN_BANKS.map((bank) => (
                        <CommandItem
                          key={bank}
                          value={bank}
                          onSelect={(currentValue) => {
                            form.setValue("bankName", currentValue === form.watch("bankName") ? "" : currentValue)
                            setOpen(false)
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              form.watch("bankName") === bank ? "opacity-100" : "opacity-0"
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
            <Label htmlFor="bankAccountHolderName">{dictionary.form.accountHolder.label}</Label>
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
            <Label htmlFor="bankAccountNumber">{dictionary.form.accountNumber.label}</Label>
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
            <p className="text-xs text-muted-foreground">
              {dictionary.info.description}
            </p>
            {form.formState.errors.iban && (
              <p className="text-sm text-destructive">
                {form.formState.errors.iban.message}
              </p>
            )}
          </div>

          {/* Security Notice */}
          <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Shield className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <h4 className="font-medium text-blue-900 dark:text-blue-100 text-sm">
                  {dictionary.info.title}
                </h4>
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  {dictionary.info.securityNote}
                  It will only be used for legitimate payment transactions and commission transfers.
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between pt-6 border-t">
            <Button 
              type="button" 
              variant="outline" 
              onClick={clearBankingInfo}
              disabled={isPending}
            >
              {dictionary.actions.clear}
            </Button>
            
            <div className="flex gap-3">
              <Button type="submit" disabled={isPending} className="min-w-[140px]">
                {isPending ? dictionary.actions.saving : dictionary.actions.save}
              </Button>
              <Button type="submit" disabled={isPending} className="min-w-[100px]">
                {isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </form>

        {/* Banking Tips */}
        <div className="space-y-4 pt-6 border-t">
          <h3 className="text-lg font-medium">Banking Requirements</h3>
          <div className="space-y-3">
            <div className="flex items-start gap-3 p-4 bg-muted/30 rounded-lg">
              <Building className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-medium text-sm">Choose your bank</h4>
                <p className="text-sm text-muted-foreground">
                  Select from the list of supported banks managed by administrators.
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-4 bg-muted/30 rounded-lg">
              <CreditCard className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-medium text-sm">Accurate account details</h4>
                <p className="text-sm text-muted-foreground">
                  Ensure your account number and holder name match your bank records exactly.
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-3 p-4 bg-muted/30 rounded-lg">
              <Shield className="h-5 w-5 text-purple-600 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-medium text-sm">Verification required</h4>
                <p className="text-sm text-muted-foreground">
                  Banking information may require admin verification before first use.
                </p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </div>
  )
}
