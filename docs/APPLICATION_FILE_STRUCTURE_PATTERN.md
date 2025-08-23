# Application File Structure Pattern

## Overview

This document outlines the consistent file structure pattern adopted throughout the application for all dashboard pages and features. This pattern promotes maintainability, scalability, and developer productivity through standardized organization.

## Design Philosophy

### Core Principles
- **Separation of Concerns**: Clear separation between UI, business logic, and data
- **Co-location**: Related files are grouped together in feature folders
- **Predictability**: Consistent structure makes navigation intuitive
- **Scalability**: Pattern works for simple and complex features
- **Reusability**: Components and utilities can be easily shared
- **Performance**: Optimized for Next.js App Router and React Server Components

### File Naming Conventions
- **Kebab-case**: All files use kebab-case naming (`product-card.tsx`)
- **Underscore Prefixes**: Private folders use underscore prefix (`_components/`, `_lib/`)
- **Descriptive Names**: Files have clear, descriptive names indicating their purpose
- **Type Suffixes**: Clear suffixes for different file types (`.types.ts`, `.actions.ts`)

## Standard Page Structure

### Base Page Structure
```
/page-name/
├── layout.tsx              # Page-specific layout (metadata, providers)
├── page.tsx                # Main page component (React Server Component)
├── types.ts                # TypeScript types and interfaces
├── _components/            # Page-specific React components
│   ├── main-table.tsx      # Primary data table component
│   ├── table-columns.tsx   # Data table column definitions
│   ├── item-card.tsx       # Card components for data display
│   ├── filter-controls.tsx # Search and filter components
│   └── action-dialogs.tsx  # Modal dialogs and forms
├── _lib/                   # Business logic and utilities
│   ├── actions.ts          # Server actions (mutations)
│   ├── queries.ts          # Data fetching functions
│   └── validations.ts      # Zod schemas and validation
└── [id]/                   # Dynamic route for detail pages
    ├── page.tsx            # Detail page component
    ├── types.ts            # Detail-specific types
    ├── _components/        # Detail page components
    └── _lib/               # Detail page utilities
```

### Sub-pages and Features
```
/page-name/
├── new/                    # Create new item page
│   ├── page.tsx           # Creation form page
│   ├── types.ts           # Creation-specific types
│   ├── README.md          # Feature documentation
│   ├── _components/       # Creation UI components
│   └── _lib/              # Creation business logic
├── bulk/                  # Bulk operations page
├── settings/              # Page-specific settings
└── reports/               # Reporting and analytics
```

## File Type Patterns

### 1. Layout Files (`layout.tsx`)
**Purpose**: Define page-specific layouts, metadata, and providers
**Pattern**:
```typescript
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Feature Name",
  description: "Feature description",
}

export default function FeatureLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
```

**Responsibilities**:
- Page metadata (title, description, keywords)
- Layout-specific providers or contexts
- Page-level error boundaries
- Authentication guards (if needed)

### 2. Page Components (`page.tsx`)
**Purpose**: Main page components, typically React Server Components
**Pattern**:
```typescript
import * as React from "react"
import { DataTableSkeleton } from "@/components/data-table/data-table-skeleton"
import { Shell } from "@/components/shell"
import { MainTable } from "./_components/main-table"
import { getPageData, getPageCounts } from "./_lib/queries"
import { getPageSchema } from "./_lib/validations"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function FeaturePage(props: PageProps) {
  const searchParams = await props.searchParams
  const search = getPageSchema.parse(searchParams)
  
  const promises = Promise.all([
    getPageData(search),
    getPageCounts(),
  ])

  return (
    <Shell className="gap-2">
      <React.Suspense
        fallback={
          <DataTableSkeleton
            columnCount={8}
            filterCount={1}
            cellWidths={["6rem","16rem","12rem","10rem"]}
            shrinkZero
          />
        }
      >
        <MainTable promises={promises} />
      </React.Suspense>
    </Shell>
  )
}
```

