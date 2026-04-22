#!/usr/bin/env tsx
/**
 * Import G-LOG cities with canonical City mapping.
 *
 * Modes:
 * - --dry-run (default): fetch + match + print summary, no writes
 * - --apply: apply DeliveryCompanyCity and DeliveryFee changes
 *
 * Optional flags:
 * - --min-score <0..1>     Fuzzy matching threshold (default: 0.92)
 * - --overrides <path>     Overrides JSON path
 */
import fs from "node:fs"
import path from "node:path"

import { DeliveryType } from "@prisma/client"

export {}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

const DEFAULT_DELIVERY_FEE = 40
const DEFAULT_RETURN_FEE = 10
const DEFAULT_MIN_SCORE = 0.92
const AMBIGUITY_SCORE_GAP = 0.03
const SAMPLE_LIMIT = 20
const DEFAULT_OVERRIDES_PATH = path.resolve(
  process.cwd(),
  "scripts/data/glog-city-overrides.json"
)

type RunMode = "dry-run" | "apply"
type MatchType = "override" | "exact" | "fuzzy" | "ambiguous" | "unmatched"
type RecordMutation = "created" | "updated" | "skipped"

interface GlogCityApiItem {
  id: number
  text: string
}

interface GlogCityResponse {
  status: string
  message: string
  data: GlogCityApiItem[]
}

interface CanonicalCity {
  id: number
  name: string
  normalizedName: string
  matchName: string
  compactName: string
  tokens: Set<string>
}

interface FuzzyCandidate {
  cityId: number
  cityName: string
  score: number
}

interface CityMatchResult {
  externalCityId: string
  externalName: string
  normalizedExternalName: string
  matchType: MatchType
  canonicalCityId: number | null
  canonicalCityName: string | null
  score: number | null
  reason?: string
  candidates?: FuzzyCandidate[]
}

interface CliOptions {
  mode: RunMode
  minScore: number
  overridesPath: string
}

interface OverrideSpec {
  byExternalId?: Record<string, string | number | OverrideTarget>
  byExternalName?: Record<string, string | number | OverrideTarget>
}

interface OverrideTarget {
  cityId?: number
  cityName?: string
}

interface ParsedOverrides {
  byExternalId: Map<string, OverrideTarget>
  byExternalName: Map<string, OverrideTarget>
  invalidEntries: string[]
}

interface ExistingCompanyCity {
  id: number
  companyId: number
  cityId: number | null
  externalCityId: string | null
  externalName: string | null
  isActive?: boolean
}

interface ExistingDeliveryFee {
  id: number
  reference: string
  city: string
  cityId: number | null
  companyId: number | null
  externalCityId: string | null
  fee: number
  returnFee: number
  deliveryType: DeliveryType
}

interface WritableState {
  companyCitiesByCityId: Map<number, ExistingCompanyCity>
  companyCitiesByExternalId: Map<string, ExistingCompanyCity>
  deliveryFeesByExternalId: Map<string, ExistingDeliveryFee>
  deliveryFeesByReference: Map<string, ExistingDeliveryFee>
  deliveryFeesByNormalizedName: Map<string, ExistingDeliveryFee[]>
  syntheticCompanyCityId: number
  syntheticFeeId: number
}

interface ApplyStats {
  companyCity: Record<RecordMutation, number>
  deliveryFee: Record<RecordMutation, number>
  companyCityReasons: Record<string, number>
  deliveryFeeReasons: Record<string, number>
}

function parseCliOptions(argv: string[]): CliOptions {
  let mode: RunMode = "dry-run"
  let minScore = DEFAULT_MIN_SCORE
  let overridesPath = DEFAULT_OVERRIDES_PATH

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]

    if (arg === "--apply") {
      mode = "apply"
      continue
    }

    if (arg === "--dry-run") {
      mode = "dry-run"
      continue
    }

    if (arg === "--min-score") {
      const value = argv[index + 1]
      if (!value) {
        throw new Error("Missing value for --min-score")
      }
      const parsed = Number(value)
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
        throw new Error("--min-score must be a number between 0 and 1")
      }
      minScore = parsed
      index += 1
      continue
    }

    if (arg === "--overrides") {
      const value = argv[index + 1]
      if (!value) {
        throw new Error("Missing value for --overrides")
      }
      overridesPath = path.resolve(process.cwd(), value)
      index += 1
      continue
    }

    if (arg === "--help" || arg === "-h") {
      printHelpAndExit()
    }

    throw new Error(`Unknown argument: ${arg}`)
  }

  return { mode, minScore, overridesPath }
}

function printHelpAndExit(): never {
  console.log(
    "Usage: pnpm exec tsx -r dotenv/config scripts/import-glog-cities.ts [options]"
  )
  console.log("")
  console.log("Options:")
  console.log("  --dry-run                Preview mode (default, no writes)")
  console.log("  --apply                  Apply changes to DB")
  console.log(
    `  --min-score <0..1>       Fuzzy threshold (default ${DEFAULT_MIN_SCORE})`
  )
  console.log(
    `  --overrides <path>       Overrides file (default ${DEFAULT_OVERRIDES_PATH})`
  )
  console.log("  --help, -h               Show help")
  process.exit(0)
}

