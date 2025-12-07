"use client"

import * as React from "react"

import type { CreatePOSSaleData, POSSaleWithDetails } from "../types"

import { toast } from "@/hooks/use-toast"
import { createPOSSale } from "../_lib/actions"

interface SaleResult {
  success: boolean
  sale?: POSSaleWithDetails
  error?: string
}

export function usePOSSale() {
  const [isCreating, setIsCreating] = React.useState(false)
  const [createdSale, setCreatedSale] =
    React.useState<POSSaleWithDetails | null>(null)

  const createSale = React.useCallback(
    async (saleData: CreatePOSSaleData): Promise<SaleResult> => {
      setIsCreating(true)

      try {
        const result = await createPOSSale(saleData)

        if (result.success && result.data) {
          setCreatedSale(result.data)
          toast({
            title: "Sale completed successfully",
            description: `Sale #${result.data.saleNumber} has been created`,
          })
          return { success: true, sale: result.data }
        } else {
          toast({
            title: "Failed to create sale",
            description: result.error || "An unexpected error occurred",
            variant: "destructive",
          })
          return { success: false, error: result.error }
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to create sale"

        toast({
          title: "Sale creation failed",
          description: errorMessage,
          variant: "destructive",
        })
        return { success: false, error: errorMessage }
      } finally {
        setIsCreating(false)
      }
    },
    []
  )

  const resetSale = React.useCallback(() => {
    setCreatedSale(null)
  }, [])

  return {
    createSale,
    isCreating,
    createdSale,
    resetSale,
  }
}
