# POS Sales Stats & Reporting Blueprint

This document outlines the metrics, aggregations, and UX patterns we can expose on the POS Sales page(s) to give warehouse managers and admins actionable visibility into performance. It builds on the existing POS sales data model (`pOSSale`, related `items`, loyalty info, and cashier/customer relations) and assumes we can query by warehouse context.

## 1. Reporting Goals

1. **Operational awareness:** Snapshot of how today is tracking vs. yesterday and the running weekly target.
2. **Financial clarity:** Revenue, discounts, loyalty redemptions, and outstanding loans/credits.
3. **Merchandising signal:** Product mix, top-selling SKUs, and low performers.
4. **Team accountability:** Cashier-level KPIs (volume, average order value, refunds).
5. **Customer insight:** Repeat customers, high-value customers, loyalty engagement.

## 2. Time Controls (Quick Ranges + Date Picker)

| Control             | Description                                                                                                  | Default Behavior                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| **Last 24 Hours**   | Rolling window from now minus 24h. Ideal for near-real-time kiosk monitoring.                                | Default tab for warehouse POS.           |
| **Today**           | Midnight → now (warehouse timezone). Aligns with daily targets and shifts.                                   | Alternative quick filter.                |
| **Yesterday**       | Previous full day for context.                                                                               | Shown in comparison badges.              |
| **Last 7 Days**     | Rolling seven-day window, compared vs. the previous 7-day block.                                             | Weekly trend chart default.              |
| **Last 30 Days**    | Rolling 30-day window.                                                                                       | Highlights medium-term trend.            |
| **Calendar Picker** | Two-ended date picker (start/end). Accepts timestamps already supported by `getPOSSales` `createdAt` filter. | Persists selection in URL/search params. |
| **Preset Chips**    | Optional extra presets (Quarter-to-date, Month-to-date) if needed for corporate reporting.                   | Derived from server time.                |

### Implementation Notes

- Use the existing date range array `createdAt` (two timestamps) already honored in `getPOSSales`.
- Normalize to warehouse timezone when constructing the date boundaries on the client.
- For comparisons, fetch the same metric for the "previous period" (e.g., last 7 days vs. prior 7 days) to render % deltas.

## 3. Core Summary Metrics

| Metric                         | Definition                                                    | Data Source                                                                                       |
| ------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Total Sales**                | Count of completed POS sales in window.                       | `pOSSale.status = "COMPLETED"`. Already aggregated in `getPOSSalesSummary`.                       |
| **Gross Revenue**              | Sum of `totalAmount` before discounts/returns.                | `pOSSale.totalAmount`.                                                                            |
| **Net Revenue**                | Gross revenue minus returns and loyalty redemptions.          | Need to subtract return transactions + loyalty discounts (redeemed points converted to currency). |
| **Average Order Value (AOV)**  | Net revenue ÷ completed sale count.                           | Derived metric.                                                                                   |
| **Items Sold**                 | Sum of `items.quantity`.                                      | Aggregate across `pOSSale.items`.                                                                 |
| **Outstanding Loans**          | Count + sum of `paymentMethod = "LOAN"` with `paidAt = null`. | Already available via `getPOSSalesSummary`.                                                       |
| **Cash vs. Card vs. Loan Mix** | Percentage share of each payment method.                      | `getPOSSalePaymentMethodCounts`.                                                                  |
| **Loyalty Earned**             | Total points granted in window (sales \* earn rules).         | Loyalty transaction table or derived from sale lines.                                             |
| **Loyalty Redeemed**           | Sum of points/amount redeemed.                                | Already stored in sale record via points → currency field.                                        |
| **Return Impact**              | Count of return operations + net amount deducted.             | POS Sales Return flow (reference `pos-sales/_components/return-sale-dialog`).                     |
| **Unique Customers**           | Distinct customer IDs served in window.                       | `pOSSale.customerId` or fallback to inline name/phone.                                            |

### Suggested summary cards

1. **Sales Volume Card** — total sales, delta vs. previous period.
2. **Revenue Card** — gross/net revenue, sparkline for timeframe.
3. **Average Ticket** — AOV with badge showing trend.
4. **Outstanding Credit** — outstanding loan amount + count.
5. **Loyalty Snapshot** — earned vs. redeemed, highlight redemption rate.