function normalizeForMatch(input: string): string {
  return String(input ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'`´]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

function compactName(input: string): string {
  return input.replace(/\s+/g, "")
}

function tokenize(input: string): Set<string> {
  if (!input) return new Set<string>()
  return new Set(input.split(" ").filter(Boolean))
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length

  const previous = new Array<number>(b.length + 1)
  const current = new Array<number>(b.length + 1)

  for (let j = 0; j <= b.length; j += 1) {
    previous[j] = j
  }

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      const deletion = previous[j] + 1
      const insertion = current[j - 1] + 1
      const substitution = previous[j - 1] + cost
      current[j] = Math.min(deletion, insertion, substitution)
    }
    for (let j = 0; j <= b.length; j += 1) {
      previous[j] = current[j]
    }
  }

  return previous[b.length] ?? 0
}

function jaccardSimilarity(aTokens: Set<string>, bTokens: Set<string>): number {
  if (aTokens.size === 0 || bTokens.size === 0) {
    return 0
  }

  let intersection = 0
  for (const token of aTokens) {
    if (bTokens.has(token)) {
      intersection += 1
    }
  }

  const union = aTokens.size + bTokens.size - intersection
  return union <= 0 ? 0 : intersection / union
}

function computeSimilarity(
  externalNormalized: string,
  externalCompact: string,
  externalTokens: Set<string>,
  city: CanonicalCity
): number {
  const maxLen = Math.max(externalCompact.length, city.compactName.length)
  const distance =
    maxLen === 0 ? 0 : levenshteinDistance(externalCompact, city.compactName)
  const editScore = maxLen === 0 ? 1 : 1 - distance / maxLen
  const tokenScore = jaccardSimilarity(externalTokens, city.tokens)

  const includesBoost =
    externalCompact.includes(city.compactName) ||
    city.compactName.includes(externalCompact)
      ? 0.02
      : 0

  const weighted = editScore * 0.86 + tokenScore * 0.14 + includesBoost
  const best = Math.max(editScore, weighted, tokenScore * 0.94)

  return Number(Math.max(0, Math.min(1, best)).toFixed(4))
}

function generateGlogReference(externalCityId: string): string {
  return `GLOG-${externalCityId}`
}

async function getGlogToken(): Promise<string> {
  const company = await prisma.deliveryCompany.findUnique({
    where: { code: "GLOG" },
    select: { apiKeyEncrypted: true },
  })

  if (company?.apiKeyEncrypted) {
    try {
      const parsed = JSON.parse(company.apiKeyEncrypted) as {
        specialToken?: string
      }
      if (parsed.specialToken) {
        return parsed.specialToken
      }
    } catch {
      // Fallback to env below.
    }
  }

  if (process.env.GLOG_SPECIAL_TOKEN) {
    return process.env.GLOG_SPECIAL_TOKEN
  }

  throw new Error(
    "G-LOG token not found. Provide DeliveryCompany.apiKeyEncrypted.specialToken or GLOG_SPECIAL_TOKEN env var."
  )
}

async function fetchGlogCities(): Promise<GlogCityApiItem[]> {
  console.log("Fetching cities from G-LOG API...")

  const token = await getGlogToken()
  const response = await fetch(
    "https://app.glog.ma/api/client/get/list-villes",
    {
      headers: {
        "Special-Token": token,
      },
    }
  )

  if (!response.ok) {
    throw new Error(`G-LOG API error: HTTP ${response.status}`)
  }

  const payload = (await response.json()) as GlogCityResponse
  if (!payload?.data || !Array.isArray(payload.data)) {
    throw new Error("Invalid G-LOG response: missing data array")
  }

  return payload.data
}

function parseOverrideTarget(value: unknown): OverrideTarget | null {
  if (typeof value === "number" && Number.isInteger(value)) {
    return { cityId: value }
  }
  if (typeof value === "string") {
    return { cityName: value }
  }
  if (value && typeof value === "object") {
    const maybe = value as Record<string, unknown>
    const cityId = typeof maybe.cityId === "number" ? maybe.cityId : undefined
    const cityName =
      typeof maybe.cityName === "string" ? maybe.cityName : undefined
    if (cityId || cityName) {
      return { cityId, cityName }
    }
  }
  return null
}

