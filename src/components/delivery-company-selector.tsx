"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Truck, X } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface DeliveryCompanyOption {
  id: number
  name: string
  code: string
  logo?: string | null
  _count?: {
    deliveryFees: number
  }
}

interface DeliveryCompanySelectorProps {
  companies: DeliveryCompanyOption[]
  value?: number | null
  onSelect: (companyId: number | null) => Promise<{ error?: string | null }>
  disabled?: boolean
  placeholder?: string
  allowClear?: boolean
  className?: string
}

export function DeliveryCompanySelector({
  companies,
  value,
  onSelect,
  disabled = false,
  placeholder = "Select delivery company...",
  allowClear = true,
  className,
}: DeliveryCompanySelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)

  const selectedCompany = companies.find((c) => c.id === value)

  const handleSelect = async (companyId: number | null) => {
    if (companyId === value) {
      setOpen(false)
      return
    }

    setIsLoading(true)
    try {
      const result = await onSelect(companyId)
      if (result.error) {
        toast.error(result.error)
      } else {
        const companyName = companyId
          ? companies.find((c) => c.id === companyId)?.name
          : null
        toast.success(
          companyName
            ? `Delivery company set to ${companyName}`
            : "Delivery company removed"
        )
      }
    } catch (_error) {
      toast.error("Failed to update delivery company")
    } finally {
      setIsLoading(false)
      setOpen(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled || isLoading}
          className={cn("w-full justify-between", className)}
        >
          {selectedCompany ? (
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-muted-foreground" />
              <span>{selectedCompany.name}</span>
              <Badge variant="secondary" className="ml-1 text-xs">
                {selectedCompany.code}
              </Badge>
            </div>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search companies..." />
          <CommandList>
            <CommandEmpty>No delivery company found.</CommandEmpty>
            <CommandGroup>
              {allowClear && value && (
                <CommandItem
                  value="__clear__"
                  onSelect={() => handleSelect(null)}
                  className="text-muted-foreground"
                >
                  <X className="mr-2 h-4 w-4" />
                  <span>Remove delivery company</span>
                </CommandItem>
              )}
              {companies.map((company) => (
                <CommandItem
                  key={company.id}
                  value={company.name}
                  onSelect={() => handleSelect(company.id)}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === company.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-muted-foreground" />
                      <span>{company.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {company.code}
                      </Badge>
                      {company._count && (
                        <Badge variant="secondary" className="text-xs">
                          {company._count.deliveryFees} cities
                        </Badge>
                      )}
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
