# Seller Dashboard Localization Workflow

This document explains how localization is wired through the seller dashboard so you can add new languages or extend the existing copy with confidence.

## Architecture Overview

- **Locale segment** – Pages live under `src/app/[lang]/…` and receive the active locale through route params. The `LocaleType` union in `src/types.ts` enumerates all supported locales.
- **Dictionaries** – Language resources live in `src/data/dictionaries/<locale>/...`. Shared copy goes into each locale's `common.json`, while feature-specific namespaces sit in sub-folders (for example, `dashboards/seller.json`). Every namespace mirrors the same shape so keys line up across locales. The seller dashboard strings remain grouped under `sellerDashboard`.
- **Dictionary loader** – `getDictionary(locale)` in `src/lib/get-dictionary.ts` eagerly reads every namespace for the requested locale, deep-merging them into a single typed dictionary object.
- **Type safety** – `SellerDashboardDictionary` (in `src/types.ts`) aliases the `sellerDashboard` branch of the dictionary so components receive strongly-typed props for their sub-section.
- **Utilities** – Reusable helpers such as `ensureLocalizedPathname`, `formatCurrency`, `formatNumberToCompact`, and date formatting functions keep URLs and numbers locale-aware.

## Data Flow on `/dashboards/seller`

1. The page component (`page.tsx`) reads the `lang` param, fetches the dictionary via `getDictionary`, and pulls the `sellerDashboard` slice.
2. Data fetching (stats, orders, alerts, etc.) runs in parallel with the dictionary load via `Promise.all` for efficient server rendering.
3. The page passes the relevant dictionary branch and the active locale into each child component:
   - `OverviewStats` → `dictionary.overviewStats`
   - `QuickActions` → `dictionary.quickActions`
   - `PerformanceChart` → `dictionary.performance`
   - `StockAlerts` → `dictionary.stockAlerts`
   - `RecentOrders` → `dictionary.recentOrders`
4. Each component formats numbers, amounts, and dates with the locale-aware helpers and builds localized routes with `ensureLocalizedPathname`.

## Adding or Updating Copy

1. **Add keys to every dictionary** – Update each namespace within `src/data/dictionaries/<locale>/` with the new fields, maintaining the same nested structure across locales.
2. **Extend the type if needed** – When introducing a new component scope, add a matching property to `SellerDashboardDictionary` (or the relevant alias) to unlock type completion.
3. **Pass dictionaries through props** – Thread the new dictionary subsection from the page (or provider) to the component that needs it.
4. **Render localized strings** – Replace hard-coded strings with dictionary lookups. Keep optional fallbacks for unexpected values (e.g., unknown status codes).
5. **Format locale-sensitive values** – Use `formatCurrency(value, locale)`, `formatNumberToCompact(value, locale)`, or `Intl.DateTimeFormat(locale, …)` so numbers and dates respect the active locale.
6. **Localize navigation targets** – Wrap internal links with `ensureLocalizedPathname(path, locale)` to guarantee they carry the locale prefix.

## Testing Checklist

- Render the page in each locale and verify text, numbers, and CTAs show the expected translation.
- Confirm navigation buttons keep you inside the same locale namespace.
- Exercise empty/error/loading states—they have dedicated dictionary entries that should appear localized.
- Run lint/type checks to catch missing dictionary keys or mismatched props quickly.

## Common Pitfalls

- **Mismatched keys** – If one language file misses a key, the build still compiles but the UI will display fallbacks. Always keep dictionary shapes identical.
- **Forgetting locale in formatters** – Helpers default to English; pass the active `locale` when formatting currency, counts, or compact numbers.
- **Hard-coded URLs** – Unprefixed links break when users switch languages. Always route through `ensureLocalizedPathname` (or `relocalizePathname` for rewrites).

Following this pattern keeps the seller dashboard fully localized and makes future language additions straightforward.
