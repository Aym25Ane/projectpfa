# Admin Purchases Localization

## Scope

Admin purchase pages are localized through `dictionary.adminDashboard.purchases`.

Routes:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/[id]/page.tsx`

## Dictionary Contract

Translation keys live in:

- `src/data/dictionaries/en/dashboards/admin.json`
- `src/data/dictionaries/fr/dashboards/admin.json`
- `src/data/dictionaries/ar/dashboards/admin.json`

The purchase dictionary covers:

- `metadata` for the purchases layout.
- `list` for the purchase batches data table and row actions.
- `new` for the scanner, manual selector, cart, activity history, and toasts.
- `detail` for batch summary cards, item table headers, status labels, and metadata.

## Implementation Notes

- The new-purchase route is a server wrapper that loads the locale dictionary and passes `adminDashboard.purchases.new` into `NewPurchasePageContent`.
- Client components under `purchases/new/_components/` receive focused dictionary slices instead of importing dictionaries directly.
- The index and detail pages load dictionaries server-side with `getDictionary(resolveLocaleParam(lang))`.
