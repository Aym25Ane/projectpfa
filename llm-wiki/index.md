# LLM Wiki Index

Use this file as the entry point for agent sessions.

## Core

- [Project Overview](./project-overview.md) - Product purpose, stack, and system boundaries.
- [Architecture](./architecture.md) - High-level runtime/data architecture and module layout.
- [Workflows](./workflows.md) - Common operational flows and where to find implementation.
- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md) - Main stock, warehouse stock, transfers, and delivery-coupled warehouse behavior.
- [Seller Order Creation Flow](./seller-order-creation-flow.md) - Current seller dashboard order path and shared admin order stack.
- [Seller Customers Page](./seller-customers-page.md) - Seller-scoped CRM-style customer directory, query contract, and detail drawer behavior.
- [Seller Overview KPI Design](./seller-overview-kpi-design.md) - Seller overview KPI layout, metric definitions, and data/query contract.
- [Seller Inventory Filter Surface](./seller-inventory-filter-surface.md) - Seller inventory search/filter query contract and compact inline toolbar layout.
- [Fulfillment Routing Evolution Notes](./fulfillment-routing-evolution-notes.md) - Impact map and design options for main-stock fulfillment and smart warehouse routing.
- [Main Warehouse Strategy](./main-warehouse-strategy.md) - Selected architecture for treating central stock as a system-managed fulfillment warehouse with auto-routing.
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md) - Phased execution plan for hard cutover from `MainStock` to `WarehouseStock(mainWarehouseId)` and seller auto-routing.
- [Main Warehouse Runbook](./main-warehouse-runbook.md) - Executable command sequence and verification checklist for test/prod cutover.
- [Testing Strategy](./testing-strategy.md) - Quality gates, Vitest layout, and Wave A test baseline.
- [WhatsApp Node Service Split Plan](./whatsapp-node-service-split-plan.md) - Current admin WhatsApp automation audit and recommended split between the Next.js app and a separately hosted Node delivery service.
- [City Domain and Routing Principles](./city-domain-and-routing-principles.md) - Canonical city strategy and confirmed Wave B UX/routing decisions.
- [Wave B City + Routing Blueprint](./wave-b-city-routing-blueprint.md) - Build-level execution blueprint for city remodel and warehouse-agnostic routing.
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md) - Concrete schema and migration plan for moving pricing and warehouse-city links to city-domain ownership.
- [City Warehouse Priority Routing Plan](./city-warehouse-priority-routing-plan.md) - Proposed algorithm and admin model for local-first routing with city warehouse priority and global fallback priority.
- [Split Order Suggestion Plan](./split-order-suggestion-plan.md) - Plan for suggesting multi-warehouse split orders when no single warehouse can fulfill the full cart.
- [Split Order Group Edit Plan](./split-order-group-edit-plan.md) - Full re-planning edit flow for split order groups with atomic replace and comprehensive test matrix.
- [Unified Order Creation & Edit Plan](./unified-order-creation-edit-plan.md) - Plan to unify admin and seller order creation/edit into a single context-aware component, replacing ~2600 lines of duplicated admin code.
- [Media Upload Reliability Notes](./media-upload-reliability-notes.md) - UploadThing + client compression reliability notes, HEIC root-cause findings, and low-cost mitigation path.
- [Warehouse Deletion Safety Notes](./warehouse-deletion-safety-notes.md) - Archive-first warehouse lifecycle guardrails, dependency checks, and hard-delete gating.
- [Delivery Company Lifecycle Safety Notes](./delivery-company-lifecycle-safety-notes.md) - Archive-first delivery-company lifecycle guardrails and hard-delete dependency gating.
- [Delivery Personnel Access RBAC](./delivery-personnel-access-rbac.md) - Delivery app access requirements, delivery personnel profile dependency, and the canonical repair path for missing role-permission links.
- [Delivery App Audit](./delivery-app-audit.md) - Current delivery-app drift findings, multi-warehouse model changes, auth redirect fixes, and remaining watch items.
- [Internal Delivery Pickup Flow](./internal-delivery-pickup-flow.md) - Current BL-first internal-delivery lifecycle, scan-to-pick contract, and delivery app performance hardening.
- [BL Pages Localization](./bl-pages-localization.md) - Dictionary contract and active component wiring for admin and warehouse Bon de Livraison pages.
- [Internal Delivery Routing and Company Decoupling Plan](./internal-delivery-routing-and-company-decoupling-plan.md) - Root-cause analysis and recommended architecture for separating internal routing eligibility from delivery-company/provider compatibility.
- [Product Lifecycle Safety Notes](./product-lifecycle-safety-notes.md) - Archive-first product lifecycle guardrails and hard-delete dependency gating.
- [User Lifecycle Safety Notes](./user-lifecycle-safety-notes.md) - Archive-first user/seller lifecycle guardrails and hard-delete dependency gating.
- [Cities Admin + Routing UI Cleanup Plan](./cities-admin-and-routing-ui-cleanup-plan.md) - Execution plan for cities CRUD, company city-mapping UX, and warehouse-agnostic order UI cleanup.
- [Admin DataTable Pattern](./admin-data-table-pattern.md) - Reference contract for server-driven admin tables (filters/sort/query-state) and common failure modes.
- [Admin Purchases Localization](./admin-purchases-localization.md) - Dictionary contract for admin purchase list, creation, and detail pages.
- [Seller New Order Page - Auto-Routing UI Notes](./seller-order-new-page-auto-routing-ui.md) - Seller `/orders/new` UI alignment with warehouse-agnostic route preview/commit flow.
- [G-LOG City Import Mapping](./glog-city-import-mapping.md) - Script contract for canonical city matching, override handling, and safe apply flow.
- [Seller Content Hub Routing and Banners](./seller-content-hub-routing-and-banners.md) - Seller dashboard default route, content hub rendering, global banner model, and carousel behavior.

## Governance

- [Log](./log.md) - Chronological ingest/query/lint history for this wiki.
- [Docs Status](./docs-status.md) - Status of `docs/` cleanup and archival policy.

## Canonical Sources

- `src/` - Application source code (primary truth).
- `prisma/` - Database schema and migration history.
- `scripts/` - Operational scripts and one-off maintenance tasks.
- `CLAUDE.md` - Existing project guidance and operational notes.
- `AGENTS.md` - Agent policy and wiki workflow for this repository.