function loadOverrides(overridesPath: string): ParsedOverrides {
  const byExternalId = new Map<string, OverrideTarget>()
  const byExternalName = new Map<string, OverrideTarget>()
  const invalidEntries: string[] = []

  if (!fs.existsSync(overridesPath)) {
    return { byExternalId, byExternalName, invalidEntries }
  }

  let raw = ""
  try {
    raw = fs.readFileSync(overridesPath, "utf8")
  } catch (error) {
    throw new Error(
      `Failed reading overrides file at ${overridesPath}: ${String(error)}`
    )
  }

  let parsed: OverrideSpec = {}
  try {
    parsed = JSON.parse(raw) as OverrideSpec
  } catch (error) {
    throw new Error(
      `Invalid JSON in overrides file at ${overridesPath}: ${String(error)}`
    )
  }

  for (const [externalId, target] of Object.entries(
    parsed.byExternalId ?? {}
  )) {
    const parsedTarget = parseOverrideTarget(target)
    if (!parsedTarget) {
      invalidEntries.push(`byExternalId.${externalId}`)
      continue
    }
    byExternalId.set(String(externalId), parsedTarget)
  }

  for (const [externalName, target] of Object.entries(
    parsed.byExternalName ?? {}
  )) {
    const parsedTarget = parseOverrideTarget(target)
    if (!parsedTarget) {
      invalidEntries.push(`byExternalName.${externalName}`)
      continue
    }
    byExternalName.set(normalizeForMatch(externalName), parsedTarget)
  }

  return { byExternalId, byExternalName, invalidEntries }
}

function buildCanonicalLookups(
  cities: Array<{ id: number; name: string; normalizedName: string }>
) {
  const canonicalCities: CanonicalCity[] = cities.map((city) => {
    const matchName = normalizeForMatch(city.name || city.normalizedName)
    return {
      id: city.id,
      name: city.name,
      normalizedName: city.normalizedName,
      matchName,
      compactName: compactName(matchName),
      tokens: tokenize(matchName),
    }
  })

  const byId = new Map<number, CanonicalCity>()
  const byNormalized = new Map<string, CanonicalCity[]>()

  for (const city of canonicalCities) {
    byId.set(city.id, city)

    const keys = new Set<string>([
      normalizeForMatch(city.name),
      normalizeForMatch(city.normalizedName),
      city.matchName,
    ])

    for (const key of keys) {
      if (!key) continue
      const existing = byNormalized.get(key)
      if (existing) {
        existing.push(city)
      } else {
        byNormalized.set(key, [city])
      }
    }
  }

  return { canonicalCities, byId, byNormalized }
}

function resolveOverrideCity(
  target: OverrideTarget,
  canonicalById: Map<number, CanonicalCity>,
  canonicalByNormalized: Map<string, CanonicalCity[]>
): CanonicalCity | null {
  if (target.cityId && canonicalById.has(target.cityId)) {
    return canonicalById.get(target.cityId) ?? null
  }
  if (target.cityName) {
    const normalized = normalizeForMatch(target.cityName)
    const candidates = canonicalByNormalized.get(normalized)
    if (candidates && candidates.length === 1) {
      return candidates[0] ?? null
    }
  }
  return null
}

function pickFuzzyCandidates(
  externalNormalized: string,
  canonicalCities: CanonicalCity[]
): FuzzyCandidate[] {
  const externalCompact = compactName(externalNormalized)
  const externalTokens = tokenize(externalNormalized)

  const scored: FuzzyCandidate[] = canonicalCities.map((city) => ({
    cityId: city.id,
    cityName: city.name,
    score: computeSimilarity(
      externalNormalized,
      externalCompact,
      externalTokens,
      city
    ),
  }))

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.cityName !== b.cityName) return a.cityName.localeCompare(b.cityName)
    return a.cityId - b.cityId
  })

  return scored.slice(0, 5)
}

function matchGlogCity(
  city: GlogCityApiItem,
  minScore: number,
  canonicalCities: CanonicalCity[],
  canonicalById: Map<number, CanonicalCity>,
  canonicalByNormalized: Map<string, CanonicalCity[]>,
  overrides: ParsedOverrides
): CityMatchResult {
  const externalCityId = String(city.id)
  const externalName = String(city.text ?? "").trim()
  const normalizedExternalName = normalizeForMatch(externalName)

  if (!externalName || !normalizedExternalName) {
    return {
      externalCityId,
      externalName,
      normalizedExternalName,
      matchType: "unmatched",
      canonicalCityId: null,
      canonicalCityName: null,
      score: null,
      reason: "empty_external_name",
    }
  }

  const override =
    overrides.byExternalId.get(externalCityId) ??
    overrides.byExternalName.get(normalizedExternalName)

  if (override) {
    const overrideCity = resolveOverrideCity(
      override,
      canonicalById,
      canonicalByNormalized
    )

    if (overrideCity) {
      return {
        externalCityId,
        externalName,
        normalizedExternalName,
        matchType: "override",
        canonicalCityId: overrideCity.id,
        canonicalCityName: overrideCity.name,
        score: 1,
      }
    }

    return {
      externalCityId,
      externalName,
      normalizedExternalName,
      matchType: "unmatched",
      canonicalCityId: null,
      canonicalCityName: null,
      score: null,
      reason: "invalid_override_target",
    }
  }

  const exactCandidates = canonicalByNormalized.get(normalizedExternalName)
  if (exactCandidates && exactCandidates.length === 1) {
    const exact = exactCandidates[0]
    return {
      externalCityId,
      externalName,
      normalizedExternalName,
      matchType: "exact",
      canonicalCityId: exact?.id ?? null,
      canonicalCityName: exact?.name ?? null,
      score: 1,
    }
  }

  if (exactCandidates && exactCandidates.length > 1) {
    return {
      externalCityId,
      externalName,
      normalizedExternalName,
      matchType: "ambiguous",
      canonicalCityId: null,
      canonicalCityName: null,
      score: null,
      reason: "multiple_exact_candidates",
      candidates: exactCandidates.slice(0, 5).map((candidate) => ({
        cityId: candidate.id,
        cityName: candidate.name,
        score: 1,
      })),
    }
  }

  const topCandidates = pickFuzzyCandidates(
    normalizedExternalName,
    canonicalCities
  )
  const best = topCandidates[0]
  const second = topCandidates[1]

  if (!best || best.score < minScore) {
    return {
      externalCityId,
      externalName,
      normalizedExternalName,
      matchType: "unmatched",
      canonicalCityId: null,
      canonicalCityName: null,
      score: best?.score ?? null,
      reason: "below_fuzzy_threshold",
      candidates: topCandidates,
    }
  }

  if (
    second &&
    second.score >= minScore &&
    best.score - second.score < AMBIGUITY_SCORE_GAP
  ) {
    return {
      externalCityId,
      externalName,
      normalizedExternalName,
      matchType: "ambiguous",
      canonicalCityId: null,
      canonicalCityName: null,
      score: best.score,
      reason: "multiple_close_fuzzy_candidates",
      candidates: topCandidates,
    }
  }

  return {
    externalCityId,
    externalName,
    normalizedExternalName,
    matchType: "fuzzy",
    canonicalCityId: best.cityId,
    canonicalCityName: best.cityName,
    score: best.score,
    candidates: topCandidates,
  }
}