## 4. Detailed Reports & Visualizations

### 4.1 Trend Charts

- **Hourly Trend (Today)**: Line or area chart showing sales count and revenue per hour. Useful for shift performance.
- **Daily Trend (Last 7/30 days)**: Combined bar/line for revenue vs. average order value.
- **Payment Mix Over Time**: Stacked bars showing cash/card/loan proportion each day.

### 4.2 Tables & Breakdowns

- **Top Products / SKUs**: Rank by quantity sold and revenue. Include total units, revenue, margin contribution.
- **Top Customers**: Based on spend, visit frequency, or loyalty usage.
- **Cashier Performance**: Table with total sales, revenue, refunds processed, average basket size per cashier.
- **Returns & Adjustments Log**: List of sales marked as returned or partially refunded with responsible cashier.

### 4.3 Loan / Credit Tracking

- Outstanding loans grouped by age buckets (0-7 days, 8-14 days, >14 days).
- Repayment progress (LOAN sales with `paidAt` inside window) to show recovered cash.

### 4.4 Loyalty Insights

- Earned vs. redeemed chart.
- Redemption rate = redeemed points ÷ earned points.
- Customers with inactive cards attempting redemption (anomaly flag).

## 5. Date Picker UX Behavior

1. **Two-ended picker** controlling `createdAt[0]` (start) and `createdAt[1]` (end) timestamps.
2. Defaults to today for warehouse dashboards, last 7 days for admin/global view.
3. Quick chips update the picker and trigger a refetch (server action or router search params).
4. Persisted in URL to enable sharing/same view after refresh.
5. When no range selected, fall back to global preset to prevent unbounded queries.

## 6. Technical Hooks

- **Server Queries**
  - `getPOSSales` already supports filters for search, sale number, customer phone, payment method, status, unpaid loans, and date ranges.
  - `getPOSSaleStatusCounts` and `getPOSSalePaymentMethodCounts` expose quick stats suitable for donut charts.
  - `getPOSSalesSummary` returns total sales, today’s sales, outstanding loans, and revenue — great for summary cards.
- **Caching**: All above queries leverage `unstable_cache` with `warehouseId` tags, so UI should revalidate when POS sales mutate.
- **Extensibility**: Additional aggregations (e.g., top products) can reuse Prisma groupBy on `pOSSaleItem` or custom SQL views.

## 7. Implementation Roadmap

1. **Phase 1 – Summary Cards**

   - Wire `getPOSSalesSummary`, `getPOSSaleStatusCounts`, and `getPOSSalePaymentMethodCounts` into POS Sales page header cards.
   - Add comparison vs. previous period using re-run queries for the comparison window.

2. **Phase 2 – Trend Charts & Tables**

   - Build charts (line, bar, donut) using a lightweight chart library.
   - Add tables for top products, cashiers, and customers with pagination.

3. **Phase 3 – Advanced Analytics**

   - Implement loan aging buckets, loyalty redemption analytics, and exportable CSV/PDF reports.
   - Expose API endpoints or scheduled reports emailed to managers.

4. **Phase 4 – Custom Reports & Alerts**
   - Allow saving report presets.
   - Push notifications/slack alerts when KPIs cross thresholds (e.g., unusual loan growth).

## 8. Future Enhancements

- **Multi-warehouse comparison (Admin view)**: overlay multiple warehouses on same charts.
- **Margin analysis**: include cost of goods to surface gross margin per sale or product.
- **Inventory linkage**: highlight fast-moving SKUs for auto-replenishment suggestions.
- **Machine learning hooks**: anomaly detection for fraudulent refunds or suspicious loyalty usage.

## 9. Scaling Target: 1,000 POS Sales/Day

We expect roughly 1,000 POS transactions per day per warehouse (≈40–50 sales/hour during peak shifts). This is moderate volume, so the goal is to stay performant without over-engineering or burning infrastructure budget.

### 9.1 Baseline Checklist (Do This Now)

1. **Right-size indexes:**
   - `(warehouseId, status, createdAt)` for list queries and "today" metrics.
   - `(warehouseId, paymentMethod, paidAt)` for loan tracking.
   - Partial index on `status = 'COMPLETED'` if most reads target completed sales.
