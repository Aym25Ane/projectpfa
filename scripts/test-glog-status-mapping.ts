#!/usr/bin/env tsx
/**
 * Comprehensive G-LOG Status Mapping Test
 *
 * Tests that ALL known G-LOG statuses (including accent variations,
 * typo variants, and fuzzy matches) correctly resolve to internal statuses.
 *
 * Run: npx tsx scripts/test-glog-status-mapping.ts
 */

import {
  normalizeStatusCode,
  fuzzyNormalizeStatus,
  resolveGlogStatus,
  GLOG_STATUS_MAPPING,
  GLOG_STATUSES,
} from "../src/constants/delivery-status"

let passed = 0
let failed = 0
let total = 0

function assert(
  condition: boolean,
  label: string,
  actual?: unknown,
  expected?: unknown
) {
  total++
  if (condition) {
    passed++
    console.log(`  ✅ ${label}`)
  } else {
    failed++
    console.log(`  ❌ ${label}`)
    if (actual !== undefined) {
      console.log(`     Got:      ${JSON.stringify(actual)}`)
      console.log(`     Expected: ${JSON.stringify(expected)}`)
    }
  }
}

function expectEqual(label: string, actual: unknown, expected: unknown) {
  assert(actual === expected, label, actual, expected)
}

// ───────────────────────────────────────────────────────────
console.log("\n═══ 1. normalizeStatusCode ═══")
// ───────────────────────────────────────────────────────────

expectEqual(
  'Strips accents: "Expédiée" → "expediee"',
  normalizeStatusCode("Expédiée"),
  "expediee"
)
expectEqual(
  'Strips partial accents: "Expediée" → "expediee"',
  normalizeStatusCode("Expediée"),
  "expediee"
)
expectEqual(
  'Preserves double consonants: "Ramassée" → "ramassee"',
  normalizeStatusCode("Ramassée"),
  "ramassee"
)
expectEqual(
  'Single consonant stays: "Ramasée" → "ramasee"',
  normalizeStatusCode("Ramasée"),
  "ramasee"
)
expectEqual(
  'Trims whitespace: "  Livrée  " → "livree"',
  normalizeStatusCode("  Livrée  "),
  "livree"
)
expectEqual(
  'LIVRÉ → "livre"',
  normalizeStatusCode("LIVRÉ"),
  "livre"
)

// ───────────────────────────────────────────────────────────
console.log("\n═══ 2. fuzzyNormalizeStatus ═══")
// ───────────────────────────────────────────────────────────

expectEqual(
  'Collapses double s: "Ramassée" → "ramasee"',
  fuzzyNormalizeStatus("Ramassée"),
  "ramasee"
)
expectEqual(
  'Single s stays same: "Ramasée" → "ramasee"',
  fuzzyNormalizeStatus("Ramasée"),
  "ramasee"
)
expectEqual(
  "Both normalize to same value",
  fuzzyNormalizeStatus("Ramassée") === fuzzyNormalizeStatus("Ramasée"),
  true
)
expectEqual(
  'Expédiée and Expediée → "expediee"',
  fuzzyNormalizeStatus("Expédiée"),
  "expediee"
)
expectEqual(
  '"Programmée" → "programee"',
  fuzzyNormalizeStatus("Programmée"),
  "programee"
)

// ───────────────────────────────────────────────────────────
console.log("\n═══ 3. resolveGlogStatus — Confirmed API statuses (17) ═══")
// ───────────────────────────────────────────────────────────

const confirmedApiStatuses: [string, string][] = [
  ["Pas de Réponse", "NO_ANSWER"],
  ["Hors Zone", "OUT_OF_AREA"],
  ["Reportée", "POSTPONED"],
  ["Livrée", "DELIVERED"],
  ["Refusée", "REFUSED"],
  ["En Livraison", "IN_PROGRESS"],
  ["Programmée", "SCHEDULED"],
  ["Retour", "RETURNED"],
  ["Pas de Réponse 2", "NO_ANSWER"],
  ["Pas de Réponse 3", "NO_ANSWER"],
  ["Annulée", "CANCELLED"],
  ["Injoignable", "UNREACHABLE"],
  ["Demande de Suivi", "IN_PROGRESS"],
  ["Numéro Erroné", "UNREACHABLE"],
  ["Pas intéressé", "REFUSED"],
  ["En Voyage", "NO_ANSWER"],
  ["Boite Vocale", "NO_ANSWER"],
]

for (const [input, expected] of confirmedApiStatuses) {
  expectEqual(`"${input}" → ${expected}`, resolveGlogStatus(input), expected)
}

// ───────────────────────────────────────────────────────────
console.log("\n═══ 4. resolveGlogStatus — Lifecycle statuses ═══")
// ───────────────────────────────────────────────────────────

const lifecycleStatuses: [string, string][] = [
  ["Nouvelle", "NEW_PARCEL"],
  ["En attente de ramassage", "WAITING_PICKUP"],
  ["En Attendant", "WAITING_PICKUP"],
  ["Ramassée", "PICKED_UP"],
  ["Expédiée", "SENT"],
  ["Reçue", "RECEIVED"],
  ["Mise en distribution", "DISTRIBUTION"],
  ["Tentative échouée", "NO_ANSWER"],
  ["Payée", "PAID"],
  ["Non payée", "NOT_PAID"],
  ["Facturée", "INVOICED"],
  ["Remboursée", "REIMBURSED"],
  ["Endommagée", "DAMAGED"],
  ["Retournée", "RETURNED"],
  ["En retour", "RETURNED"],
]

