"use client"

import type { CashierPerformance } from "../../_lib/types"

import { formatCurrency } from "@/lib/utils"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface CashierPerformanceTableProps {
  cashiers: CashierPerformance[]
  title: string
  emptyLabel: string
  cashierLabel: string
  salesLabel: string
  avgBasketLabel: string
  revenueLabel: string
  returnSingularLabel: string
  returnPluralSuffix: string
}

export function CashierPerformanceTable({
  cashiers,
  title,
  emptyLabel,
  cashierLabel,
  salesLabel,
  avgBasketLabel,
  revenueLabel,
  returnSingularLabel,
  returnPluralSuffix,
}: CashierPerformanceTableProps) {
  if (cashiers.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center">
          <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        </CardContent>
      </Card>
    )
  }

  const maxRevenue = Math.max(...cashiers.map((c) => c.totalRevenue))

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-0 pb-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{cashierLabel}</TableHead>
              <TableHead className="text-center">{salesLabel}</TableHead>
              <TableHead className="text-right hidden sm:table-cell">
                {avgBasketLabel}
              </TableHead>
              <TableHead className="text-right">{revenueLabel}</TableHead>
              <TableHead className="w-[80px] hidden md:table-cell"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cashiers.map((cashier) => (
              <TableRow key={cashier.cashierId}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium text-sm">
                      {cashier.cashierName}
                    </span>
                    {cashier.returnsCount > 0 && (
                      <span className="text-xs text-orange-600">
                        {cashier.returnsCount} {returnSingularLabel}
                        {cashier.returnsCount > 1 ? returnPluralSuffix : ""}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-center font-medium">
                  {cashier.salesCount}
                </TableCell>
                <TableCell className="text-right text-muted-foreground hidden sm:table-cell">
                  {formatCurrency(cashier.averageBasket)}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatCurrency(cashier.totalRevenue)}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{
                        width: `${(cashier.totalRevenue / maxRevenue) * 100}%`,
                      }}
                    />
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