function cloneWritableState(
  companyCities: ExistingCompanyCity[],
  deliveryFees: ExistingDeliveryFee[]
): WritableState {
  const companyCitiesByCityId = new Map<number, ExistingCompanyCity>()
  const companyCitiesByExternalId = new Map<string, ExistingCompanyCity>()
  for (const item of companyCities) {
    if (item.cityId !== null) {
      companyCitiesByCityId.set(item.cityId, { ...item })
    }
    if (item.externalCityId) {
      companyCitiesByExternalId.set(item.externalCityId, { ...item })
    }
  }

  const deliveryFeesByExternalId = new Map<string, ExistingDeliveryFee>()
  const deliveryFeesByReference = new Map<string, ExistingDeliveryFee>()
  const deliveryFeesByNormalizedName = new Map<string, ExistingDeliveryFee[]>()

  for (const fee of deliveryFees) {
    const copy = { ...fee }
    deliveryFeesByReference.set(copy.reference, copy)
    if (copy.externalCityId) {
      deliveryFeesByExternalId.set(copy.externalCityId, copy)
    }
    const key = normalizeForMatch(copy.city)
    if (key) {
      const existing = deliveryFeesByNormalizedName.get(key)
      if (existing) {
        existing.push(copy)
      } else {
        deliveryFeesByNormalizedName.set(key, [copy])
      }
    }
  }

  const syntheticCompanyCityId =
    companyCities.reduce((max, item) => Math.max(max, item.id), 0) + 1
  const syntheticFeeId =
    deliveryFees.reduce((max, item) => Math.max(max, item.id), 0) + 1

  return {
    companyCitiesByCityId,
    companyCitiesByExternalId,
    deliveryFeesByExternalId,
    deliveryFeesByReference,
    deliveryFeesByNormalizedName,
    syntheticCompanyCityId,
    syntheticFeeId,
  }
}

function initApplyStats(): ApplyStats {
  return {
    companyCity: { created: 0, updated: 0, skipped: 0 },
    deliveryFee: { created: 0, updated: 0, skipped: 0 },
    companyCityReasons: {},
    deliveryFeeReasons: {},
  }
}

function bumpReason(counter: Record<string, number>, reason: string) {
  counter[reason] = (counter[reason] ?? 0) + 1
}

function updateCompanyCityState(
  state: WritableState,
  next: ExistingCompanyCity,
  previous?: ExistingCompanyCity
) {
  if (
    previous?.externalCityId &&
    previous.externalCityId !== next.externalCityId
  ) {
    state.companyCitiesByExternalId.delete(previous.externalCityId)
  }

  if (previous && previous.cityId !== null && previous.cityId !== next.cityId) {
    state.companyCitiesByCityId.delete(previous.cityId)
  }

  if (next.cityId !== null) {
    state.companyCitiesByCityId.set(next.cityId, next)
  }

  if (next.externalCityId) {
    state.companyCitiesByExternalId.set(next.externalCityId, next)
  }
}

