"use client"

import * as React from "react"
import { RefreshCw, CheckCircle2, AlertCircle, Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { syncCitiesFromApi } from "../_lib/actions"
import type { SyncCitiesResult } from "../_lib/actions"

interface SyncCitiesButtonProps {
  companyId: number
  companyCode: string
}

export function SyncCitiesButton({
  companyId,
  companyCode,
}: SyncCitiesButtonProps) {
  const [isPending, setIsPending] = React.useState(false)
  const [result, setResult] = React.useState<SyncCitiesResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)

  // Only show for companies that support city sync
  const supportedCodes = ["GLOG"]
  if (!supportedCodes.includes(companyCode.toUpperCase())) {
    return null
  }

  async function handleSync() {
    setIsPending(true)
    setResult(null)
    setError(null)

    try {
      const response = await syncCitiesFromApi(companyId)

      if (response.success && response.data) {
        setResult(response.data)
        if (response.data.created > 0) {
          toast.success(
            `${response.data.created} new ${response.data.created === 1 ? "city" : "cities"} added`
          )
        } else {
          toast.info("All cities are already up to date")
        }
      } else {
        setError(response.error || "Failed to sync cities")
        toast.error(response.error || "Failed to sync cities")
      }
    } catch {
      setError("An unexpected error occurred")
      toast.error("An unexpected error occurred")
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setResult(null)
            setError(null)
          }}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Sync Cities
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sync Cities from API</DialogTitle>
          <DialogDescription>
            Fetch the latest city list from the delivery company&apos;s API and
            add any new cities to the database.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Before sync — show action button */}
          {!result && !error && (
            <div className="flex flex-col items-center gap-4 py-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                <RefreshCw
                  className={`h-8 w-8 text-primary ${isPending ? "animate-spin" : ""}`}
                />
              </div>
              <p className="text-center text-sm text-muted-foreground">
                This will connect to the {companyCode} API, compare their city
                list with our database, and add any new cities automatically.
              </p>
              <Button
                onClick={handleSync}
                disabled={isPending}
                className="w-full"
              >
                {isPending ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Start Sync
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="flex flex-col items-center gap-4 py-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
              <p className="text-center text-sm text-red-600">{error}</p>
              <Button
                onClick={handleSync}
                disabled={isPending}
                variant="outline"
                className="w-full"
              >
                Try Again
              </Button>
            </div>
          )}

          {/* Success result */}
          {result && (
            <div className="space-y-4">
              {/* Summary icon */}
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-full ${
                    result.created > 0
                      ? "bg-green-100"
                      : "bg-blue-100"
                  }`}
                >
                  {result.created > 0 ? (
                    <Plus className="h-8 w-8 text-green-600" />
                  ) : (
                    <CheckCircle2 className="h-8 w-8 text-blue-600" />
                  )}
                </div>
                <p className="text-center text-sm font-medium">
                  {result.created > 0
                    ? `${result.created} new ${result.created === 1 ? "city" : "cities"} added!`
                    : "All cities are up to date"}
                </p>
              </div>

              {/* Stats grid */}
              <div className="grid grid-cols-3 gap-2 rounded-lg border p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-primary">
                    {result.apiCount}
                  </div>
                  <div className="text-xs text-muted-foreground">From API</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-green-600">
                    +{result.created}
                  </div>
                  <div className="text-xs text-muted-foreground">New</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-muted-foreground">
                    {result.skipped}
                  </div>
                  <div className="text-xs text-muted-foreground">Existing</div>
                </div>
              </div>

              {/* New cities list */}
              {result.newCities.length > 0 && (
                <div className="rounded-lg border p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    New cities added:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.newCities.map((city) => (
                      <span
                        key={city}
                        className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20"
                      >
                        {city}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* DB count */}
              <p className="text-center text-xs text-muted-foreground">
                Total cities in database: {result.dbCountBefore} →{" "}
                <span className="font-medium">{result.dbCountAfter}</span>
              </p>

              {/* Action buttons */}
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setResult(null)
                    setError(null)
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Sync Again
                </Button>
                <Button
                  onClick={() => setOpen(false)}
                  className="flex-1"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
