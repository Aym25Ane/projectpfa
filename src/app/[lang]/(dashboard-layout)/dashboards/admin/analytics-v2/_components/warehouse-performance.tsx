"use client"

import { ArrowRightLeft, Box, RotateCcw, ShoppingBag, Warehouse } from "lucide-react"

import type { WarehousePerformance as WarehousePerformanceType } from "../types"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface WarehousePerformanceProps {
  data: WarehousePerformanceType[]
}

export function WarehousePerformance({ data }: WarehousePerformanceProps) {
  // Sort by orders fulfilled descending
  const sortedData = [...data].sort((a, b) => b.ordersFulfilled - a.ordersFulfilled)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Warehouse className="size-5 text-muted-foreground" />
          <div>
            <CardTitle>Warehouse Performance</CardTitle>
            <CardDescription>Operations overview by warehouse</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Warehouse</TableHead>
              <TableHead className="text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <Box className="size-4" />
                  <span>Fulfilled</span>
                </div>
              </TableHead>
              <TableHead className="text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <ShoppingBag className="size-4" />
                  <span>POS Sales</span>
                </div>
              </TableHead>
              <TableHead className="text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <ArrowRightLeft className="size-4" />
                  <span>Movements</span>
                </div>
              </TableHead>
              <TableHead className="text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <RotateCcw className="size-4" />
                  <span>Returns</span>
                </div>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.map((warehouse) => (
              <TableRow key={warehouse.id}>
                <TableCell className="font-medium">{warehouse.name}</TableCell>
                <TableCell className="text-right font-semibold">
                  {warehouse.ordersFulfilled.toLocaleString()}
                </TableCell>
                <TableCell className="text-right">
                  {new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: "MAD",
                    maximumFractionDigits: 0,
                  }).format(warehouse.posSales)}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {warehouse.stockMovements.toLocaleString()}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {warehouse.returnProcessing.toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