2. **Lightweight caching:** Keep `unstable_cache` for summary widgets with 30–60s revalidation. Avoid extra cache layers until latency becomes an issue.
3. **Pagination discipline:** Limit table pages to 50 rows, leverage existing page/per_page controls, and never render more than one page of detailed items at once.
4. **Incremental summary job (hourly):** Run a background job every hour that pre-computes totals for the current day so dashboards can reuse the same numbers.
5. **Async exports:** For CSV/PDF downloads, enqueue a background job instead of streaming large datasets through the dashboard request.
6. **Resource caps:** Set Prisma pool limits (already handled globally), and prefer serverless functions with generous but capped concurrency to avoid spikes.

This baseline comfortably handles 1k/day with single-node Postgres (e.g., managed instance with 2–4 vCPU) and a modest Vercel/Node deployment.

### 9.2 Escalation Triggers

Move to the heavier architecture only when:

- Daily sales consistently exceed 3k–5k per warehouse, or >50 concurrent POS checkouts.
- Long-running analytics (trend charts, exports) start exceeding 1–2 seconds despite caching.
- The database shows contention (locks, slow queries) traced to POS analytics.

When those triggers hit, adopt the high-volume tactics described in Section 10.

## 10. Performance & Scaling Strategy (High Volume)

High-volume POS datasets can involve millions of sale rows and tens of millions of line items. To keep dashboards snappy and resource usage low, combine the tactics below.

### 10.1 Storage & Indexing

- **Partitioned tables:** Partition `pOSSale` and `pOSSaleItem` by month (or warehouse + month) in PostgreSQL to keep active partitions small and prune scans automatically.
- **Covering indexes:** Add composite indexes for `(warehouseId, status, createdAt)` and `(warehouseId, paymentMethod, paidAt)` so filters in `getPOSSales`, status counts, and loan queries stay O(log n).
- **Column pruning:** When possible, select only the columns necessary for each widget (e.g., aggregated queries shouldn’t pull `items`).

### 10.2 Pre-Aggregation & Incremental Pipelines

- **Materialized views / summary tables:** Maintain daily aggregates per warehouse (sales count, revenue, loyalty earned/redeemed, payment mix, loan totals). Refresh incrementally every few minutes using a background worker or cron + Prisma/SQL.
- **Streaming append logs:** Write raw POS events to an append-only table or queue (Kafka/SQS). Stream processors update the summary tables asynchronously so dashboard reads hit pre-computed data.
- **Return/adjustment ledger:** Track returns and loyalty adjustments in dedicated tables so recalculations only touch the delta set, not every historical sale.

### 10.3 API Layer & Caching

- **Layered caching:** Continue using `unstable_cache` for per-warehouse summaries but add Redis (or Vercel KV) as an external cache for cross-instance reuse and cache busting via tags.
- **Edge-friendly endpoints:** For small stats (counts, revenue), expose edge APIs hitting the pre-aggregated tables to avoid hot database connections.
- **Async exports:** For heavy CSV/PDF exports, enqueue a job (worker queue) and notify the user when ready instead of blocking the UI.

### 10.4 Query Execution Techniques

- **Windowed pagination:** Keep pagination capped (e.g., 50 rows) and rely on cursor-based pagination (`id` or `createdAt`) to avoid OFFSET scans in huge tables.
- **Background comparisons:** When showing “previous period” deltas, fetch comparison windows in parallel server actions to hide latency.
- **Adaptive sampling:** For sparkline previews, allow sampling (e.g., every Nth point) when the time range spans months.

### 10.5 Resource Optimization

- **Autoscaled read replicas:** Send analytical queries (charts, exports) to read replicas so OLTP writes stay unaffected.
- **Connection pooling:** Reuse pooled connections (already done via shared Prisma adapter) and limit concurrency per widget to avoid thundering herds.
- **Backpressure & graceful degradation:** If summary tables are stale or under rebuild, fall back to last-known-good cache and show a “data refreshing” badge instead of timing out.

### 10.6 Monitoring & Alerting

- Track query latency percentiles, cache hit ratios, and background refresh durations.
- Trigger alerts when materialized view refresh exceeds threshold or cache miss rate spikes, prompting investigation before users feel the slowdown.

---

By following this blueprint, the POS Sales pages can evolve from raw transaction lists into a robust performance cockpit covering day-to-day ops and long-term decision-making.
