"use client"

import { MapPin } from "lucide-react"

import type { RegionalDeliveryPerformance } from "../types"

import { cn } from "@/lib/utils"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface RegionalDeliveryTableProps {
  data: RegionalDeliveryPerformance[]
}

export function RegionalDeliveryTable({ data }: RegionalDeliveryTableProps) {
  // Sort by total orders descending
  const sortedData = [...data].sort((a, b) => b.totalOrders - a.totalOrders)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <MapPin className="size-5 text-muted-foreground" />
          <div>
            <CardTitle>Delivery Performance by City</CardTitle>
            <CardDescription>
              Success rates across different regions
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>City</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              <TableHead className="text-right">Delivered</TableHead>
              <TableHead className="w-[200px]">Success Rate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedData.map((region) => (
              <TableRow key={region.city}>
                <TableCell className="font-medium">{region.city}</TableCell>
                <TableCell className="text-right">
                  {region.totalOrders.toLocaleString()}
                </TableCell>
                <TableCell className="text-right">
                  {region.delivered.toLocaleString()}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress
                      value={region.successRate}
                      className="h-2"
                    />
                    <span
                      className={cn(
                        "w-12 text-right text-sm font-medium",
                        region.successRate >= 90
                          ? "text-[hsl(var(--chart-2))]"
                          : region.successRate >= 85
                            ? "text-[hsl(var(--chart-3))]"
                            : "text-[hsl(var(--chart-5))]"
                      )}
                    >
                      {region.successRate.toFixed(1)}%
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