function updateDeliveryFeeState(
  state: WritableState,
  next: ExistingDeliveryFee,
  previous?: ExistingDeliveryFee
) {
  if (
    previous?.externalCityId &&
    previous.externalCityId !== next.externalCityId
  ) {
    state.deliveryFeesByExternalId.delete(previous.externalCityId)
  }

  if (previous && previous.city !== next.city) {
    const oldKey = normalizeForMatch(previous.city)
    const oldItems = state.deliveryFeesByNormalizedName.get(oldKey)
    if (oldItems) {
      const filtered = oldItems.filter((item) => item.id !== previous.id)
      if (filtered.length > 0) {
        state.deliveryFeesByNormalizedName.set(oldKey, filtered)
      } else {
        state.deliveryFeesByNormalizedName.delete(oldKey)
      }
    }
  }

  state.deliveryFeesByReference.set(next.reference, next)
  if (next.externalCityId) {
    state.deliveryFeesByExternalId.set(next.externalCityId, next)
  }

  const key = normalizeForMatch(next.city)
  if (key) {
    const existing = state.deliveryFeesByNormalizedName.get(key)
    if (!existing) {
      state.deliveryFeesByNormalizedName.set(key, [next])
      return
    }

    const index = existing.findIndex((item) => item.id === next.id)
    if (index >= 0) {
      existing[index] = next
    } else {
      existing.push(next)
    }
  }
}

async function applyCompanyCityMutation(params: {
  applyChanges: boolean
  companyId: number
  match: CityMatchResult
  state: WritableState
  stats: ApplyStats
  now: Date
}) {
  const { applyChanges, companyId, match, state, stats, now } = params
  const cityId = match.canonicalCityId
  if (!cityId) {
    return
  }

  const externalCityId = match.externalCityId
  const externalName = match.externalName

  const byCity = state.companyCitiesByCityId.get(cityId)
  const byExternal = state.companyCitiesByExternalId.get(externalCityId)

  if (
    byCity &&
    byCity.externalCityId &&
    byCity.externalCityId !== externalCityId
  ) {
    stats.companyCity.skipped += 1
    bumpReason(
      stats.companyCityReasons,
      "city_already_mapped_to_different_external_id"
    )
    return
  }

  if (byExternal && byExternal.cityId && byExternal.cityId !== cityId) {
    stats.companyCity.skipped += 1
    bumpReason(
      stats.companyCityReasons,
      "external_city_already_mapped_to_different_city"
    )
    return
  }

  if (byExternal && byExternal.cityId === null && !byCity) {
    if (applyChanges) {
      await prisma.deliveryCompanyCity.update({
        where: { id: byExternal.id },
        data: {
          cityId,
          externalCityId,
          externalName,
          isActive: true,
          lastSyncedAt: now,
        },
      })
    }

    updateCompanyCityState(
      state,
      {
        ...byExternal,
        cityId,
        externalCityId,
        externalName,
        isActive: true,
      },
      byExternal
    )
    stats.companyCity.updated += 1
    return
  }

  if (byCity) {
    const shouldUpdate =
      byCity.externalCityId !== externalCityId ||
      byCity.externalName !== externalName ||
      byCity.isActive !== true

    if (!shouldUpdate) {
      stats.companyCity.skipped += 1
      bumpReason(stats.companyCityReasons, "already_up_to_date")
      return
    }

    const nextState: ExistingCompanyCity = {
      ...byCity,
      externalCityId,
      externalName,
    }

    if (applyChanges) {
      await prisma.deliveryCompanyCity.upsert({
        where: {
          companyId_cityId: {
            companyId,
            cityId,
          },
        },
        create: {
          companyId,
          cityId,
          externalCityId,
          externalName,
          isActive: true,
          lastSyncedAt: now,
        },
        update: {
          externalCityId,
          externalName,
          isActive: true,
          lastSyncedAt: now,
        },
      })
    }

    updateCompanyCityState(state, nextState, byCity)
    stats.companyCity.updated += 1
    return
  }

  const created: ExistingCompanyCity = {
    id: state.syntheticCompanyCityId,
    companyId,
    cityId,
    externalCityId,
    externalName,
    isActive: true,
  }

  if (applyChanges) {
    const row = await prisma.deliveryCompanyCity.upsert({
      where: {
        companyId_cityId: {
          companyId,
          cityId,
        },
      },
      create: {
        companyId,
        cityId,
        externalCityId,
        externalName,
        isActive: true,
        lastSyncedAt: now,
      },
      update: {
        externalCityId,
        externalName,
        isActive: true,
        lastSyncedAt: now,
      },
      select: {
        id: true,
        companyId: true,
        cityId: true,
        externalCityId: true,
        externalName: true,
      },
    })
    created.id = row.id
  } else {
    state.syntheticCompanyCityId += 1
  }

  updateCompanyCityState(state, created)
  stats.companyCity.created += 1
}

