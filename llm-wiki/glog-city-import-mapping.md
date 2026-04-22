# G-LOG City Import Mapping

## Purpose

`scripts/import-glog-cities.ts` imports city data from G-LOG and links provider cities to canonical `City` records with deterministic safeguards.

It manages two persistence targets:

- `DeliveryCompanyCity` provider mapping rows.
  - canonical mapped rows: `cityId != null`
  - manual-review rows: `cityId == null` (external city exists but canonical mapping unresolved)
- `DeliveryFee` rows for `GLOG` (`deliveryType=INTER_CITY`) including `cityId` linkage.

## Inputs and Credentials

- Source API: `https://app.glog.ma/api/client/get/list-villes`
- Credential resolution order:
  1. `DeliveryCompany.apiKeyEncrypted.specialToken` for company code `GLOG`
  2. env `GLOG_SPECIAL_TOKEN`

If both are missing, script fails early before any DB write.

## Matching Strategy

Per external city (`{ id, text }`) script resolves canonical city with this order:

1. Override match (`scripts/data/glog-city-overrides.json`)
2. Exact normalized match
3. High-confidence fuzzy match (threshold via `--min-score`, default `0.92`)
4. Ambiguous bucket (multiple close candidates)
5. Unmatched bucket

Normalization is accent-insensitive and punctuation-insensitive, with space collapse:

- trim
- lowercase
- remove diacritics
- strip punctuation/symbol separators

## Safety Rules

- Default mode is `--dry-run` (no writes).
- `--apply` persists rows.
- Script avoids clobbering likely manual mappings:
  - skips when a canonical city is already linked to a different external city id,
  - skips when an external city id is already linked to another canonical city.
- On apply, unresolved cities are still persisted in `DeliveryCompanyCity` with `cityId=null` so admin can map them later from the delivery-company page.

## Commands

Dry-run:

- `pnpm exec tsx -r dotenv/config scripts/import-glog-cities.ts --dry-run`

Apply:

- `pnpm exec tsx -r dotenv/config scripts/import-glog-cities.ts --apply`

Custom fuzzy threshold:

- `pnpm exec tsx -r dotenv/config scripts/import-glog-cities.ts --dry-run --min-score 0.95`

## Output Summary

Script prints:

- total fetched
- override/exact/high-confidence fuzzy matches
- ambiguous/unmatched counts
- created/updated/skipped counts for:
  - `DeliveryCompanyCity`
  - `DeliveryFee`
- top ambiguous/unmatched samples + full manual-review lists (external id + name)

## Canonical References

- `scripts/import-glog-cities.ts`
- `scripts/import-ozone-cities.js`
- `scripts/data/glog-city-overrides.json`
- `prisma/schema.prisma` (`City`, `DeliveryCompanyCity`, `DeliveryFee`)