**Responsibilities**:
- Data fetching coordination
- Search params parsing and validation
- Loading states and Suspense boundaries
- Error handling
- Page composition

### 3. Types Definition (`types.ts`)
**Purpose**: TypeScript types and interfaces for the feature
**Pattern**:
```typescript
import type { 
  Model1, Model2, Model3 
} from "@prisma/client"

// Extended types with relations
export type ModelWithRelations = Model1 & {
  relatedModel: Model2
  nestedRelations: (Model3 & {
    deepRelation: Model4
  })[]
  _count: {
    countField: number
  }
}

// Input/Output types
export interface FeatureSearchParams {
  page: number
  perPage: number
  search?: string
  filters?: string[]
  sort?: string[]
}

// Component prop types
export interface FeatureCardProps {
  item: ModelWithRelations
  onAction: (id: string) => void
}

// Form data types
export interface CreateFeatureData {
  name: string
  description?: string
  settings: FeatureSettings
}
```

**Responsibilities**:
- Database model extensions with relations
- API input/output types
- Component prop interfaces
- Form and validation types
- Business logic types

### 4. Component Organization (`_components/`)
**Purpose**: Feature-specific React components
**Structure**:
```
_components/
├── main-table.tsx          # Primary data table
├── table-columns.tsx       # Column definitions
├── item-card.tsx          # Individual item display
├── item-form.tsx          # Create/edit forms
├── filter-panel.tsx       # Search and filtering
├── action-dialogs.tsx     # Modals and dialogs
├── status-badge.tsx       # Status indicators
└── bulk-actions.tsx       # Bulk operation components
```

**Component Patterns**:
- **Client Components**: Use `"use client"` for interactive components
- **Server Components**: Default for data display components
- **Compound Components**: Break complex UI into smaller, focused components
- **Composition**: Use children props and composition over inheritance

### 5. Business Logic (`_lib/`)
**Purpose**: Server-side business logic and utilities
**Structure**:
```
_lib/
├── actions.ts             # Server actions (mutations)
├── queries.ts             # Data fetching functions
├── validations.ts         # Zod schemas
├── utils.ts              # Utility functions
├── constants.ts          # Feature constants
└── types.ts              # Library-specific types
```

#### Actions File (`actions.ts`)
**Purpose**: Server actions for data mutations
**Pattern**:
```typescript
"use server"

import { z } from "zod"
import { revalidateTag } from "next/cache"
import { db } from "@/lib/prisma"
import { createFeatureSchema } from "./validations"

export async function createFeature(
  input: z.infer<typeof createFeatureSchema>
) {
  try {
    const validatedInput = createFeatureSchema.parse(input)
    
    const result = await db.feature.create({
      data: validatedInput,
      include: {
        relatedData: true,
      },
    })
    
    revalidateTag("features")
    
    return {
      success: true,
      data: result,
    }
  } catch (error) {
    return {
      success: false,
      error: "Failed to create feature",
    }
  }
}
```

#### Queries File (`queries.ts`)
**Purpose**: Data fetching functions with caching
**Pattern**:
```typescript
"use server"

import { unstable_cache } from "@/lib/unstable-cache"
import { db } from "@/lib/prisma"
import type { GetFeaturesSchema } from "./validations"

export async function getFeatures(input: GetFeaturesSchema) {
  return await unstable_cache(
    async () => {
      const where = buildWhereClause(input)
      const orderBy = buildOrderBy(input.sort)
      
      const [data, total] = await Promise.all([
        db.feature.findMany({
          where,
          include: { relations: true },
          orderBy,
          skip: (input.page - 1) * input.perPage,
          take: input.perPage,
        }),
        db.feature.count({ where }),
      ])
      
      return {
        data,
        pageCount: Math.ceil(total / input.perPage),
      }
    },
    [JSON.stringify(input)],
    {
      revalidate: 60,
      tags: ["features"],
    }
  )()
}
```

