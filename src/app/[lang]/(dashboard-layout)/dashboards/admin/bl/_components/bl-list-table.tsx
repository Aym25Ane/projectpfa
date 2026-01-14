"use client"

import * as React from "react"
import { format } from "date-fns"
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
} from "lucide-react"

import type { BLWithParcels } from "../_lib/queries"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface BLListTableProps {
  blList: BLWithParcels[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export function BLListTable({
  blList,
  total,
  page,
  pageSize,
  totalPages,
}: BLListTableProps) {
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(new Set())

  const toggleRow = (ref: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(ref)) {
      newExpanded.delete(ref)
    } else {
      newExpanded.add(ref)
    }
    setExpandedRows(newExpanded)
  }

  if (blList.length === 0) {
    return (
      <Card className="w-full">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <FileText className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold">No BLs found</h3>
          <p className="text-sm text-muted-foreground">
            No Bon de Livraison has been created yet.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Showing {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)}{" "}
          of {total} BLs
        </span>
        <span>
          Page {page} of {totalPages}
        </span>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"></TableHead>
              <TableHead>BL Reference</TableHead>
              <TableHead>Company</TableHead>
              <TableHead className="text-center">Parcels</TableHead>
              <TableHead className="text-right">Total COD</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {blList.map((bl) => (
              <React.Fragment key={bl.ref}>
                <TableRow className="cursor-pointer hover:bg-muted/50">
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      onClick={() => toggleRow(bl.ref)}
                    >
                      {expandedRows.has(bl.ref) ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  </TableCell>
                  <TableCell
                    className="font-mono font-medium"
                    onClick={() => toggleRow(bl.ref)}
                  >
                    {bl.ref}
                  </TableCell>
                  <TableCell onClick={() => toggleRow(bl.ref)}>
                    <Badge variant="outline">{bl.company?.name}</Badge>
                  </TableCell>
                  <TableCell
                    className="text-center"
                    onClick={() => toggleRow(bl.ref)}
                  >
                    <Badge variant="secondary">{bl.parcelCount}</Badge>
                  </TableCell>
                  <TableCell
                    className="text-right font-medium"
                    onClick={() => toggleRow(bl.ref)}
                  >
                    {formatPrice(bl.totalCodAmount)}
                  </TableCell>
                  <TableCell onClick={() => toggleRow(bl.ref)}>
                    {format(new Date(bl.createdAt), "dd/MM/yyyy HH:mm")}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm">
                          <Download className="mr-2 h-4 w-4" />
                          Download
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Download Options</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                          <a
                            href={bl.pdfUrls.standard}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <FileText className="mr-2 h-4 w-4" />
                            Standard PDF
                            <ExternalLink className="ml-auto h-3 w-3" />
                          </a>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <a
                            href={bl.pdfUrls.labelsA4}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <FileText className="mr-2 h-4 w-4" />
                            Labels A4
                            <ExternalLink className="ml-auto h-3 w-3" />
                          </a>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <a
                            href={bl.pdfUrls.labels10x10}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <FileText className="mr-2 h-4 w-4" />
                            Labels 10x10cm
                            <ExternalLink className="ml-auto h-3 w-3" />
                          </a>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>

                {/* Expanded row with parcel details */}
                {expandedRows.has(bl.ref) && (
                  <TableRow>
                    <TableCell colSpan={7} className="bg-muted/30 p-4">
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium">
                          Parcels in this BL ({bl.parcelCount})
                        </h4>
                        <div className="rounded-md border bg-background">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Tracking</TableHead>
                                <TableHead>Order</TableHead>
                                <TableHead>Recipient</TableHead>
                                <TableHead>City</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">
                                  COD
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {bl.parcels.map((parcel) => (
                                <TableRow key={parcel.id}>
                                  <TableCell className="font-mono text-sm">
                                    {parcel.trackingNumber}
                                  </TableCell>
                                  <TableCell>
                                    {parcel.order?.orderNumber}
                                  </TableCell>
                                  <TableCell>{parcel.recipientName}</TableCell>
                                  <TableCell>{parcel.recipientCity}</TableCell>
                                  <TableCell>
                                    <Badge
                                      variant={
                                        parcel.currentInternalStatus ===
                                        "DELIVERED"
                                          ? "default"
                                          : parcel.currentInternalStatus ===
                                              "RETURNED"
                                            ? "destructive"
                                            : "secondary"
                                      }
                                    >
                                      {parcel.currentInternalStatus.replace(
                                        /_/g,
                                        " "
                                      )}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {formatPrice(parcel.codAmount || 0)}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
