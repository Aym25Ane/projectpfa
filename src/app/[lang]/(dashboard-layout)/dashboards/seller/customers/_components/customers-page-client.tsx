"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Activity, AlertTriangle, Ban, Repeat2, Users } from "lucide-react"

import type {
  SellerCustomerDetail,
  SellerCustomerListItem,
  SellerCustomersMetrics,
  SellerCustomersSearch,
} from "../_lib/types"
import type { SellerDashboardDictionary } from "@/types"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination"
import { CustomerCard } from "./customer-card"
import { CustomerDetailSheet } from "./customer-detail-sheet"
import { CustomerFilters } from "./customer-filters"

interface CustomersPageClientProps {
  dictionary: SellerDashboardDictionary["customers"]
  locale: string
  customers: SellerCustomerListItem[]
  metrics: SellerCustomersMetrics
  filters: SellerCustomersSearch
  totalCount: number
  pageCount: number
  selectedCustomer: SellerCustomerDetail | null
}

function KpiCard({
  icon: Icon,
  title,
  value,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  value: number
  tone?: "default" | "success" | "danger" | "warning"
}) {
  const iconTone = {
    default: "text-slate-700 dark:text-slate-300",
    success: "text-emerald-600 dark:text-emerald-400",
    danger: "text-rose-600 dark:text-rose-400",
    warning: "text-amber-600 dark:text-amber-400",
  }

  return (
    <div className="rounded-sm border border-border bg-card px-3 py-2 shadow-sm dark:border-white/10 dark:bg-slate-950/80">
      <div className="flex items-center gap-2">
        <Icon className={cn("h-3 w-3 shrink-0", iconTone[tone])} />
        <div className="min-w-0">
          <div className="text-[1.45rem] font-semibold leading-none tracking-tight text-foreground">
            {value}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {title}
          </div>
        </div>
      </div>
    </div>
  )
}

export function CustomersPageClient({
  dictionary,
  locale,
  customers,
  metrics,
  filters,
  totalCount,
  pageCount,
  selectedCustomer,
}: CustomersPageClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [pendingCustomerId, setPendingCustomerId] =
    React.useState<number | null>(null)

  const buildUrl = React.useCallback(
    (updates: Record<string, string | number | undefined>) => {
      const params = new URLSearchParams(searchParams.toString())

      Object.entries(updates).forEach(([key, value]) => {
        if (
          value === undefined ||
          value === "" ||
          (key === "page" && Number(value) === 1) ||
          (key === "perPage" && Number(value) === 12)
        ) {
          params.delete(key)
          return
        }

        params.set(key, String(value))
      })

      return `${pathname}?${params.toString()}`
    },
    [pathname, searchParams]
  )

  const openCustomer = React.useCallback(
    (customerId: number) => {
      setPendingCustomerId(customerId)
      router.push(buildUrl({ customerId }))
    },
    [buildUrl, router]
  )

  const closeCustomer = React.useCallback(() => {
    setPendingCustomerId(null)
    const params = new URLSearchParams(searchParams.toString())
    params.delete("customerId")
    router.push(`${pathname}?${params.toString()}`)
  }, [pathname, router, searchParams])

  React.useEffect(() => {
    if (selectedCustomer) {
      setPendingCustomerId(null)
    }
  }, [selectedCustomer])

  const currentPage = Math.min(filters.page, pageCount)
  const hasCustomers = customers.length > 0

  return (
    <>
      <div className="space-y-2">
        <section className="flex flex-col gap-1 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="text-[1.35rem] font-semibold tracking-tight text-foreground">
              {dictionary.header.title}
            </h1>
            <p className="mt-0.5 max-w-3xl text-[11px] text-muted-foreground">
              {dictionary.header.description}
            </p>
          </div>

          <Button asChild className="h-7 rounded-sm px-3 text-[11px]">
            <Link href="/dashboards/seller/orders/new">
              {dictionary.header.createOrder}
            </Link>
          </Button>
        </section>

        <section className="grid grid-cols-2 gap-1.5 xl:grid-cols-5">
          <KpiCard
            icon={Users}
            title={dictionary.kpis.totalCustomers}
            value={metrics.totalCustomers}
          />
          <KpiCard
            icon={Repeat2}
            title={dictionary.kpis.repeatCustomers}
            value={metrics.repeatCustomers}
          />
          <KpiCard
            icon={Activity}
            title={dictionary.kpis.activeCustomers}
            value={metrics.activeCustomers}
            tone="success"
          />
          <KpiCard
            icon={Ban}
            title={dictionary.kpis.blacklistedCustomers}
            value={metrics.blacklistedCustomers}
            tone="danger"
          />
          <KpiCard
            icon={AlertTriangle}
            title={dictionary.kpis.atRiskCustomers}
            value={metrics.atRiskCustomers}
            tone="warning"
          />
        </section>

        <CustomerFilters
          dictionary={dictionary.filters}
          totalCount={totalCount}
          filters={filters}
        />

        {hasCustomers ? (
          <>
            <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-3">
              {customers.map((customer) => (
                <CustomerCard
                  key={customer.customerId}
                  customer={customer}
                  dictionary={dictionary}
                  locale={locale}
                  isActive={selectedCustomer?.customerId === customer.customerId}
                  onClick={() => openCustomer(customer.customerId)}
                />
              ))}
            </div>

            {pageCount > 1 ? (
              <Pagination className="justify-center">
                <PaginationContent>
                  {Array.from({ length: pageCount }).map((_, index) => {
                    const page = index + 1

                    if (
                      page !== 1 &&
                      page !== pageCount &&
                      Math.abs(page - currentPage) > 1
                    ) {
                      if (
                        page === currentPage - 2 ||
                        page === currentPage + 2
                      ) {
                        return (
                          <PaginationItem key={page}>
                            <span className="px-1.5 text-[11px] text-muted-foreground">
                              …
                            </span>
                          </PaginationItem>
                        )
                      }

                      return null
                    }

                    return (
                      <PaginationItem key={page}>
                        <PaginationLink
                          href={buildUrl({ page })}
                          isActive={page === currentPage}
                          className="h-7 min-w-7 rounded-sm text-[11px]"
                        >
                          {page}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  })}
                </PaginationContent>
              </Pagination>
            ) : null}
          </>
        ) : (
          <section className="rounded-sm border border-dashed border-border bg-card px-5 py-8 text-center dark:border-white/10 dark:bg-slate-950/80">
            <div className="mx-auto max-w-md">
              <h2 className="text-sm font-semibold tracking-tight text-foreground">
                {dictionary.empty.title}
              </h2>
              <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                {dictionary.empty.description}
              </p>
              <Button asChild className="mt-3 h-7 rounded-sm px-3 text-[11px]">
                <Link href="/dashboards/seller/orders/new">
                  {dictionary.empty.cta}
                </Link>
              </Button>
            </div>
          </section>
        )}
      </div>

      <CustomerDetailSheet
        customer={selectedCustomer}
        locale={locale}
        dictionary={dictionary}
        open={Boolean(selectedCustomer) || pendingCustomerId !== null}
        loading={pendingCustomerId !== null && !selectedCustomer}
        onOpenChange={(open) => {
          if (!open) {
            closeCustomer()
          }
        }}
      />
    </>
  )
}