#### Validations File (`validations.ts`)
**Purpose**: Zod schemas for data validation
**Pattern**:
```typescript
import { z } from "zod"

export const getFeatureSchema = z.object({
  page: z.coerce.number().default(1),
  perPage: z.coerce.number().default(10),
  search: z.string().optional(),
  status: z.array(z.string()).optional(),
  sort: z.array(z.string()).optional(),
})

export const createFeatureSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  settings: z.object({
    enabled: z.boolean(),
    config: z.record(z.any()),
  }),
})

export type GetFeatureSchema = z.infer<typeof getFeatureSchema>
export type CreateFeatureSchema = z.infer<typeof createFeatureSchema>
```

## Detail Page Patterns

### Dynamic Route Structure (`[id]/`)
```
[id]/
├── page.tsx               # Detail page component
├── types.ts               # Detail-specific types
├── _components/           # Detail page components
│   ├── info-card.tsx      # Main information display
│   ├── related-table.tsx  # Related items table
│   ├── action-buttons.tsx # Action buttons
│   └── edit-form.tsx      # Edit functionality
└── _lib/                  # Detail page utilities
    ├── queries.ts         # Detail data fetching
    └── actions.ts         # Detail-specific actions
```

### Detail Page Component Pattern
```typescript
import { notFound } from "next/navigation"
import { InfoCard } from "./_components/info-card"
import { RelatedTable } from "./_components/related-table"
import { getFeatureById } from "./_lib/queries"

interface DetailPageProps {
  params: Promise<{ id: string }>
}

export default async function FeatureDetailPage(props: DetailPageProps) {
  const params = await props.params
  const id = parseInt(params.id)
  
  if (!id || isNaN(id)) {
    notFound()
  }
  
  const feature = await getFeatureById(id)
  
  return (
    <div className="space-y-6">
      <InfoCard feature={feature} />
      <RelatedTable featureId={id} />
    </div>
  )
}
```

## Feature-Specific Patterns

### Create/New Pages (`new/`)
**Purpose**: Forms and workflows for creating new items
**Structure**:
```
new/
├── page.tsx              # Main creation page
├── types.ts              # Creation-specific types
├── README.md             # Feature documentation
├── _components/          # Creation UI components
│   ├── step-wizard.tsx   # Multi-step forms
│   ├── form-sections.tsx # Form organization
│   ├── preview.tsx       # Preview components
│   └── submit-actions.tsx # Submit handling
└── _lib/                 # Creation business logic
    ├── actions.ts        # Creation actions
    ├── validations.ts    # Form validation
    └── utils.ts          # Creation utilities
```

### Bulk Operations (`bulk/`)
**Purpose**: Mass operations on multiple items
**Structure**:
```
bulk/
├── page.tsx              # Bulk operations page
├── _components/          # Bulk UI components
│   ├── item-selector.tsx # Multi-select interface
│   ├── action-panel.tsx  # Bulk action controls
│   └── progress-tracker.tsx # Operation progress
└── _lib/                 # Bulk operation logic
    ├── actions.ts        # Bulk actions
    └── queue.ts          # Background job handling
```

## Data Table Patterns

### Table Component Structure
```typescript
// main-table.tsx - Primary table component
"use client"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { getTableColumns } from "./table-columns"

export function MainTable({ promises }: TableProps) {
  const [{ data, pageCount }, counts] = React.use(promises)
  
  const columns = React.useMemo(
    () => getTableColumns({ counts }),
    [counts]
  )
  
  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
    },
  })
  
  return (
    <DataTable table={table}>
      <DataTableToolbar table={table}>
        {/* Toolbar actions */}
      </DataTableToolbar>
    </DataTable>
  )
}
```

### Column Definitions Pattern
```typescript
// table-columns.tsx - Column definitions
import type { ColumnDef } from "@tanstack/react-table"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

export function getTableColumns(): ColumnDef<RowType>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Name" />
      ),
      cell: ({ row }) => (
        <div className="font-medium">{row.getValue("name")}</div>
      ),
    },
    // More columns...
  ]
}
```

