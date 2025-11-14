"use client"

import * as React from "react"

import type { LocaleType } from "@/types"
import type { ReminderRunEntry, WhatsappReminderDictionary } from "../types"

import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface RunHistoryCardProps {
  dictionary: WhatsappReminderDictionary["history"]
  historyStatusMap: Record<string, string>
  runHistory: ReminderRunEntry[]
  locale: LocaleType
}

export const RunHistoryCard = React.memo(function RunHistoryCard({
  dictionary,
  historyStatusMap,
  runHistory,
  locale,
}: RunHistoryCardProps) {
  if (runHistory.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{dictionary.empty}</p>
      </div>
    )
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{dictionary.columns.scheduledFor}</TableHead>
            <TableHead>{dictionary.columns.status}</TableHead>
            <TableHead>{dictionary.columns.duration}</TableHead>
            <TableHead>{dictionary.columns.products}</TableHead>
            <TableHead>{dictionary.columns.error}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {runHistory.map((run) => {
            const statusLabel = historyStatusMap[run.status] ?? run.status
            const started = run.startedAt ? new Date(run.startedAt) : null
            const finished = run.finishedAt ? new Date(run.finishedAt) : null
            const duration =
              started && finished
                ? `${Math.max(0, Math.round((finished.getTime() - started.getTime()) / 1000))}s`
                : "—"

            return (
              <TableRow key={run.id}>
                <TableCell>
                  {formatDate(run.scheduledFor, undefined, locale)}
                </TableCell>
                <TableCell>
                  <Badge
                    className={cn(
                      run.status === "FAILED" &&
                        "bg-destructive/10 text-destructive",
                      run.status === "SUCCESS" &&
                        "bg-emerald-500/10 text-emerald-600",
                      run.status === "SKIPPED" &&
                        "bg-amber-500/10 text-amber-600"
                    )}
                  >
                    {statusLabel}
                  </Badge>
                </TableCell>
                <TableCell>{duration}</TableCell>
                <TableCell>{run.productCount ?? "—"}</TableCell>
                <TableCell className="max-w-[12rem] truncate">
                  {run.errorMessage ?? "—"}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
})
