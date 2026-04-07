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

## Inventory Pages Structure

The inventory list and detail pages follow the same pattern, with dictionary branches under `sellerDashboard.inventory`:

### Inventory List (`/dashboards/seller/inventory`)

- **Page** → Passes `dictionary.sellerDashboard.inventory` to child components
- **WarehouseSelector** → `dictionary.warehouseSelector` for warehouse selection UI
- **InventoryContent** → Orchestrates filters and grid display
- **InventoryFilters** → `dictionary.filters` for search, category, stock level, and sort controls
- **InventoryGrid** → `dictionary.emptyStates`, `dictionary.loadMore` for grid and pagination
- **InventoryProductCard** → `dictionary.productCard` for individual product cards with stock status, pricing, and action buttons

### Product Detail (`/dashboards/seller/inventory/[id]`)

- **Page** → Passes `dictionary.sellerDashboard.inventory.productDetail` to child components
- **ProductHeader** → `dictionary.productDetail` for navigation, actions menu, status badges, and stock overview
- **ProductInfo** → `dictionary.productDetail` for pricing, details, description, and quick stats
- **ProductVariants** → `dictionary.productDetail.variants` for variant tables (color/size matrix or custom variants)

All components receive both `dictionary` and `locale` props to ensure type-safety and proper number/currency formatting.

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

## Dictionary Shape for Inventory

The `sellerDashboard.inventory` branch includes:

### Top-level keys

- `pageTitle`, `pageDescription` – Meta information for the inventory list page
- `emptyStates` – Messages for no warehouses, no products scenarios
- `warehouseSelector` – Warehouse selection dropdown UI
- `filters` – Search, category, stock level, and sort controls
- `productCard` – Product card display (stock status, pricing, actions)
- `overview` – Warehouse overview stats (if implemented)
- `loadMore` – Pagination and "load more" UI
- `errors` – Error messages for failed API calls

### Product detail keys (`productDetail`)

- `backToInventory`, `actions` – Navigation and action menu items
- `status` – Product status labels (available, sold out, draft, pending)
- `stockOverview` – Total, available, reserved labels
- `info` – Product details section (code, category, variants, stock status)
- `pricing` – Pricing display (your cost, per unit)
- `description` – Description section title
- `quickStats` – Quick stats display (total units, available)
- `variants` – Variant table headers and labels
- `toasts` – Toast notification messages for user actions

Following this pattern keeps the seller dashboard fully localized and makes future language additions straightforward.

## Settings Pages Structure

The settings pages (seller, admin, warehouse) follow the same localization pattern, with dictionary branches under `sellerDashboard.settings`:

### Settings Pages (`/dashboards/{role}/settings`)

- **Page** → Passes `dictionary.sellerDashboard.settings` to child components
- **SettingsPage** → Container component that orchestrates the settings sections and navigation
- **GeneralSettings** → `dictionary.general` for profile information, personal details, address, and preferences
- **SecuritySettings** → `dictionary.security` for password changes, two-factor authentication, and email verification
- **BankingSettings** → `dictionary.banking` for bank information, account details, and IBAN
- **NotificationSettings** → `dictionary.notifications` for notification preferences by category

All settings components receive both `dictionary` and `locale` props to ensure type-safety and proper localization.

### Settings Dictionary Structure

The `sellerDashboard.settings` branch includes:

#### Top-level keys

- `pageTitle`, `pageDescription` – Page metadata for seller dashboard
- `adminPageDescription` – Specific description for admin dashboard
- `warehousePageDescription` – Specific description for warehouse dashboard
- `sections` – Navigation section titles and descriptions (general, security, banking, notifications)

#### General settings (`general`)

- `title`, `description` – Section header
- `profileImage` – Profile image upload/remove labels and messages
- `basicInfo` – First name, last name, email, phone labels and placeholders
- `personalInfo` – Date of birth, gender, secondary phone, WhatsApp labels
- `addressInfo` – Address, city, postal code, country labels and options
- `preferences` – Language and timezone labels and options
- `actions` – Save, reset button labels
- `toasts` – Success/failure messages for all actions

#### Security settings (`security`)

- `title`, `description` – Section header
- `changePassword` – Current, new, confirm password fields, requirements, actions
- `twoFactor` – 2FA enable/disable labels, descriptions, status
- `emailVerification` – Email verification status messages
- `toasts` – Password and 2FA update messages

#### Banking settings (`banking`)

- `title`, `description` – Section header
- `info` – Banking info description and security notice
- `form` – Bank name, account number, account holder, IBAN labels and placeholders
- `status` – Complete/incomplete banking information messages
- `actions` – Save, clear button labels
- `toasts` – Update success/failure messages

#### Notifications settings (`notifications`)

- `title`, `description` – Section header
- `categories` – Communication, business, system category labels
- `preferences` – Individual notification preference titles and descriptions
- `actions` – Save button labels
- `toasts` – Save success/failure messages

This structure ensures all user-facing text in settings pages is localized and maintainable across all supported languages.

## Profile Pages Structure

The profile pages (seller, admin, warehouse) follow the same localization pattern, with dictionary branches under `sellerDashboard.profile`:

### Profile Pages (`/dashboards/{role}/profile`)

- **Page** → Passes `dictionary.sellerDashboard.profile` to child components
- **ProfileOverview** → `dictionary.overview` for profile header, stats, badges, contact info, and account details
- **ProfileSections** → `dictionary.sections` for section titles, descriptions, completion states, and field labels

All profile components receive both `dictionary` and `locale` props to ensure type-safety and proper number/date formatting.

### Profile Dictionary Structure

The `sellerDashboard.profile` branch includes:

#### Top-level keys

- `pageTitle`, `pageDescription` – Page metadata for all dashboards
- `adminPageDescription` – Specific description for admin dashboard profile
- `warehousePageDescription` – Specific description for warehouse dashboard profile

#### Overview section (`overview`)

- `verifiedAccount`, `pendingVerification` – Account verification status badges
- `editProfile` – Edit profile button label
- `profileCompletion` – Profile completion heading
- `sectionsCompleted` – Template for completion status (e.g., "{completed} of {total} sections completed")
- `contactInformation`, `email`, `phone`, `whatsapp` – Contact section labels
- `location`, `address`, `noAddress` – Location section labels
- `accountDetails`, `memberSince`, `lastUpdated`, `language` – Account info labels
- `bankingInformation`, `bank`, `account` – Banking section labels
- `notSpecified`, `notSet` – Fallback values for missing data

#### Sections dictionary (`sections`)

- `title`, `description` – Main heading and description for profile sections area
- `basic`, `contact`, `address`, `personal`, `banking`, `preferences` – Nested objects for each section containing:
  - `title` – Section title
  - `description` – Section description
  - Field-specific labels (e.g., `firstName`, `lastName`, `email`, `primaryPhone`, etc.)
- `completion`, `complete`, `partial`, `empty` – Completion status labels

This structure ensures all user-facing text in profile pages is localized and maintainable across all supported languages.
