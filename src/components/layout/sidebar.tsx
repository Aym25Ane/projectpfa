"use client"

import { useCallback, useContext, useMemo } from "react"
import Link from "next/link"
import { useParams, usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import { ChevronRight } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type {
  LocaleType,
  NavigationNestedItem,
  NavigationRootItem,
  NavigationType,
} from "@/types"

import {
  adminNavigationsData,
  navigationsData,
  sellerNavigationsData,
  warehouseNavigationsData,
} from "@/data/navigations"

import { i18n } from "@/configs/i18n"
import {
  adminNavigationPermissions,
  sellerNavigationPermissions,
  warehouseNavigationPermissions,
} from "@/configs/navigation-permissions"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { filterNavigationByPermissions } from "@/lib/navigation-filter"
import {
  cn,
  getDictionaryValue,
  isActivePathname,
  titleCaseToCamelCase,
} from "@/lib/utils"

import { useSettings } from "@/hooks/use-settings"
import { PermissionContext } from "@/contexts/permission-context"
import { Badge } from "@/components/ui/badge"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  Sidebar as SidebarWrapper,
  useSidebar,
} from "@/components/ui/sidebar"
import { DynamicIcon } from "@/components/dynamic-icon"
import { MarocAffiliateLogo } from "../maroc-affiliate-logo"
import { CommandMenu } from "./command-menu"

/**
 * Gets the base navigation data and permission map for a given dashboard type.
 */
function getNavigationConfig(pathname: string): {
  data: NavigationType[]
  permissionMap: Record<string, string | string[]>
} {
  if (pathname.includes("/dashboards/warehouse")) {
    return {
      data: warehouseNavigationsData,
      permissionMap: warehouseNavigationPermissions,
    }
  } else if (pathname.includes("/dashboards/admin")) {
    return {
      data: adminNavigationsData,
      permissionMap: adminNavigationPermissions,
    }
  } else if (pathname.includes("/dashboards/seller")) {
    return {
      data: sellerNavigationsData,
      permissionMap: sellerNavigationPermissions,
    }
  }
  return { data: navigationsData, permissionMap: {} }
}