for (const [input, expected] of lifecycleStatuses) {
  expectEqual(`"${input}" → ${expected}`, resolveGlogStatus(input), expected)
}

// ───────────────────────────────────────────────────────────
console.log("\n═══ 5. resolveGlogStatus — Accent variations (exact entries) ═══")
// ───────────────────────────────────────────────────────────

const accentVariations: [string, string][] = [
  ["LIVRÉ", "DELIVERED"],
  ["Pas de réponse", "NO_ANSWER"],
  ["Hors zone", "OUT_OF_AREA"],
  ["Expediée", "SENT"],
  ["Reportee", "POSTPONED"],
  ["Reporté", "POSTPONED"],
  ["Livree", "DELIVERED"],
  ["Refusee", "REFUSED"],
  ["Annulee", "CANCELLED"],
  ["Programmee", "SCHEDULED"],
  ["Ramassee", "PICKED_UP"],
  ["Remboursee", "REIMBURSED"],
  ["Endommagee", "DAMAGED"],
  ["Retournee", "RETURNED"],
]

for (const [input, expected] of accentVariations) {
  expectEqual(`"${input}" → ${expected}`, resolveGlogStatus(input), expected)
}

// ───────────────────────────────────────────────────────────
console.log("\n═══ 6. resolveGlogStatus — TYPO variants (the actual bugs) ═══")
// ───────────────────────────────────────────────────────────

const typoVariants: [string, string][] = [
  // The exact bug from production:
  ["Ramasée", "PICKED_UP"], // single 's' instead of double 'ss' + accent
  ["Ramasee", "PICKED_UP"], // single 's' no accent

  // Other potential typo variants G-LOG might return:
  ["Programée", "SCHEDULED"], // single 'm' instead of double 'mm'
  ["Programee", "SCHEDULED"], // single 'm' no accent
  ["Anulée", "CANCELLED"], // single 'n' instead of double 'nn'? — this one may not match since "Annulée" has nn and "Anulée" loses one n
  ["En cours de livraison", "IN_PROGRESS"], // alternative phrasing
]

for (const [input, expected] of typoVariants) {
  const result = resolveGlogStatus(input)
  expectEqual(`"${input}" → ${expected}`, result, expected)
}

// ───────────────────────────────────────────────────────────
console.log("\n═══ 7. resolveGlogStatus — Unknown statuses ═══")
// ───────────────────────────────────────────────────────────

const unknownStatuses = [
  "CompletelyUnknown",
  "BLAH",
  "SomeRandomStatus",
  "123",
]

for (const input of unknownStatuses) {
  expectEqual(
    `"${input}" → null (unknown)`,
    resolveGlogStatus(input),
    null
  )
}

// ───────────────────────────────────────────────────────────
console.log("\n═══ 8. All GLOG_STATUSES codes resolve ═══")
// ───────────────────────────────────────────────────────────

let unresolvedStatuses: string[] = []
for (const s of GLOG_STATUSES) {
  const r = resolveGlogStatus(s.code)
  if (!r) {
    unresolvedStatuses.push(s.code)
  }
}

assert(
  unresolvedStatuses.length === 0,
  `All ${GLOG_STATUSES.length} GLOG_STATUSES codes resolve`,
  `Unresolved: ${unresolvedStatuses.join(", ")}`,
  "All resolved"
)

// ───────────────────────────────────────────────────────────
console.log("\n═══ 9. All GLOG_STATUS_MAPPING values are valid InternalDeliveryStatus ═══")
// ───────────────────────────────────────────────────────────

// Import the enum values to validate
import { InternalDeliveryStatus } from "@prisma/client"

const validStatuses = new Set(Object.values(InternalDeliveryStatus))
let invalidMappings: string[] = []

for (const [key, value] of Object.entries(GLOG_STATUS_MAPPING)) {
  if (!validStatuses.has(value as InternalDeliveryStatus)) {
    invalidMappings.push(`${key} → ${value}`)
  }
}

assert(
  invalidMappings.length === 0,
  `All ${Object.keys(GLOG_STATUS_MAPPING).length} mapping values are valid InternalDeliveryStatus`,
  `Invalid: ${invalidMappings.join(", ")}`,
  "All valid"
)

// ───────────────────────────────────────────────────────────
console.log("\n═══ 10. Simulate real G-LOG API responses ═══")
// ───────────────────────────────────────────────────────────

// These are REAL status strings returned by G-LOG API in production
const realApiResponses: [string, string, string][] = [
  ["2603GL08MEKT76GR2C", "Expediée", "SENT"],
  ["2603GL08MEKKQE6SOP", "Expediée", "SENT"],
  ["2603GL08MEKCJMXWV4", "Expediée", "SENT"],
  ["2603GL08AINCWU2J9D", "Expediée", "SENT"],
  ["2603GL08MEKB0WNX0I", "Expediée", "SENT"],
  ["2603GL08ELCUAN8GH", "Ramasée", "PICKED_UP"],
]

for (const [tracking, status, expected] of realApiResponses) {
  const result = resolveGlogStatus(status)
  expectEqual(
    `[${tracking}] "${status}" → ${expected}`,
    result,
    expected
  )
}

// ═══════════════════════════════════════════════════════════
// Summary
// ═══════════════════════════════════════════════════════════

console.log("\n" + "═".repeat(60))
if (failed === 0) {
  console.log(`\n🎉 ALL ${passed}/${total} TESTS PASSED\n`)
} else {
  console.log(`\n⚠️  ${failed}/${total} TESTS FAILED (${passed} passed)\n`)
}
process.exit(failed > 0 ? 1 : 0)
