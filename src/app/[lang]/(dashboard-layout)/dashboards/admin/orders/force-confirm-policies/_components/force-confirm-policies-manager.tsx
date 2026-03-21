"use client"

import * as React from "react"
import { CircleHelp } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  deleteForceConfirmPolicy,
  upsertForceConfirmPolicy,
} from "../_lib/actions"

type ForceConfirmRuleType =
  | "PENDING_ORDERS"
  | "IN_DELIVERY_ORDERS"
  | "RETURNED_ORDERS"
  | "REFUSED_DELIVERIES"

type ForceConfirmOperator = "GTE" | "GT" | "LTE" | "LT" | "EQ"
type ForceConfirmScope = "GLOBAL" | "SELLER"

type SellerOption = {
  id: string
  firstName: string
  lastName: string
  storeName: string | null
  email: string
}

type PolicyRule = {
  id: string
  ruleType: ForceConfirmRuleType
  operator: ForceConfirmOperator
  threshold: number
  returnedStatuses?: string[]
  windowDays: number | null
  isHardTrigger: boolean
  weight: number
  enabled: boolean
}

const RETURNED_STATUS_OPTIONS = [
  "RETURNED",
  "REFUSED",
  "CANCELLED",
  "NOT_PAID",
  "REIMBURSED",
  "CANCELLED_TEAM",
  "DAMAGED",
  "BAM_SEIZED",
] as const

type PolicyItem = {
  id: string
  name: string
  scope: ForceConfirmScope
  sellerId: string | null
  isActive: boolean
  version: number
  notes: string | null
  rules: PolicyRule[]
}

const RULE_TYPES: Array<{ value: ForceConfirmRuleType; label: string }> = [
  { value: "PENDING_ORDERS", label: "Pending orders" },
  { value: "IN_DELIVERY_ORDERS", label: "In delivery orders" },
  { value: "RETURNED_ORDERS", label: "Returned orders" },
  { value: "REFUSED_DELIVERIES", label: "Refused deliveries" },
]

const OPERATORS: Array<{ value: ForceConfirmOperator; label: string }> = [
  { value: "GTE", label: ">=" },
  { value: "GT", label: ">" },
  { value: "LTE", label: "<=" },
  { value: "LT", label: "<" },
  { value: "EQ", label: "=" },
]

function createDefaultRule() {
  return {
    ruleType: "RETURNED_ORDERS" as ForceConfirmRuleType,
    operator: "GTE" as ForceConfirmOperator,
    threshold: 1,
    returnedStatuses: ["RETURNED", "REFUSED", "CANCELLED", "NOT_PAID"],
    windowDays: "",
    isHardTrigger: true,
    weight: 0,
    enabled: true,
  }
}

type EditableRule = ReturnType<typeof createDefaultRule>

function FieldLabel({
  htmlFor,
  text,
  help,
}: {
  htmlFor?: string
  text: string
  help?: string
}) {
  return (
    <Label htmlFor={htmlFor} className="inline-flex items-center gap-1.5">
      <span>{text}</span>
      {help ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              tabIndex={-1}
              aria-label={text}
              className="text-muted-foreground hover:text-foreground"
            >
              <CircleHelp className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs text-xs">
            {help}
          </TooltipContent>
        </Tooltip>
      ) : null}
    </Label>
  )
}