## State Management Patterns

### Client State
- **Local State**: React `useState` for component-specific state
- **Form State**: React Hook Form for complex forms
- **URL State**: Search params for filters and pagination
- **Session State**: SessionStorage for temporary data

### Server State
- **React Query**: For client-side data fetching and caching
- **Next.js Cache**: `unstable_cache` for server-side caching
- **Revalidation**: Tag-based cache invalidation
- **Optimistic Updates**: For immediate UI feedback

### Example State Management
```typescript
// Client component with server state
"use client"

import { useQuery } from "@tanstack/react-query"
import { getFeatures } from "../_lib/queries"

export function FeatureList() {
  const { data, isLoading } = useQuery({
    queryKey: ["features"],
    queryFn: () => getFeatures(),
  })
  
  // Component logic...
}
```

## Error Handling Patterns

### Page-Level Error Handling
```typescript
// error.tsx - Error boundary
"use client"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center space-y-4">
      <h2>Something went wrong!</h2>
      <button onClick={() => reset()}>Try again</button>
    </div>
  )
}
```

### Action Error Handling
```typescript
// Server action with error handling
export async function createFeature(input: CreateFeatureInput) {
  try {
    const result = await db.feature.create({ data: input })
    return { success: true, data: result }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, errors: error.issues }
    }
    return { success: false, error: "Failed to create feature" }
  }
}
```

## Performance Optimization Patterns

### Code Splitting
- **Dynamic Imports**: Lazy load heavy components
- **Route-Based Splitting**: Automatic with Next.js App Router
- **Component Splitting**: Split large components into smaller ones

### Data Loading
- **Parallel Loading**: Use `Promise.all()` for concurrent requests
- **Streaming**: Use Suspense for progressive loading
- **Prefetching**: Prefetch critical data
- **Pagination**: Implement efficient pagination

### Caching Strategy
- **Static Data**: Cache with `unstable_cache`
- **User-Specific Data**: Use React Query for client caching
- **Revalidation**: Tag-based cache invalidation
- **Background Updates**: Update cache in background

## Testing Patterns

### Unit Tests
```typescript
// Component testing
import { render, screen } from "@testing-library/react"
import { FeatureCard } from "./feature-card"

test("renders feature card", () => {
  render(<FeatureCard feature={mockFeature} />)
  expect(screen.getByText(mockFeature.name)).toBeInTheDocument()
})
```

### Integration Tests
```typescript
// API testing
import { createFeature } from "../actions"

test("creates feature successfully", async () => {
  const result = await createFeature(validInput)
  expect(result.success).toBe(true)
})
```

## Documentation Patterns

### README Files
Each complex feature includes a README.md with:
- **Overview**: Purpose and functionality
- **Page Structure**: File organization
- **Core Functionalities**: Key features
- **Technical Implementation**: Architecture details
- **User Experience**: UX considerations
- **Testing Strategy**: Testing approach

### Code Comments
```typescript
/**
 * Processes QR code scan and adds item to purchase cart
 * 
 * @param qrCode - Scanned QR code string
 * @returns Scan result with item details or error
 */
export async function processQRScan(qrCode: string): Promise<ScanResult> {
  // Implementation...
}
```

## Migration and Evolution

### Adding New Features
1. Create feature folder with standard structure
2. Implement types, queries, actions, and validations
3. Build components following established patterns
4. Add tests and documentation
5. Integrate with existing navigation and permissions

### Refactoring Existing Features
1. Identify components that don't follow patterns
2. Gradually migrate to standard structure
3. Extract shared logic to appropriate locations
4. Update tests and documentation
5. Ensure backward compatibility

This file structure pattern ensures consistency, maintainability, and scalability across the entire application while providing clear guidelines for developers to follow when creating new features or modifying existing ones.