async function applyUnmappedCompanyCityMutation(params: {
  applyChanges: boolean
  companyId: number
  match: CityMatchResult
  state: WritableState
  stats: ApplyStats
  now: Date
}) {
  const { applyChanges, companyId, match, state, stats, now } = params

  const externalCityId = match.externalCityId
  const externalName = match.externalName
  const byExternal = state.companyCitiesByExternalId.get(externalCityId)

  if (byExternal && byExternal.cityId !== null) {
    stats.companyCity.skipped += 1
    bumpReason(
      stats.companyCityReasons,
      "external_city_already_mapped_to_canonical_city"
    )
    return
  }

  if (byExternal) {
    const shouldUpdate =
      byExternal.externalName !== externalName || byExternal.isActive !== true

    if (!shouldUpdate) {
      stats.companyCity.skipped += 1
      bumpReason(stats.companyCityReasons, "already_up_to_date")
      return
    }

    if (applyChanges) {
      await prisma.deliveryCompanyCity.update({
        where: { id: byExternal.id },
        data: {
          externalName,
          isActive: true,
          lastSyncedAt: now,
        },
      })
    }

    updateCompanyCityState(
      state,
      {
        ...byExternal,
        externalName,
        isActive: true,
      },
      byExternal
    )

    stats.companyCity.updated += 1
    return
  }

  const created: ExistingCompanyCity = {
    id: state.syntheticCompanyCityId,
    companyId,
    cityId: null,
    externalCityId,
    externalName,
    isActive: true,
  }

  if (applyChanges) {
    const row = await prisma.deliveryCompanyCity.create({
      data: {
        companyId,
        cityId: null,
        externalCityId,
        externalName,
        isActive: true,
        lastSyncedAt: now,
      },
      select: {
        id: true,
        companyId: true,
        cityId: true,
        externalCityId: true,
        externalName: true,
      },
    })
    created.id = row.id
  } else {
    state.syntheticCompanyCityId += 1
  }

  updateCompanyCityState(state, created)
  stats.companyCity.created += 1
}

function pickExistingFee(
  state: WritableState,
  externalCityId: string,
  externalName: string,
  normalizedExternalName: string
): ExistingDeliveryFee | null {
  const byExternal = state.deliveryFeesByExternalId.get(externalCityId)
  if (byExternal) {
    return byExternal
  }

  const newReference = generateGlogReference(externalCityId)
  const byReference = state.deliveryFeesByReference.get(newReference)
  if (byReference) {
    return byReference
  }

  const legacyReference = `GLOG-${externalName}-${externalCityId}`
  const byLegacyReference = state.deliveryFeesByReference.get(legacyReference)
  if (byLegacyReference) {
    return byLegacyReference
  }

  const byName =
    state.deliveryFeesByNormalizedName.get(normalizedExternalName) ?? []
  if (byName.length === 1) {
    return byName[0] ?? null
  }

  return null
}

async function applyDeliveryFeeMutation(params: {
  applyChanges: boolean
  companyId: number
  match: CityMatchResult
  state: WritableState
  stats: ApplyStats
}) {
  const { applyChanges, companyId, match, state, stats } = params
  const cityId = match.canonicalCityId
  if (!cityId) {
    return
  }

  const externalCityId = match.externalCityId
  const externalName = match.externalName
  const normalizedExternalName = match.normalizedExternalName

  const existing = pickExistingFee(
    state,
    externalCityId,
    externalName,
    normalizedExternalName
  )

  if (existing) {
    if (
      existing.externalCityId &&
      existing.externalCityId !== externalCityId &&
      existing.cityId &&
      existing.cityId !== cityId
    ) {
      stats.deliveryFee.skipped += 1
      bumpReason(
        stats.deliveryFeeReasons,
        "existing_fee_conflicts_with_manual_mapping"
      )
      return
    }

    if (
      existing.cityId &&
      existing.cityId !== cityId &&
      existing.externalCityId !== externalCityId
    ) {
      stats.deliveryFee.skipped += 1
      bumpReason(
        stats.deliveryFeeReasons,
        "different_external_city_already_assigned"
      )
      return
    }

    const data: Partial<ExistingDeliveryFee> = {}
    let shouldUpdate = false

    if (existing.externalCityId !== externalCityId) {
      data.externalCityId = externalCityId
      shouldUpdate = true
    }
    if (existing.cityId !== cityId) {
      data.cityId = cityId
      shouldUpdate = true
    }
    if (
      existing.city !== externalName &&
      existing.externalCityId === externalCityId
    ) {
      data.city = externalName
      shouldUpdate = true
    }

    if (!shouldUpdate) {
      stats.deliveryFee.skipped += 1
      bumpReason(stats.deliveryFeeReasons, "already_up_to_date")
      return
    }

    const updated: ExistingDeliveryFee = {
      ...existing,
      externalCityId: data.externalCityId ?? existing.externalCityId,
      cityId: data.cityId ?? existing.cityId,
      city: data.city ?? existing.city,
    }

    if (applyChanges) {
      await prisma.deliveryFee.update({
        where: { id: existing.id },
        data: {
          externalCityId: data.externalCityId,
          cityId: data.cityId,
          city: data.city,
        },
      })
    }

    updateDeliveryFeeState(state, updated, existing)
    stats.deliveryFee.updated += 1
    return
  }

  const reference = generateGlogReference(externalCityId)
  const created: ExistingDeliveryFee = {
    id: state.syntheticFeeId,
    reference,
    city: externalName,
    cityId,
    companyId,
    externalCityId,
    fee: DEFAULT_DELIVERY_FEE,
    returnFee: DEFAULT_RETURN_FEE,
    deliveryType: DeliveryType.INTER_CITY,
  }

  if (applyChanges) {
    const row = await prisma.deliveryFee.create({
      data: {
        reference,
        city: externalName,
        cityId,
        companyId,
        externalCityId,
        fee: DEFAULT_DELIVERY_FEE,
        returnFee: DEFAULT_RETURN_FEE,
        isDefault: false,
        deliveryType: DeliveryType.INTER_CITY,
      },
      select: {
        id: true,
        reference: true,
        city: true,
        cityId: true,
        companyId: true,
        externalCityId: true,
        fee: true,
        returnFee: true,
        deliveryType: true,
      },
    })
    created.id = row.id
  } else {
    state.syntheticFeeId += 1
  }

  updateDeliveryFeeState(state, created)
  stats.deliveryFee.created += 1
}

