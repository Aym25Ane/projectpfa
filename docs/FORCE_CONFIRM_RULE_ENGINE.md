# Force Confirm Rule Engine

This document explains how force-confirm policy evaluation works today in this codebase, including the exact behavior of `weight`.

## Quick Answer: When is FORCE_CONFIRMED applied?

Today, **FORCE_CONFIRMED is applied if at least one enabled rule matches**.

- A matched hard-trigger rule (`isHardTrigger = true`) forces it.
- A matched non-hard rule (`isHardTrigger = false`) also forces it.

So right now, `weight` is **not used as a minimum gate** to decide status.

## Where this is implemented

- Engine: `src/lib/order-risk/engine.ts`
- Main decision logic: `evaluateForceConfirmRisk(...)`

The key behavior is:

- rules are evaluated per active policy,
- matched rules are collected in `triggeredRules`,
- decision is:
  - `FORCE_CONFIRMED` if `hardTriggered` OR `triggeredRules.length > 0`
  - `NORMAL` otherwise.

That means any single matched rule currently triggers force confirm.

## Inputs evaluated by the engine

The engine receives:

- `customerId`
- `sellerId`

It loads all **active** policies that are either:

- `GLOBAL`, or
- `SELLER` scoped for the same seller.

Only rules with `enabled = true` are evaluated.

## Metrics supported

Each rule has a metric (`ruleType`) and operator/threshold.

- `PENDING_ORDERS`
  - count of orders in `NOT_CONFIRMED` + `FORCE_CONFIRMED`
- `IN_DELIVERY_ORDERS`
  - count of orders in `IN_DELIVERY`
- `RETURNED_ORDERS`
  - count of orders in `RETURNED`
- `REFUSED_DELIVERIES`
  - count of delivery orders where `currentInternalStatus = REFUSED`

If `windowDays` is set, counting is restricted to that rolling date window.

## Rule matching

A rule matches when:

`actual <operator> threshold`

Supported operators:

- `GTE` (`>=`)
- `GT` (`>`)
- `LTE` (`<=`)
- `LT` (`<`)
- `EQ` (`=`)

When a rule matches:

- it is added to `triggeredRules`,
- a human-readable reason is added,
- if `isHardTrigger = true`, `hardTriggered` becomes true,
- if `weight > 0`, it is added to `score`.

## What weight does today

`weight` currently affects only the returned `score` value.

- It helps rank/inspect risk intensity.
- It does **not** block or allow FORCE_CONFIRMED.

So there is no "minimum weight to apply status" in current logic.

## Practical implication

If you want strict behavior now, make the rule itself strict:

- use stronger thresholds/operators,
- keep low-risk templates disabled,
- activate only rules that should force confirmation.

Because any matched enabled rule will force confirm.

## Example scenarios

### Example A: One non-hard rule matches

- Rule: `RETURNED_ORDERS >= 3`, `isHardTrigger = false`, `weight = 4`
- Actual returned count: `3`

Result now:

- matched rules: 1
- score: 4
- decision: `FORCE_CONFIRMED` (because at least one rule matched)

### Example B: Multiple rules match

- Rule 1: `REFUSED_DELIVERIES >= 2`, hard trigger true, weight 10
- Rule 2: `PENDING_ORDERS >= 5`, hard trigger false, weight 3

Result now:

- matched rules: 2
- score: 13
- decision: `FORCE_CONFIRMED`

### Example C: No rules match

- matched rules: 0
- score: 0
- decision: `NORMAL`

## If you want weight-based gating (future enhancement)

If business wants "force only when score >= X", add a score threshold gate.

Suggested policy-level additions:

- `minScoreToForce` (integer, optional)
- keep `isHardTrigger` for immediate force conditions.

Then decision could be:

- `FORCE_CONFIRMED` if `hardTriggered`, OR
- `FORCE_CONFIRMED` if `score >= minScoreToForce`, OR
- `NORMAL` otherwise.

This would make `weight` materially control final status.

## Recommendations for current setup

Given current engine behavior:

1. Keep only one conservative global policy active.
2. Start with 1-2 strong rules (e.g. refusals/returns) rather than many soft rules.
3. Use 30-60 day windows to avoid overreacting to old behavior.
4. Use disabled policies as templates; activate after review.
5. Monitor forced-confirm volume weekly and adjust thresholds.

## Debug checklist

When a user asks "why was this order forced?":

1. Inspect `OrderRiskAssessment` row for that order.
2. Check `decision`, `triggeredRules`, `metricsSnapshot`, and `score`.
3. Confirm which active policy/rules were enabled at that time.
4. Verify counts against window days and scope (`GLOBAL` vs `SELLER`).

---

If you want, we can add phase 2 where score threshold is configurable and weight becomes a true decision gate.

_Deployment note: migration metadata has been reconciled for production to avoid duplicate enum/type creation errors during `prisma migrate deploy`._

## Vercel + Neon migration lock note

If `prisma migrate deploy` fails in Vercel with `P1002` and `pg_advisory_lock(...)` timeout, this usually means a transient lock/contention issue while another process is still holding Prisma's advisory lock.

This repository now uses a Vercel build wrapper (`scripts/vercel-build.js`) that:

- maps Vercel Neon env vars to `DATABASE_URL` / `DATABASE_URL_UNPOOLED` when needed,
- retries `prisma migrate deploy` when the failure is specifically advisory-lock timeout,
- runs the app build only after migrations succeed.
