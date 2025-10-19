import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Shell } from "@/components/shell"

const STATUS_CARD_COUNT = 6
const FILTER_PILL_COUNT = 6
const LIST_ITEM_COUNT = 3

export function TicketListPageSkeleton({
  showAdminActions = false,
}: {
  showAdminActions?: boolean
}) {
  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl md:w-48" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: STATUS_CARD_COUNT }).map((_, index) => (
            <Card
              key={`status-card-skeleton-${index}`}
              className="border border-border/60 shadow-sm"
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-3">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-6 w-16" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                  <Skeleton className="size-11 rounded-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="space-y-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Skeleton className="h-11 w-full rounded-xl lg:max-w-md" />
            <div className="flex flex-wrap items-center gap-2">
              {Array.from({ length: FILTER_PILL_COUNT }).map((_, index) => (
                <Skeleton
                  key={`filter-pill-skeleton-${index}`}
                  className="h-8 w-24 rounded-full"
                />
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {Array.from({ length: LIST_ITEM_COUNT }).map((_, index) => (
              <Card
                key={`ticket-card-skeleton-${index}`}
                className="overflow-hidden border border-border/60 shadow-sm"
              >
                <CardContent className="space-y-6 p-6">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-3">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-6 w-72" />
                      <Skeleton className="h-16 w-full" />
                      <div className="flex flex-wrap items-center gap-2">
                        {Array.from({ length: 4 }).map((_, badgeIndex) => (
                          <Skeleton
                            key={`badge-skeleton-${index}-${badgeIndex}`}
                            className="h-6 w-24 rounded-full"
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-3">
                      <Skeleton className="h-6 w-28 rounded-full" />
                      <Skeleton className="h-3 w-32" />
                      <div className="flex items-center gap-2">
                        {showAdminActions ? (
                          <>
                            <Skeleton className="h-8 w-20 rounded-lg" />
                            <Skeleton className="h-8 w-24 rounded-lg" />
                          </>
                        ) : (
                          <Skeleton className="h-8 w-24 rounded-lg" />
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
                <div className="border-t border-dashed bg-muted/30 px-6 py-4">
                  <Skeleton className="h-3 w-36" />
                  <Skeleton className="mt-2 h-4 w-full" />
                </div>
              </Card>
            ))}
          </div>

          <div className="flex flex-col items-center justify-between gap-4 border-t pt-4 sm:flex-row">
            <Skeleton className="h-4 w-48" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-24 rounded-lg" />
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </Shell>
  )
}

export function TicketDetailPageSkeleton({
  variant = "member",
}: {
  variant?: "member" | "admin"
}) {
  const isAdmin = variant === "admin"

  return (
    <Shell>
      <div className="space-y-6">
        {isAdmin ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-3">
              <Skeleton className="h-8 w-40 rounded-lg" />
              <div className="space-y-3">
                <Skeleton className="h-9 w-64" />
                <Skeleton className="h-4 w-80" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton
                    key={`admin-ticket-chip-${index}`}
                    className="h-6 w-24 rounded-full"
                  />
                ))}
              </div>
            </div>
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        ) : (
          <div className="space-y-4">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-4 w-80" />
            <div className="flex flex-wrap items-center gap-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton
                  key={`member-ticket-chip-${index}`}
                  className="h-6 w-24 rounded-full"
                />
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,_70%)_minmax(0,_30%)] lg:items-start lg:gap-8">
          <aside
            className={`order-1 w-full lg:order-2 ${isAdmin ? "space-y-6" : ""}`}
          >
            {isAdmin ? (
              <>
                <Card className="border border-border/60 bg-muted/30 shadow-sm">
                  <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="mt-2 h-4 w-52" />
                  </CardHeader>
                  <CardContent className="space-y-4 px-4 py-5 sm:px-6">
                    <Skeleton className="h-11 w-full rounded-lg" />
                    <Skeleton className="h-11 w-full rounded-lg" />
                  </CardContent>
                </Card>

                <Card className="border border-border/60 bg-muted/30 shadow-sm">
                  <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                    <Skeleton className="h-4 w-36" />
                  </CardHeader>
                  <CardContent className="space-y-3 px-4 py-5 sm:px-6">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-4 w-28" />
                  </CardContent>
                </Card>

                <Card className="border border-border/60 bg-muted/30 shadow-sm">
                  <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                    <Skeleton className="h-4 w-32" />
                  </CardHeader>
                  <CardContent className="space-y-3 px-4 py-5 sm:px-6">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-4 w-32" />
                  </CardContent>
                </Card>

                <Card className="border border-dashed border-border/50 bg-muted/10 shadow-sm">
                  <CardHeader className="px-4 py-4 sm:px-6">
                    <Skeleton className="h-4 w-36" />
                  </CardHeader>
                  <CardContent className="space-y-3 px-4 py-5 sm:px-6">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-28" />
                  </CardContent>
                </Card>
              </>
            ) : (
              <Card className="border border-border/60 bg-muted/30 shadow-sm">
                <CardHeader className="border-b border-border/50 px-4 py-4 sm:px-6">
                  <div className="space-y-1">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-4 w-40" />
                  </div>
                </CardHeader>
                <CardContent className="grid gap-4 px-4 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-1">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={`detail-card-skeleton-${index}`}
                      className="rounded-2xl border border-border/60 bg-background/80 p-4 shadow-sm"
                    >
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="mt-2 h-5 w-24" />
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </aside>

          <section className="order-2 w-full lg:order-1">
            <Card className="border border-border/60 shadow-sm">
              <CardHeader
                className={`border-border/50 bg-muted/20 px-4 py-4 sm:px-6 ${
                  isAdmin
                    ? "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                    : "flex flex-row items-center justify-between gap-4"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton
                  className={
                    isAdmin ? "h-6 w-24 rounded-full" : "h-4 w-20 rounded-full"
                  }
                />
              </CardHeader>
              <CardContent className="space-y-6 px-4 py-5 sm:px-6 sm:py-6">
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <Skeleton
                      key={`message-skeleton-${index}`}
                      className="h-14 w-full rounded-xl"
                    />
                  ))}
                </div>
                <div className="h-px border-t border-dashed border-border/50" />
                <Skeleton className="h-40 w-full rounded-xl" />
                {isAdmin ? (
                  <Skeleton className="h-14 w-full rounded-xl" />
                ) : null}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </Shell>
  )
}
