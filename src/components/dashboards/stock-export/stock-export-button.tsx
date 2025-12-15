"use client"

import * as React from "react"
import { Download, Loader2, Printer } from "lucide-react"

import type { StockExportData, StockExportFormat } from "./types"

import { toast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { getWarehouseStockExportData } from "./actions"
import { downloadCSV } from "./csv-utils"
import { printStockReceipt } from "./print-utils"

interface StockExportButtonProps {
  warehouseId: number
  warehouseName?: string
  /** Variant affects button styling */
  variant?: "default" | "outline" | "secondary" | "ghost"
  /** Size of the button */
  size?: "default" | "sm" | "lg" | "icon"
  /** Custom class names */
  className?: string
}

/**
 * Reusable stock export button with CSV download and thermal print options.
 *
 * Fetches data on-demand when clicked, shows loading state,
 * and handles errors gracefully.
 */
export function StockExportButton({
  warehouseId,
  warehouseName: _warehouseName,
  variant = "outline",
  size = "default",
  className,
}: StockExportButtonProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [pendingFormat, setPendingFormat] =
    React.useState<StockExportFormat | null>(null)

  const handleExport = React.useCallback(
    async (format: StockExportFormat) => {
      setIsLoading(true)
      setPendingFormat(format)

      try {
        const result = await getWarehouseStockExportData(warehouseId)

        if (!result.success || !result.data) {
          toast({
            title: "Export failed",
            description: result.error ?? "Unable to generate export data",
            variant: "destructive",
          })
          return
        }

        const data: StockExportData = {
          ...result.data,
          generatedAt: new Date(result.data.generatedAt),
        }

        if (format === "csv") {
          downloadCSV(data)
          toast({
            title: "CSV downloaded",
            description: `${data.rows.length} items exported`,
          })
        } else {
          printStockReceipt(data)
          toast({
            title: "Print dialog opened",
            description: `${data.rows.length} items ready to print`,
          })
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Export failed"
        toast({
          title: "Export error",
          description: message,
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
        setPendingFormat(null)
      }
    },
    [warehouseId]
  )

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={variant}
          size={size}
          className={className}
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {pendingFormat === "csv" ? "Exporting..." : "Preparing..."}
            </>
          ) : (
            <>
              <Download className="h-4 w-4 mr-2" />
              Export Stock
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => handleExport("csv")}
          disabled={isLoading}
        >
          <Download className="h-4 w-4 mr-2" />
          Download CSV
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleExport("print")}
          disabled={isLoading}
        >
          <Printer className="h-4 w-4 mr-2" />
          Print Receipt
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
