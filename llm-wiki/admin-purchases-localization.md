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
- `list` for the purchase batches data table, row actions, transferred badge, and transfer confirmation dialog.
- `new` for the scanner, manual selector, cart, activity history, and toasts.
- `detail` for batch summary cards, transfer status, item table headers, status labels, and metadata.

## Implementation Notes

- The new-purchase route is a server wrapper that loads the locale dictionary and passes `adminDashboard.purchases.new` into `NewPurchasePageContent`.
- Client components under `purchases/new/_components/` receive focused dictionary slices instead of importing dictionaries directly.
- The index and detail pages load dictionaries server-side with `getDictionary(resolveLocaleParam(lang))`.
- Purchase-history transfer reuses the shared admin stock transfer action in `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts` instead of duplicating warehouse stock movement logic.
- Purchase-triggered transfers pass purchase-linked metadata so transfer stock movements retain `purchaseId` references for audit and transferred indicators.
- The purchase history row menu uses a controlled Radix dropdown and opens the transfer dialog from `DropdownMenuItem.onSelect` after closing the menu; this avoids the menu-to-dialog focus freeze seen with plain item click handlers.
- Purchase transfer now supports partial quantities per purchase line. The purchase detail table owns row selection and quantity entry; the dialog is only used for warehouse selection, note, and final confirmation.
- Repeated transfers are allowed until every line reaches `remainingQuantity = 0`.
- Batch and line indicators should treat transfer state as three-way: not transferred, partially transferred, or fully transferred.
