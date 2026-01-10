"use client"

import * as React from "react"
import { createContext, useContext } from "react"

export interface SellerContextValue {
  /** The effective seller ID (parent seller for team members) */
  effectiveSellerId: string
  /** The actual logged-in user ID */
  actorId: string
  /** Whether the current user is a team member */
  isTeamMember: boolean
  /** Parent seller info (only for team members) */
  parentSellerInfo: {
    id: string
    storeName: string | null
    firstName: string
    lastName: string
  } | null
  /** Team member info (only for team members) */
  teamMemberInfo: {
    displayName: string | null
    teamRoleName: string | null
  } | null
}

const SellerContext = createContext<SellerContextValue | null>(null)

interface SellerProviderProps {
  children: React.ReactNode
  value: SellerContextValue
}

export function SellerProvider({ children, value }: SellerProviderProps) {
  return (
    <SellerContext.Provider value={value}>{children}</SellerContext.Provider>
  )
}

export function useSellerContext() {
  const context = useContext(SellerContext)
  if (!context) {
    throw new Error("useSellerContext must be used within a SellerProvider")
  }
  return context
}

/**
 * Safe version that returns null if not in seller context
 * Use this when the component might be rendered outside seller dashboard
 */
export function useSellerContextSafe() {
  return useContext(SellerContext)
}
