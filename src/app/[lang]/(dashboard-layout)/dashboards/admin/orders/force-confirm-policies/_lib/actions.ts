"use server"

import { revalidatePath } from "next/cache"

import type { Prisma } from "@prisma/client"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  deleteForceConfirmPolicySchema,
  upsertForceConfirmPolicySchema,
} from "./validations"

const FORCE_POLICIES_PATH = "/dashboards/admin/orders/force-confirm-policies"

export async function upsertForceConfirmPolicy(input: unknown) {
  await requirePermission("orders:force-confirm:manage")

  const parsed = upsertForceConfirmPolicySchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    }
  }

  const payload = parsed.data

  try {
    const saved = await db.$transaction(async (tx) => {
      if (payload.id) {
        return tx.forceConfirmPolicy.update({
          where: { id: payload.id },
          data: {
            name: payload.name,
            scope: payload.scope,
            sellerId: payload.scope === "SELLER" ? payload.sellerId : null,
            isActive: payload.isActive,
            notes: payload.notes ?? null,
            version: { increment: 1 },
            rules: {
              deleteMany: {},
              create: payload.rules.map((rule) => ({
                ruleType: rule.ruleType,
                operator: rule.operator,
                threshold: rule.threshold,
                returnedStatuses: rule.returnedStatuses,
                windowDays: rule.windowDays,
                isHardTrigger: rule.isHardTrigger,
                weight: rule.weight,
                enabled: rule.enabled,
              })),
            },
          },
        })
      }

      const activePolicyWhere: Prisma.ForceConfirmPolicyWhereInput =
        payload.scope === "GLOBAL"
          ? { scope: "GLOBAL", isActive: true }
          : {
              scope: "SELLER",
              sellerId: payload.sellerId,
              isActive: true,
            }

      if (payload.isActive) {
        await tx.forceConfirmPolicy.updateMany({
          where: activePolicyWhere,
          data: { isActive: false },
        })
      }

      return tx.forceConfirmPolicy.create({
        data: {
          name: payload.name,
          scope: payload.scope,
          sellerId: payload.scope === "SELLER" ? payload.sellerId : null,
          isActive: payload.isActive,
          notes: payload.notes ?? null,
          rules: {
            create: payload.rules.map((rule) => ({
              ruleType: rule.ruleType,
              operator: rule.operator,
              threshold: rule.threshold,
              returnedStatuses: rule.returnedStatuses,
              windowDays: rule.windowDays,
              isHardTrigger: rule.isHardTrigger,
              weight: rule.weight,
              enabled: rule.enabled,
            })),
          },
        },
      })
    })

    revalidatePath(FORCE_POLICIES_PATH)

    return {
      success: true,
      policyId: saved.id,
      error: null,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save policy",
    }
  }
}

export async function deleteForceConfirmPolicy(input: unknown) {
  await requirePermission("orders:force-confirm:manage")

  const parsed = deleteForceConfirmPolicySchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid policy id",
    }
  }

  try {
    await db.forceConfirmPolicy.delete({
      where: { id: parsed.data.id },
    })

    revalidatePath(FORCE_POLICIES_PATH)

    return {
      success: true,
      error: null,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete policy",
    }
  }
}
