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
}

export function BankingSettings({ user }: BankingSettingsProps) {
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
          toast.success(result.message || "Banking information updated successfully")
        } else {
          toast.error(result.message || "Failed to update banking information")
        }
      } catch (error) {
        console.error("Banking info update error:", error)
        toast.error("Something went wrong. Please try again.")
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
          Banking Information
        </CardTitle>
        <CardDescription>
          Manage your payment and banking details for transactions.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8 space-y-6 sm:space-y-8">
        {/* Status Alert */}
        {hasBankingInfo ? (
          <Alert className="bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800 dark:text-green-200">
              Your banking information is configured and ready for transactions.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert className="bg-orange-50 border-orange-200 dark:bg-orange-950 dark:border-orange-800">
            <AlertTriangle className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-800 dark:text-orange-200">
              Banking information is required to receive payments and commissions.
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 sm:space-y-6">
          {/* Bank Selection */}
          <div className="space-y-2">
            <Label htmlFor="bankName">Bank Name</Label>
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
                    "Select your bank..."
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search banks..." />
                  <CommandList>
                    <CommandEmpty>No bank found.</CommandEmpty>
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
            <Label htmlFor="bankAccountHolderName">Account Holder Name</Label>
            <Input
              id="bankAccountHolderName"
              {...form.register("bankAccountHolderName")}
              className="h-11"
              placeholder="Full name as shown on bank account"
            />
            {form.formState.errors.bankAccountHolderName && (
              <p className="text-sm text-destructive">
                {form.formState.errors.bankAccountHolderName.message}
              </p>
            )}
          </div>

          {/* Account Number */}
          <div className="space-y-2">
            <Label htmlFor="bankAccountNumber">Account Number / RIB</Label>
            <Input
              id="bankAccountNumber"
              {...form.register("bankAccountNumber")}
              className="h-11 font-mono"
              placeholder="Enter your bank account number or RIB"
            />
            {form.formState.errors.bankAccountNumber && (
              <p className="text-sm text-destructive">
                {form.formState.errors.bankAccountNumber.message}
              </p>
            )}
          </div>

          {/* IBAN (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="iban">IBAN (Optional)</Label>
            <Input
              id="iban"
              {...form.register("iban")}
              className="h-11 font-mono"
              placeholder="MA64 0114 0000 0000 0000 0000 00"
            />
            <p className="text-xs text-muted-foreground">
              International Bank Account Number for international transfers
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
                  Secure Banking Information
                </h4>
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  Your banking information is encrypted and stored securely. 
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
              Clear All
            </Button>
            
            <div className="flex gap-3">
              <Button type="button" variant="outline">
                Cancel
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
