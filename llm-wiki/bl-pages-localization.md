# BL Pages Localization

This note tracks the dictionary contract and component wiring for the active Bon de Livraison pages in the admin and warehouse dashboards.

## Scope

Localized active BL surfaces:

- `/${lang}/dashboards/admin/bl`
- `/${lang}/dashboards/admin/bl/add`
- `/${lang}/dashboards/warehouse/bl`
- `/${lang}/dashboards/warehouse/bl/add`

The current seller dashboard has no BL surface.

## Dictionary Sources

Dedicated dashboard BL dictionaries:

- `src/data/dictionaries/{en,fr,ar}/dashboards/admin-bl.json`
- `src/data/dictionaries/{en,fr,ar}/dashboards/warehouse-bl.json`

Shared delivery status labels reused inside BL parcel tables:

- `src/data/dictionaries/{en,fr,ar}/delivery.json`

## Active Components

List pages:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/bl/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_components/unified-bl-list-content.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/bl/_components/warehouse-unified-bl-list-content.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_components/unified-bl-list-table.tsx`

Add/create pages:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/add/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/bl/add/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_components/unified-add-bl-content.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/bl/_components/warehouse-unified-add-bl-content.tsx`

## Coverage

Localized copy now includes:

- page titles and descriptions
- BL list search/filter labels
- BL type filter options
- empty states
- table headers
- pagination copy
- download menu labels
- BL parcel status labels through delivery dictionaries
- add-BL summary cards
- success toasts and success dialogs
- selection headers, counters, validation messages, and action buttons
- parcel-table labels and checkbox aria text

## Notes

- `src/lib/get-dictionary.ts` was extended so the BL dictionary slices are part of the merged typed dictionary.
- Older unused BL components still exist in the codebase (`add-bl-content.tsx`, `bl-list-table.tsx`, etc.), but the active routes use the unified components listed above.