async function simulateOrApply(params: {
  mode: RunMode
  companyId: number
  matches: CityMatchResult[]
  existingCompanyCities: ExistingCompanyCity[]
  existingFees: ExistingDeliveryFee[]
}): Promise<ApplyStats> {
  const { mode, companyId, matches, existingCompanyCities, existingFees } =
    params
  const applyChanges = mode === "apply"
  const stats = initApplyStats()
  const state = cloneWritableState(existingCompanyCities, existingFees)
  const now = new Date()

  for (const match of matches) {
    try {
      if (match.canonicalCityId) {
        await applyCompanyCityMutation({
          applyChanges,
          companyId,
          match,
          state,
          stats,
          now,
        })
      } else {
        await applyUnmappedCompanyCityMutation({
          applyChanges,
          companyId,
          match,
          state,
          stats,
          now,
        })
      }
    } catch (error) {
      stats.companyCity.skipped += 1
      bumpReason(stats.companyCityReasons, `error:${String(error)}`)
    }

    try {
      await applyDeliveryFeeMutation({
        applyChanges,
        companyId,
        match,
        state,
        stats,
      })
    } catch (error) {
      stats.deliveryFee.skipped += 1
      bumpReason(stats.deliveryFeeReasons, `error:${String(error)}`)
    }
  }

  return stats
}

function printReasonBreakdown(title: string, reasons: Record<string, number>) {
  const entries = Object.entries(reasons).sort((a, b) => b[1] - a[1])
  if (entries.length === 0) return
  console.log(`${title}:`)
  for (const [reason, count] of entries.slice(0, 8)) {
    console.log(`  - ${reason}: ${count}`)
  }
}

function printSamples(title: string, items: CityMatchResult[]) {
  if (items.length === 0) return

  console.log(title)
  for (const item of items.slice(0, SAMPLE_LIMIT)) {
    const candidateText = item.candidates
      ?.slice(0, 3)
      .map(
        (candidate) => `${candidate.cityName} (${candidate.score.toFixed(3)})`
      )
      .join(", ")

    const reasonPart = item.reason ? ` | reason=${item.reason}` : ""
    const scorePart =
      item.score !== null ? ` | score=${item.score.toFixed(3)}` : ""
    const candidatePart = candidateText ? ` | candidates=${candidateText}` : ""

    console.log(
      `  - extId=${item.externalCityId} | external="${item.externalName}"${scorePart}${reasonPart}${candidatePart}`
    )
  }
}

function printManualReviewList(title: string, items: CityMatchResult[]) {
  if (items.length === 0) return

  console.log(title)
  const sorted = [...items].sort((a, b) => {
    if (a.externalName !== b.externalName) {
      return a.externalName.localeCompare(b.externalName)
    }
    return a.externalCityId.localeCompare(b.externalCityId)
  })

  for (const item of sorted) {
    console.log(`  - ${item.externalCityId}: ${item.externalName}`)
  }
}

function printSummary(params: {
  mode: RunMode
  minScore: number
  fetchedCount: number
  overrideCount: number
  exactCount: number
  fuzzyCount: number
  ambiguous: CityMatchResult[]
  unmatched: CityMatchResult[]
  previewStats: ApplyStats
  applyStats: ApplyStats | null
  overridesPath: string
  overridesInvalidCount: number
}) {
  const {
    mode,
    minScore,
    fetchedCount,
    overrideCount,
    exactCount,
    fuzzyCount,
    ambiguous,
    unmatched,
    previewStats,
    applyStats,
    overridesPath,
    overridesInvalidCount,
  } = params

  console.log("")
  console.log("=== G-LOG City Import Summary ===")
  console.log(`Mode: ${mode}`)
  console.log(`Min fuzzy score: ${minScore}`)
  console.log(`Overrides file: ${overridesPath}`)
  console.log(`Overrides invalid entries: ${overridesInvalidCount}`)
  console.log("")

  console.log(`Total fetched: ${fetchedCount}`)
  console.log(`Override matched: ${overrideCount}`)
  console.log(`Exact matched: ${exactCount}`)
  console.log(`High-confidence fuzzy matched: ${fuzzyCount}`)
  console.log(`Ambiguous: ${ambiguous.length}`)
  console.log(`Unmatched: ${unmatched.length}`)
  console.log("")

  const stats = applyStats ?? previewStats
  const statsLabel = applyStats
    ? "Applied mutations"
    : "Planned mutations (dry-run)"

  console.log(`${statsLabel}:`)
  console.log(
    `  DeliveryCompanyCity -> created=${stats.companyCity.created}, updated=${stats.companyCity.updated}, skipped=${stats.companyCity.skipped}`
  )
  console.log(
    `  DeliveryFee         -> created=${stats.deliveryFee.created}, updated=${stats.deliveryFee.updated}, skipped=${stats.deliveryFee.skipped}`
  )
  console.log("")

  printReasonBreakdown(
    "DeliveryCompanyCity skip reasons",
    stats.companyCityReasons
  )
  printReasonBreakdown("DeliveryFee skip reasons", stats.deliveryFeeReasons)
  console.log("")

  printSamples("Ambiguous samples:", ambiguous)
  if (ambiguous.length > 0) {
    console.log("")
  }
  printSamples("Unmatched samples:", unmatched)

  if (ambiguous.length > 0 || unmatched.length > 0) {
    console.log("")
  }
  printManualReviewList("Manual review list - ambiguous:", ambiguous)
  if (ambiguous.length > 0 && unmatched.length > 0) {
    console.log("")
  }
  printManualReviewList("Manual review list - unmatched:", unmatched)
}