export function ForceConfirmPoliciesManager({
  initialPolicies,
  sellers,
  dictionary,
}: {
  initialPolicies: PolicyItem[]
  sellers: SellerOption[]
  dictionary?: any
}) {
  const [policies, setPolicies] = React.useState(initialPolicies)
  const [isSaving, startSaving] = React.useTransition()
  const [isDeleting, startDeleting] = React.useTransition()
  const [editingPolicyId, setEditingPolicyId] = React.useState<string | null>(
    null
  )

  const [name, setName] = React.useState("")
  const [scope, setScope] = React.useState<ForceConfirmScope>("GLOBAL")
  const [sellerId, setSellerId] = React.useState("")
  const [isActive, setIsActive] = React.useState(false)
  const [notes, setNotes] = React.useState("")
  const [rules, setRules] = React.useState<EditableRule[]>([
    createDefaultRule(),
  ])
  const [error, setError] = React.useState<string | null>(null)

  function resetForm() {
    setEditingPolicyId(null)
    setName("")
    setScope("GLOBAL")
    setSellerId("")
    setIsActive(false)
    setNotes("")
    setRules([createDefaultRule()])
    setError(null)
  }

  function beginEdit(policy: PolicyItem) {
    setEditingPolicyId(policy.id)
    setName(policy.name)
    setScope(policy.scope)
    setSellerId(policy.sellerId ?? "")
    setIsActive(policy.isActive)
    setNotes(policy.notes ?? "")
    setRules(
      policy.rules.length
        ? policy.rules.map((rule) => ({
            ruleType: rule.ruleType,
            operator: rule.operator,
            threshold: rule.threshold,
            returnedStatuses:
              rule.returnedStatuses && rule.returnedStatuses.length > 0
                ? rule.returnedStatuses
                : ["RETURNED", "REFUSED", "CANCELLED", "NOT_PAID"],
            windowDays:
              rule.windowDays === null || rule.windowDays === undefined
                ? ""
                : String(rule.windowDays),
            isHardTrigger: rule.isHardTrigger,
            weight: rule.weight,
            enabled: rule.enabled,
          }))
        : [createDefaultRule()]
    )
  }

  function upsertRule(index: number, patch: Partial<EditableRule>) {
    setRules((previous) =>
      previous.map((rule, currentIndex) =>
        currentIndex === index ? { ...rule, ...patch } : rule
      )
    )
  }

  function removeRule(index: number) {
    setRules((previous) =>
      previous.length === 1
        ? previous
        : previous.filter((_, currentIndex) => currentIndex !== index)
    )
  }

  function submitPolicy(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    startSaving(async () => {
      const response = await upsertForceConfirmPolicy({
        id: editingPolicyId ?? undefined,
        name,
        scope,
        sellerId: scope === "SELLER" ? sellerId : null,
        isActive,
        notes,
        rules,
      })

      if (!response.success) {
        setError(response.error ?? "Failed to save policy")
        return
      }

      window.location.reload()
    })
  }

  function removePolicy(id: string) {
    setError(null)
    startDeleting(async () => {
      const response = await deleteForceConfirmPolicy({ id })
      if (!response.success) {
        setError(response.error ?? "Failed to delete policy")
        return
      }

      setPolicies((previous) => previous.filter((policy) => policy.id !== id))
      if (editingPolicyId === id) resetForm()
    })
  }

  return (
    <Tabs defaultValue="manage" className="space-y-6">
      <TabsList className="h-auto flex-wrap justify-start gap-1 bg-transparent p-0">
        <TabsTrigger value="manage">
          {dictionary?.tabs?.manage ?? "Manage Policies"}
        </TabsTrigger>
        <TabsTrigger value="documentation">
          {dictionary?.tabs?.documentation ?? "Documentation"}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="manage" className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-lg border bg-card p-4">
            <h2 className="text-lg font-semibold">
              {dictionary?.list?.title ?? "Existing Policies"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {dictionary?.list?.description ??
                "Global and seller-scoped rules used to auto-flag Force Confirmed."}
            </p>

            <div className="mt-4 space-y-3">
              {policies.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {dictionary?.list?.empty ?? "No policies yet."}
                </p>
              ) : (
                policies.map((policy) => (
                  <div key={policy.id} className="rounded-md border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{policy.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {policy.scope} •{" "}
                          {policy.isActive ? "Active" : "Inactive"}
                          {policy.sellerId
                            ? ` • Seller: ${policy.sellerId}`
                            : ""}{" "}
                          • v{policy.version}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {policy.rules.length} rule(s)
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => beginEdit(policy)}
                        >
                          {dictionary?.actions?.edit ?? "Edit"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => removePolicy(policy.id)}
                          disabled={isDeleting}
                        >
                          {dictionary?.actions?.delete ?? "Delete"}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {editingPolicyId
                  ? (dictionary?.form?.editTitle ?? "Edit Policy")
                  : (dictionary?.form?.createTitle ?? "Create Policy")}
              </h2>
              {editingPolicyId ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetForm}
                >
                  {dictionary?.form?.cancelEdit ?? "Cancel edit"}
                </Button>
              ) : null}
            </div>

            <form className="mt-4 space-y-4" onSubmit={submitPolicy}>
              <div className="space-y-2">
                <FieldLabel
                  htmlFor="policy-name"
                  text={dictionary?.form?.policyName ?? "Policy name"}
                  help={dictionary?.form?.help?.policyName}
                />
                <Input
                  id="policy-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  minLength={2}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel
                    text={dictionary?.form?.scope ?? "Scope"}
                    help={dictionary?.form?.help?.scope}
                  />
                  <Select
                    value={scope}
                    onValueChange={(value) =>
                      setScope(value as ForceConfirmScope)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GLOBAL">Global</SelectItem>
                      <SelectItem value="SELLER">Seller</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <FieldLabel
                    text={
                      dictionary?.form?.sellerScope ??
                      "Seller (for SELLER scope)"
                    }
                    help={dictionary?.form?.help?.sellerScope}
                  />
                  <Select
                    value={sellerId || "none"}
                    onValueChange={(value) =>
                      setSellerId(value === "none" ? "" : value)
                    }
                    disabled={scope !== "SELLER"}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          dictionary?.form?.selectSeller ?? "Select seller"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">
                        {dictionary?.form?.none ?? "None"}
                      </SelectItem>
                      {sellers.map((seller) => (
                        <SelectItem key={seller.id} value={seller.id}>
                          {seller.storeName ??
                            `${seller.firstName} ${seller.lastName}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <FieldLabel
                  htmlFor="policy-notes"
                  text={dictionary?.form?.notes ?? "Notes"}
                  help={dictionary?.form?.help?.notes}
                />
                <Textarea
                  id="policy-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                />
              </div>

              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <p className="text-sm font-medium">
                    {dictionary?.form?.activePolicyTitle ?? "Active policy"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {dictionary?.form?.activePolicyDescription ??
                      "Only one active policy per scope target should be enabled."}
                  </p>
                </div>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-1.5">
                    <h3 className="text-sm font-semibold">
                      {dictionary?.form?.rulesTitle ?? "Rules"}
                    </h3>
                    {dictionary?.form?.help?.rulesTitle ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            tabIndex={-1}
                            aria-label={dictionary?.form?.rulesTitle ?? "Rules"}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <CircleHelp className="h-3.5 w-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs text-xs">
                          {dictionary?.form?.help?.rulesTitle}
                        </TooltipContent>
                      </Tooltip>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setRules((previous) => [...previous, createDefaultRule()])
                    }
                  >
                    {dictionary?.form?.addRule ?? "Add rule"}
                  </Button>
                </div>

                {rules.map((rule, index) => (
                  <div key={index} className="space-y-3 rounded-md border p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <FieldLabel
                          text={dictionary?.form?.metric ?? "Metric"}
                          help={dictionary?.form?.help?.metric}
                        />
                        <Select
                          value={rule.ruleType}
                          onValueChange={(value) =>
                            upsertRule(index, {
                              ruleType: value as ForceConfirmRuleType,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {RULE_TYPES.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {rule.ruleType === "RETURNED_ORDERS" ? (
                          <div className="rounded-md border p-2">
                            <p className="mb-2 text-xs font-medium text-muted-foreground">
                              {dictionary?.form?.returnedStatuses ??
                                "Count these return statuses"}
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              {RETURNED_STATUS_OPTIONS.map((status) => {
                                const checked = (
                                  rule.returnedStatuses ?? []
                                ).includes(status)

                                return (
                                  <label
                                    key={status}
                                    className="flex items-center gap-2 text-xs"
                                  >
                                    <Checkbox
                                      checked={checked}
                                      onCheckedChange={(nextChecked) => {
                                        const current =
                                          rule.returnedStatuses ?? []
                                        const next = nextChecked
                                          ? Array.from(
                                              new Set([...current, status])
                                            )
                                          : current.filter(
                                              (item) => item !== status
                                            )

                                        upsertRule(index, {
                                          returnedStatuses: next,
                                        })
                                      }}
                                    />
                                    <span>
                                      {dictionary?.form?.returnedStatusLabels?.[
                                        status
                                      ] ?? status}
                                    </span>
                                  </label>
                                )
                              })}
                            </div>
                          </div>
                        ) : null}
                      </div>

                      <div className="space-y-2">
                        <FieldLabel
                          text={dictionary?.form?.operator ?? "Operator"}
                          help={dictionary?.form?.help?.operator}
                        />
                        <Select
                          value={rule.operator}
                          onValueChange={(value) =>
                            upsertRule(index, {
                              operator: value as ForceConfirmOperator,
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {OPERATORS.map((option) => (
                              <SelectItem
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-2">
                        <FieldLabel
                          text={dictionary?.form?.threshold ?? "Threshold"}
                          help={dictionary?.form?.help?.threshold}
                        />
                        <Input
                          type="number"
                          min={0}
                          value={rule.threshold}
                          onChange={(event) =>
                            upsertRule(index, {
                              threshold: Number(event.target.value || 0),
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <FieldLabel
                          text={
                            dictionary?.form?.windowDays ??
                            "Window days (optional)"
                          }
                          help={dictionary?.form?.help?.windowDays}
                        />
                        <Input
                          type="number"
                          min={1}
                          value={rule.windowDays}
                          onChange={(event) =>
                            upsertRule(index, {
                              windowDays: event.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <FieldLabel
                          text={dictionary?.form?.weight ?? "Weight"}
                          help={dictionary?.form?.help?.weight}
                        />
                        <Input
                          type="number"
                          min={0}
                          value={rule.weight}
                          onChange={(event) =>
                            upsertRule(index, {
                              weight: Number(event.target.value || 0),
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={rule.enabled}
                          onCheckedChange={(enabled) =>
                            upsertRule(index, { enabled })
                          }
                        />
                        <span className="text-sm">
                          {dictionary?.form?.ruleEnabled ?? "Rule enabled"}
                        </span>
                        {dictionary?.form?.help?.ruleEnabled ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                tabIndex={-1}
                                className="text-muted-foreground hover:text-foreground"
                              >
                                <CircleHelp className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent
                              side="top"
                              className="max-w-xs text-xs"
                            >
                              {dictionary?.form?.help?.ruleEnabled}
                            </TooltipContent>
                          </Tooltip>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={rule.isHardTrigger}
                          onCheckedChange={(isHardTrigger) =>
                            upsertRule(index, { isHardTrigger })
                          }
                        />
                        <span className="text-sm">
                          {dictionary?.form?.hardTrigger ?? "Hard trigger"}
                        </span>
                        {dictionary?.form?.help?.hardTrigger ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                tabIndex={-1}
                                className="text-muted-foreground hover:text-foreground"
                              >
                                <CircleHelp className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent
                              side="top"
                              className="max-w-xs text-xs"
                            >
                              {dictionary?.form?.help?.hardTrigger}
                            </TooltipContent>
                          </Tooltip>
                        ) : null}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeRule(index)}
                        disabled={rules.length === 1}
                      >
                        {dictionary?.form?.removeRule ?? "Remove"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {error ? (
                <p className="text-sm text-destructive">{error}</p>
              ) : null}

              <Button type="submit" disabled={isSaving || isDeleting}>
                {isSaving
                  ? (dictionary?.form?.saving ?? "Saving...")
                  : editingPolicyId
                    ? (dictionary?.form?.updateButton ?? "Update policy")
                    : (dictionary?.form?.createButton ?? "Create policy")}
              </Button>
            </form>
          </section>
        </div>
      </TabsContent>

      <TabsContent value="documentation" className="space-y-4">
        <section className="rounded-lg border bg-card p-4">
          <h2 className="text-lg font-semibold">
            {dictionary?.docs?.title ?? "How to create a Force Confirm policy"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {dictionary?.docs?.intro ??
              "Use this checklist to create reliable risk rules and avoid over-blocking orders."}
          </p>

          <div className="mt-4 space-y-3 text-sm">
            <p>
              <strong>1.</strong>{" "}
              {dictionary?.docs?.steps?.step1Title ?? "Choose scope"}:{" "}
              {dictionary?.docs?.steps?.step1Body ??
                "Use GLOBAL for platform-wide behavior or SELLER for a specific seller profile."}
            </p>
            <p>
              <strong>2.</strong>{" "}
              {dictionary?.docs?.steps?.step2Title ?? "Name and notes"}:{" "}
              {dictionary?.docs?.steps?.step2Body ??
                "Use clear names like 'High returns - 30d' and record why this policy exists."}
            </p>
            <p>
              <strong>3.</strong>{" "}
              {dictionary?.docs?.steps?.step3Title ?? "Add rules"}:{" "}
              {dictionary?.docs?.steps?.step3Body ??
                "Pick metric, operator, threshold, and optional window days. Start with one hard trigger rule."}
            </p>
            <p>
              <strong>4.</strong>{" "}
              {dictionary?.docs?.steps?.step4Title ?? "Activate carefully"}:{" "}
              {dictionary?.docs?.steps?.step4Body ??
                "Enable the policy only after verifying thresholds against recent real orders."}
            </p>
            <p>
              <strong>5.</strong>{" "}
              {dictionary?.docs?.steps?.step5Title ?? "Monitor outcomes"}:{" "}
              {dictionary?.docs?.steps?.step5Body ??
                "Review forced confirmations and refusal rates weekly, then tune thresholds."}
            </p>
          </div>

          <div className="mt-5 rounded-md border bg-muted/40 p-3 text-sm">
            <p className="font-medium">
              {dictionary?.docs?.metrics?.title ?? "Metric definitions"}
            </p>
            <ul className="mt-2 list-disc space-y-1 ps-5">
              <li>
                {dictionary?.docs?.metrics?.pending ??
                  "Pending orders: NOT_CONFIRMED and FORCE_CONFIRMED orders."}
              </li>
              <li>
                {dictionary?.docs?.metrics?.inDelivery ??
                  "In delivery orders: currently in IN_DELIVERY status."}
              </li>
              <li>
                {dictionary?.docs?.metrics?.returned ??
                  "Returned orders: parent orders in RETURNED status."}
              </li>
              <li>
                {dictionary?.docs?.metrics?.refused ??
                  "Refused deliveries: delivery orders with internal status REFUSED."}
              </li>
            </ul>
          </div>

          <div className="mt-4 rounded-md border bg-muted/40 p-3 text-sm">
            <p className="font-medium">
              {dictionary?.docs?.weight?.title ?? "How Weight works"}
            </p>
            <p className="mt-1 text-muted-foreground">
              {dictionary?.docs?.weight?.intro ??
                "Weight affects score-based rules only. It does not override hard-trigger rules."}
            </p>
            <ul className="mt-2 list-disc space-y-1 ps-5">
              <li>
                {dictionary?.docs?.weight?.point1 ??
                  "When a non-hard rule matches, its weight is added to the risk score."}
              </li>
              <li>
                {dictionary?.docs?.weight?.point2 ??
                  "Higher weight means that rule contributes more to force-confirm decisions."}
              </li>
              <li>
                {dictionary?.docs?.weight?.point3 ??
                  "If hard trigger is enabled, that rule can force confirm immediately regardless of weight."}
              </li>
            </ul>
            <p className="mt-3 rounded-md border bg-background p-2 text-xs">
              {dictionary?.docs?.weight?.example ??
                "Example: Rule A (Returned Orders) has weight 3 and Rule B (In Delivery Orders) has weight 5. If both match, total added score is 8."}
            </p>
          </div>

          <div className="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">
              {dictionary?.docs?.tips?.title ?? "Best practices"}
            </p>
            <p className="mt-1">
              -{" "}
              {dictionary?.docs?.tips?.one ??
                "Avoid very low thresholds in GLOBAL scope."}
            </p>
            <p>
              -{" "}
              {dictionary?.docs?.tips?.two ??
                "Prefer windows (7/30/90 days) for consistent behavior."}
            </p>
            <p>
              -{" "}
              {dictionary?.docs?.tips?.three ??
                "Document every policy change in notes for auditability."}
            </p>
          </div>
        </section>
      </TabsContent>
    </Tabs>
  )
}
