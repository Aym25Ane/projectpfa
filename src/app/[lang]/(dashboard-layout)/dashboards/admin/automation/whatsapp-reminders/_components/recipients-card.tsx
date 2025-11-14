"use client"

import * as React from "react"

import type { SellerRecipient, WhatsappReminderDictionary } from "../types"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface RecipientsCardProps {
  dictionary: WhatsappReminderDictionary["recipients"]
  recipients: SellerRecipient[]
  summary: string
}

export const RecipientsCard = React.memo(function RecipientsCard({
  dictionary,
  recipients,
  summary,
}: RecipientsCardProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{summary}</p>

      {recipients.length === 0 ? (
        <p className="text-sm text-muted-foreground">{dictionary.empty}</p>
      ) : (
        <div className="max-h-72 overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{dictionary.columns.name}</TableHead>
                <TableHead>{dictionary.columns.whatsapp}</TableHead>
                <TableHead>{dictionary.columns.primaryPhone}</TableHead>
                <TableHead>{dictionary.columns.secondaryPhone}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recipients.map((recipient) => (
                <TableRow key={recipient.id}>
                  <TableCell className="font-medium">
                    {recipient.fullName || recipient.id}
                  </TableCell>
                  <TableCell>{recipient.whatsappNumber ?? "—"}</TableCell>
                  <TableCell>{recipient.phone ?? "—"}</TableCell>
                  <TableCell>{recipient.secondaryPhone ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
})