async function main() {
  const options = parseCliOptions(process.argv.slice(2))

  try {
    console.log("Starting G-LOG cities import")
    console.log("---------------------------")

    const glogCompany = await prisma.deliveryCompany.findUnique({
      where: { code: "GLOG" },
      select: { id: true, code: true },
    })

    if (!glogCompany) {
      throw new Error(
        "G-LOG company not found in DB. Seed company and statuses before running this script."
      )
    }

    const [
      fetchedCities,
      canonicalCityRows,
      existingCompanyCities,
      existingFees,
    ] = await Promise.all([
      fetchGlogCities(),
      prisma.city.findMany({
        where: { isActive: true },
        select: { id: true, name: true, normalizedName: true },
      }),
      prisma.deliveryCompanyCity.findMany({
        where: { companyId: glogCompany.id },
        select: {
          id: true,
          companyId: true,
          cityId: true,
          externalCityId: true,
          externalName: true,
          isActive: true,
        },
      }),
      prisma.deliveryFee.findMany({
        where: {
          companyId: glogCompany.id,
          deliveryType: DeliveryType.INTER_CITY,
        },
        select: {
          id: true,
          reference: true,
          city: true,
          cityId: true,
          companyId: true,
          externalCityId: true,
          fee: true,
          returnFee: true,
          deliveryType: true,
        },
      }),
    ])

    console.log(`Fetched ${fetchedCities.length} G-LOG cities`)
    console.log(`Loaded ${canonicalCityRows.length} canonical active cities`)
    console.log(
      `Loaded ${existingCompanyCities.length} existing G-LOG company-city mappings`
    )
    console.log(`Loaded ${existingFees.length} existing G-LOG delivery fees`)

    const overrides = loadOverrides(options.overridesPath)
    if (overrides.invalidEntries.length > 0) {
      console.log(
        `Overrides file has ${overrides.invalidEntries.length} invalid entries (ignored).`
      )
    }

    const { canonicalCities, byId, byNormalized } =
      buildCanonicalLookups(canonicalCityRows)

    const matches = fetchedCities.map((city) =>
      matchGlogCity(
        city,
        options.minScore,
        canonicalCities,
        byId,
        byNormalized,
        overrides
      )
    )

    const overrideMatches = matches.filter(
      (item) => item.matchType === "override"
    )
    const exactMatches = matches.filter((item) => item.matchType === "exact")
    const fuzzyMatches = matches.filter((item) => item.matchType === "fuzzy")
    const ambiguousMatches = matches.filter(
      (item) => item.matchType === "ambiguous"
    )
    const unmatchedMatches = matches.filter(
      (item) => item.matchType === "unmatched"
    )

    const actionableMatches = matches

    const previewStats = await simulateOrApply({
      mode: "dry-run",
      companyId: glogCompany.id,
      matches: actionableMatches,
      existingCompanyCities,
      existingFees,
    })

    let applyStats: ApplyStats | null = null
    if (options.mode === "apply") {
      applyStats = await simulateOrApply({
        mode: "apply",
        companyId: glogCompany.id,
        matches: actionableMatches,
        existingCompanyCities,
        existingFees,
      })
    }

    printSummary({
      mode: options.mode,
      minScore: options.minScore,
      fetchedCount: fetchedCities.length,
      overrideCount: overrideMatches.length,
      exactCount: exactMatches.length,
      fuzzyCount: fuzzyMatches.length,
      ambiguous: ambiguousMatches,
      unmatched: unmatchedMatches,
      previewStats,
      applyStats,
      overridesPath: options.overridesPath,
      overridesInvalidCount: overrides.invalidEntries.length,
    })

    if (options.mode === "dry-run") {
      console.log("")
      console.log("Dry-run complete. Re-run with --apply to persist changes.")
    } else {
      console.log("")
      console.log("Apply complete.")
    }
  } catch (error) {
    console.error("Import failed:", error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