export function Sidebar({ dictionary }: { dictionary: DictionaryType }) {
  const pathname = usePathname()
  const params = useParams()
  const { data: session, status } = useSession()
  const { state, openMobile, setOpenMobile, isMobile } = useSidebar()
  const { settings } = useSettings()

  // Get permissions from context (may be null if not in a PermissionProvider)
  const permissionContext = useContext(PermissionContext)

  const locale = params.lang as LocaleType
  const direction = i18n.localeDirection[locale]
  const isRTL = direction === "rtl"
  const isHoizontalAndDesktop = settings.layout === "horizontal" && !isMobile
  // Only consider collapsed on desktop, mobile always shows full sidebar
  const isCollapsed = !isMobile && state === "collapsed"

  // Determine which navigation data to use based on current route and session
  // Filter by permissions if available
  const currentNavigationData = useMemo(() => {
    const { data, permissionMap } = getNavigationConfig(pathname)

    // If session is loading or user is being signed out, show base navigation
    if (status === "loading" || !session?.user) {
      return data
    }

    // If we have permission context, filter the navigation
    if (permissionContext) {
      return filterNavigationByPermissions(
        data,
        permissionMap,
        permissionContext.permissions
      )
    }

    // No permission context, return full navigation (fallback)
    return data
  }, [pathname, session?.user, status, permissionContext])

  // Check if any child of a collapsible item is active
  const isAnyChildActive = useCallback(
    (items: NavigationNestedItem[]): boolean => {
      return items.some((item) => {
        if ("href" in item && item.href) {
          const localizedPathname = ensureLocalizedPathname(item.href, locale)
          return isActivePathname(localizedPathname, pathname, true)
        }
        if (item.items) {
          return isAnyChildActive(item.items)
        }
        return false
      })
    },
    [pathname, locale]
  )

  // If the layout is horizontal and not on mobile, don't render the sidebar. (We use a menubar for horizontal layout navigation.)
  if (isHoizontalAndDesktop) return null

  // Render dropdown menu item for collapsed sidebar
  const renderDropdownItem = (item: NavigationNestedItem) => {
    const title = getDictionaryValue(
      titleCaseToCamelCase(item.title),
      dictionary.navigation
    )
    const label =
      item.label &&
      getDictionaryValue(titleCaseToCamelCase(item.label), dictionary.label)

    if ("href" in item && item.href) {
      const localizedPathname = ensureLocalizedPathname(item.href, locale)
      const isActive = isActivePathname(localizedPathname, pathname, true)

      return (
        <DropdownMenuItem asChild className="p-0">
          <Link
            href={localizedPathname}
            onClick={() => setOpenMobile(false)}
            className={cn(
              "flex items-center gap-2 w-full px-3 py-2 cursor-pointer rounded-md transition-colors",
              "hover:bg-accent/50",
              isActive
                ? "bg-primary/10 text-primary font-medium"
                : "text-foreground hover:text-foreground"
            )}
          >
            <span className="flex-1">{title}</span>
            {label && (
              <Badge
                variant={label === "New" ? "default" : "secondary"}
                className="ml-auto text-[10px] px-1.5 py-0 h-5"
              >
                {label}
              </Badge>
            )}
          </Link>
        </DropdownMenuItem>
      )
    }

    return null
  }

  // Render a nested sub-item (items inside a collapsible) - for expanded sidebar
  const renderSubItem = (item: NavigationNestedItem) => {
    const title = getDictionaryValue(
      titleCaseToCamelCase(item.title),
      dictionary.navigation
    )
    const label =
      item.label &&
      getDictionaryValue(titleCaseToCamelCase(item.label), dictionary.label)

    if ("href" in item && item.href) {
      const localizedPathname = ensureLocalizedPathname(item.href, locale)
      // Use exact match for sub-items to prevent parent highlighting
      const isActive = isActivePathname(localizedPathname, pathname, true)

      return (
        <SidebarMenuSubItem>
          <SidebarMenuSubButton
            asChild
            isActive={isActive}
            className={cn(
              "transition-all duration-200",
              isActive
                ? "bg-primary/10 text-primary font-medium"
                : "text-foreground/80 hover:text-foreground"
            )}
          >
            <Link
              href={localizedPathname}
              onClick={() => setOpenMobile(!openMobile)}
            >
              <span>{title}</span>
              {label && (
                <Badge
                  variant={label === "New" ? "default" : "secondary"}
                  className="ml-auto text-[10px] px-1.5 py-0 h-5"
                >
                  {label}
                </Badge>
              )}
            </Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      )
    }

    return null
  }

  // Render a root-level menu item (with or without nested items)
  const renderMenuItem = (item: NavigationRootItem | NavigationNestedItem) => {
    const title = getDictionaryValue(
      titleCaseToCamelCase(item.title),
      dictionary.navigation
    )
    const label =
      item.label &&
      getDictionaryValue(titleCaseToCamelCase(item.label), dictionary.label)

    // If the item has nested items
    if (item.items) {
      const hasActiveChild = isAnyChildActive(item.items)

      // When collapsed, show dropdown on hover
      if (isCollapsed) {
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                className={cn(
                  "w-full transition-all duration-200",
                  "hover:bg-accent/80 hover:scale-105",
                  hasActiveChild && "text-primary font-medium bg-primary/10"
                )}
                tooltip={title}
              >
                {"iconName" in item && (
                  <DynamicIcon
                    name={item.iconName}
                    className={cn(
                      "h-4 w-4 transition-colors",
                      hasActiveChild && "text-primary"
                    )}
                  />
                )}
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side={isRTL ? "left" : "right"}
              align="start"
              sideOffset={12}
              className="min-w-52 p-2 rounded-xl shadow-lg border-border/50 bg-popover/95 backdrop-blur-sm"
            >
              <DropdownMenuLabel className="flex items-center gap-2.5 px-2 py-2 mb-1">
                <div
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-lg",
                    hasActiveChild
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {"iconName" in item && (
                    <DynamicIcon name={item.iconName} className="h-4 w-4" />
                  )}
                </div>
                <span className="font-semibold text-sm text-foreground">
                  {title}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="-mx-2 mb-2" />
              <div className="space-y-0.5">
                {item.items.map((subItem: NavigationNestedItem) => (
                  <div key={subItem.title}>{renderDropdownItem(subItem)}</div>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      }

      // When expanded, show collapsible
      return (
        <Collapsible className="group/collapsible" defaultOpen={hasActiveChild}>
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              className={cn(
                "w-full justify-between transition-all duration-200",
                "hover:bg-accent/80",
                "[&[data-state=open]>svg]:rotate-90",
                hasActiveChild && "text-primary font-medium"
              )}
              tooltip={title}
            >
              <span className="flex items-center gap-2">
                {"iconName" in item && (
                  <DynamicIcon
                    name={item.iconName}
                    className={cn(
                      "h-4 w-4 transition-colors",
                      hasActiveChild && "text-primary"
                    )}
                  />
                )}
                <span>{title}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200" />
            </SidebarMenuButton>
          </CollapsibleTrigger>
          <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
            <SidebarMenuSub className="ml-4 border-l border-border/50 pl-2">
              {item.items.map((subItem: NavigationNestedItem) => (
                <div key={subItem.title}>{renderSubItem(subItem)}</div>
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        </Collapsible>
      )
    }

    // Otherwise, render the item with a link (root-level link item)
    if ("href" in item && item.href) {
      const localizedPathname = ensureLocalizedPathname(item.href, locale)
      const isActive = isActivePathname(localizedPathname, pathname, true)

      return (
        <SidebarMenuButton
          isActive={isActive}
          onClick={() => setOpenMobile(!openMobile)}
          asChild
          tooltip={title}
          className={cn(
            "transition-all duration-200",
            isCollapsed && "hover:scale-105",
            isActive && "bg-primary/10 text-primary font-medium"
          )}
        >
          <Link href={localizedPathname}>
            {"iconName" in item && (
              <DynamicIcon
                name={item.iconName}
                className={cn(
                  "h-4 w-4 transition-colors",
                  isActive && "text-primary"
                )}
              />
            )}
            <span>{title}</span>
            {label && (
              <Badge
                variant={label === "New" ? "default" : "secondary"}
                className="ml-auto text-[10px] px-1.5 py-0 h-5"
              >
                {label}
              </Badge>
            )}
          </Link>
        </SidebarMenuButton>
      )
    }
  }

  return (
    <SidebarWrapper side={isRTL ? "right" : "left"} collapsible="icon">
      <SidebarHeader
        className={cn("gap-2", isCollapsed && "items-center px-2")}
      >
        <Link
          href={ensureLocalizedPathname("/", locale)}
          className={cn(
            "w-fit flex text-foreground font-black p-2 pb-0 mb-1 transition-all duration-200",
            isCollapsed && "p-0 mb-0"
          )}
          onClick={() => isMobile && setOpenMobile(!openMobile)}
        >
          {isCollapsed ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/80 text-primary-foreground text-xs font-bold shadow-sm">
              MA
            </div>
          ) : (
            <MarocAffiliateLogo
              showTagline={false}
              size="sm"
              tone="auto"
              glow={false}
            />
          )}
        </Link>
        {isCollapsed ? (
          <CommandMenu
            dictionary={dictionary}
            buttonClassName="h-8 w-8 p-0 justify-center"
            iconOnly
          />
        ) : (
          <CommandMenu dictionary={dictionary} buttonClassName="max-w-full" />
        )}
      </SidebarHeader>
      <ScrollArea>
        <SidebarContent className="gap-0">
          {currentNavigationData.map((nav) => {
            const title = getDictionaryValue(
              titleCaseToCamelCase(nav.title),
              dictionary.navigation
            )

            return (
              <SidebarGroup key={nav.title}>
                {!isCollapsed && <SidebarGroupLabel>{title}</SidebarGroupLabel>}
                <SidebarGroupContent>
                  <SidebarMenu>
                    {nav.items.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        {renderMenuItem(item)}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )
          })}
        </SidebarContent>
      </ScrollArea>
      <SidebarRail />
    </SidebarWrapper>
  )
}
