// More info: https://nextjs.org/docs/app/building-your-application/routing/internationalization#localization
import "server-only"

import { readFile, readdir } from "node:fs/promises"
import path from "node:path"

import type enAuth from "@/data/dictionaries/en/auth.json"
import type enCommon from "@/data/dictionaries/en/common.json"
import type enAdmin from "@/data/dictionaries/en/dashboards/admin.json"
import type enAdminBl from "@/data/dictionaries/en/dashboards/admin-bl.json"
import type enAdminDelivery from "@/data/dictionaries/en/dashboards/admin-delivery.json"
import type enSeller from "@/data/dictionaries/en/dashboards/seller.json"
import type enWarehouse from "@/data/dictionaries/en/dashboards/warehouse.json"
import type enWarehouseBl from "@/data/dictionaries/en/dashboards/warehouse-bl.json"
import type enWarehouseDelivery from "@/data/dictionaries/en/dashboards/warehouse-delivery.json"
import type enEmails from "@/data/dictionaries/en/emails.json"
import type enDelivery from "@/data/dictionaries/en/delivery.json"
import type enDeliveryExtra from "@/data/dictionaries/en/delivery-extra.json"
import type { LocaleType } from "@/types"

type DictionaryObject = Record<string, unknown>

type DictionaryType = typeof enCommon &
  typeof enSeller &
  typeof enAdmin &
  typeof enAdminBl &
  typeof enAdminDelivery &
  typeof enWarehouse &
  typeof enWarehouseBl &
  typeof enWarehouseDelivery &
  typeof enAuth &
  typeof enEmails &
  typeof enDelivery &
  typeof enDeliveryExtra

const dictionaryCache = new Map<LocaleType, DictionaryType>()

function isPlainObject(value: unknown): value is DictionaryObject {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.prototype.toString.call(value) === "[object Object]"
  )
}

function deepMerge<T extends DictionaryObject, S extends DictionaryObject>(
  target: T,
  source: S
): T & S {
  const output = { ...target } as DictionaryObject

  for (const [key, value] of Object.entries(source)) {
    const existingValue = output[key]

    if (Array.isArray(existingValue) && Array.isArray(value)) {
      output[key] = [...existingValue, ...value]
      continue
    }

    if (isPlainObject(existingValue) && isPlainObject(value)) {
      output[key] = deepMerge(existingValue, value)
      continue
    }

    output[key] = value
  }

  return output as T & S
}

export async function getDictionary(locale: LocaleType) {
  const isProduction = process.env.NODE_ENV === "production"

  if (isProduction) {
    const cached = dictionaryCache.get(locale)

    if (cached) {
      return cached
    }
  }

  const localeBasePath = path.join(
    process.cwd(),
    "src",
    "data",
    "dictionaries",
    locale
  )

  const jsonFilePaths = await collectJsonFiles(localeBasePath)

  if (jsonFilePaths.length === 0) {
    throw new Error(`No dictionary modules found for locale "${locale}"`)
  }

  const modules = await Promise.all(
    jsonFilePaths
      .sort((fileA, fileB) => fileA.localeCompare(fileB))
      .map(async (filePath) => parseJsonFile(filePath))
  )

  const dictionary = modules.reduce<DictionaryObject>((accumulator, module) => {
    return deepMerge(accumulator, module)
  }, {}) as DictionaryType

  if (isProduction) {
    dictionaryCache.set(locale, dictionary)
  }

  return dictionary
}

export type { DictionaryType }

async function collectJsonFiles(directory: string): Promise<string[]> {
  let dirEntries

  try {
    dirEntries = await readdir(directory, { withFileTypes: true })
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(
        `Dictionary directory not found for locale at: ${directory}`
      )
    }

    throw error
  }

  const discoveredFiles = await Promise.all(
    dirEntries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name)

      if (entry.isDirectory()) {
        return collectJsonFiles(entryPath)
      }

      if (entry.isFile() && entry.name.endsWith(".json")) {
        return [entryPath]
      }

      return []
    })
  )

  return discoveredFiles.flat()
}

async function parseJsonFile(filePath: string): Promise<DictionaryObject> {
  const fileContents = await readFile(filePath, "utf-8")

  try {
    return JSON.parse(fileContents) as DictionaryObject
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error"

    throw new Error(
      `Failed to parse dictionary JSON file: ${filePath}. ${reason}`
    )
  }
}
