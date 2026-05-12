"use client"

import { Crown, TrendingUp, Users } from "lucide-react"

import type { SellerData } from "../types"

import { cn } from "@/lib/utils"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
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

interface SellerLeaderboardProps {
  data: SellerData[]
  title?: string
  description?: string
  showCancellationRate?: boolean
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function getRankBadge(rank: number) {
  if (rank === 1) {
    return (
      <div className="flex size-8 items-center justify-center rounded-full bg-yellow-500/20 text-yellow-600">
        <Crown className="size-4" />
      </div>
    )
  }
  if (rank === 2) {
    return (
      <div className="flex size-8 items-center justify-center rounded-full bg-slate-400/20 text-slate-500">
        <span className="text-sm font-bold">{rank}</span>
      </div>
    )
  }
  if (rank === 3) {
    return (
      <div className="flex size-8 items-center justify-center rounded-full bg-amber-600/20 text-amber-700">
        <span className="text-sm font-bold">{rank}</span>
      </div>
    )
  }
  return (
    <div className="flex size-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <span className="text-sm font-medium">{rank}</span>
    </div>
  )
}

export function SellerLeaderboard({
  data,
  title = "Top Sellers",
  description = "Best performing sellers by total sales",
  showCancellationRate = false,
}: SellerLeaderboardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Users className="size-5 text-muted-foreground" />
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">Rank</TableHead>
              <TableHead>Seller</TableHead>
              <TableHead className="text-right">Total Sales</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              {showCancellationRate ? (
                <TableHead className="text-right">Cancellation</TableHead>
              ) : (
                <TableHead className="text-right">Success Rate</TableHead>
              )}
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((seller, index) => {
              const successRate =
                (seller.successfulOrders / seller.totalOrders) * 100

              return (
                <TableRow key={seller.id}>
                  <TableCell>{getRankBadge(index + 1)}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">
                          {getInitials(seller.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{seller.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {seller.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-semibold">
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: "MAD",
                        maximumFractionDigits: 0,
                      }).format(seller.totalSales)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div>
                      <span className="font-medium">
                        {seller.successfulOrders.toLocaleString()}
                      </span>
                      <span className="text-muted-foreground">
                        /{seller.totalOrders.toLocaleString()}
                      </span>
                    </div>
                  </TableCell>
                  {showCancellationRate ? (
                    <TableCell className="text-right">
                      <span
                        className={cn(
                          "font-medium",
                          seller.cancellationRate > 20
                            ? "text-[hsl(var(--chart-5))]"
                            : seller.cancellationRate > 10
                              ? "text-[hsl(var(--chart-3))]"
                              : "text-muted-foreground"
                        )}
                      >
                        {seller.cancellationRate.toFixed(1)}%
                      </span>
                    </TableCell>
                  ) : (
                    <TableCell className="text-right">
                      <span
                        className={cn(
                          "font-medium",
                          successRate >= 90
                            ? "text-[hsl(var(--chart-2))]"
                            : successRate >= 80
                              ? "text-[hsl(var(--chart-3))]"
                              : "text-[hsl(var(--chart-5))]"
                        )}
                      >
                        {successRate.toFixed(1)}%
                      </span>
                    </TableCell>
                  )}
                  <TableCell className="text-right">
                    <Badge
                      variant={
                        seller.status === "active" ? "default" : "secondary"
                      }
                      className={cn(
                        seller.status === "active" &&
                          "bg-[hsl(var(--chart-2))] hover:bg-[hsl(var(--chart-2))]/90"
                      )}
                    >
                      {seller.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
