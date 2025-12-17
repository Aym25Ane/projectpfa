"use client"

import * as React from "react"

import type { CreatePOSSaleData, POSSaleWithDetails } from "../types"

import { toast } from "@/hooks/use-toast"
import { createPOSSale } from "../_lib/actions"

interface SaleResult {
  success: boolean
  data?: POSSaleWithDetails
  error?: string
}

interface UsePOSSaleOptions {
  /** If true, suppresses the default toast notifications */
  silent?: boolean
}

export function usePOSSale(options: UsePOSSaleOptions = {}) {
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
          if (!options.silent) {
            toast({
              title: "Sale completed successfully",
              description: `Sale #${result.data.saleNumber} has been created`,
            })
          }
          return { success: true, data: result.data }
        } else {
          if (!options.silent) {
            toast({
              title: "Failed to create sale",
              description: result.error || "An unexpected error occurred",
              variant: "destructive",
            })
          }
          return { success: false, error: result.error }
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Failed to create sale"

        if (!options.silent) {
          toast({
            title: "Sale creation failed",
            description: errorMessage,
            variant: "destructive",
          })
        }
        return { success: false, error: errorMessage }
      } finally {
        setIsCreating(false)
      }
    },
    [options.silent]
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
