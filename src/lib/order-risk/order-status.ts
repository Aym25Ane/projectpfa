import type { OrderStatus } from "@prisma/client"

export type RiskDecision = "NORMAL" | "FORCE_CONFIRMED"

export function resolveOrderStatusFromRisk(
  inputStatus: "NOT_CONFIRMED" | "FORCE_CONFIRMED" | "CONFIRMED",
  riskDecision: RiskDecision
): "NOT_CONFIRMED" | "FORCE_CONFIRMED" | "CONFIRMED" {
  if (inputStatus === "CONFIRMED") {
    return "CONFIRMED"
  }

  if (inputStatus === "FORCE_CONFIRMED") {
    return "FORCE_CONFIRMED"
  }

  return riskDecision === "FORCE_CONFIRMED"
    ? "FORCE_CONFIRMED"
    : "NOT_CONFIRMED"
}

export function isSellerEditableOrderStatus(status: OrderStatus): boolean {
  return (
    status === "NOT_CONFIRMED" ||
    status === "FORCE_CONFIRMED" ||
    status === "CONFIRMED"
  )
}
