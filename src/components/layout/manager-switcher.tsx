"use client"

import { useCallback, useEffect, useState } from "react"
import { signIn, useSession } from "next-auth/react"
import { toast } from "sonner"
import { Eye, EyeOff, Loader2, RefreshCw, Users } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"

import { getInitials } from "@/lib/utils"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface CoManager {
  id: string
  name: string
  email: string
  avatar: string
}

export function ManagerSwitcher({
  dictionary,
}: {
  dictionary: DictionaryType
}) {
  const { data: session } = useSession()
  const [coManagers, setCoManagers] = useState<CoManager[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [selectedManager, setSelectedManager] = useState<CoManager | null>(null)
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isSwitching, setIsSwitching] = useState(false)
  const [error, setError] = useState("")

  const t = (dictionary as any).navigation?.managerSwitch ?? {
    switchAccount: "Switch Account",
    switchTo: "Switch to",
    enterPassword: "Enter password to switch",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter the manager's password",
    cancel: "Cancel",
    confirm: "Switch",
    switching: "Switching...",
    invalidPassword: "Invalid password. Please try again.",
    switchError: "Failed to switch account. Please try again.",
    switchSuccess: "Switched successfully!",
    coManagers: "Co-Managers",
    noCoManagers: "No other managers assigned.",
  }

  const fetchCoManagers = useCallback(async () => {
    try {
      setIsLoading(true)
      const res = await fetch("/api/auth/warehouse-managers")
      const data = await res.json()

      if (data.success) {
        setCoManagers(data.managers)
      }
    } catch (err) {
      console.error("Failed to fetch co-managers:", err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (session?.dashboards?.warehouse) {
      fetchCoManagers()
    }
  }, [session?.dashboards?.warehouse, fetchCoManagers])

  // Only show for warehouse dashboard users with co-managers
  if (!session?.dashboards?.warehouse || isLoading) return null
  if (coManagers.length === 0) return null

  const handleSelectManager = (manager: CoManager) => {
    // Close dropdown first, then open dialog after a tick to avoid focus trap conflict
    setDropdownOpen(false)
    setTimeout(() => {
      setSelectedManager(manager)
      setPassword("")
      setError("")
      setShowPassword(false)
    }, 0)
  }

  const handleCloseDialog = () => {
    if (isSwitching) return
    setSelectedManager(null)
    setPassword("")
    setError("")
    setShowPassword(false)
  }

  const handleSwitch = async () => {
    if (!selectedManager || !password || !session?.user?.id) return

    setIsSwitching(true)
    setError("")

    try {
      const result = await signIn("warehouse-manager-switch", {
        targetUserId: selectedManager.id,
        password,
        currentUserId: session.user.id,
        redirect: false,
      })

      if (result?.error) {
        setError(t.invalidPassword)
        setIsSwitching(false)
        return
      }

      toast.success(t.switchSuccess)

      // Full page reload to refresh all session-dependent state
      setTimeout(() => {
        window.location.reload()
      }, 500)
    } catch (err) {
      console.error("Switch error:", err)
      setError(t.switchError)
      setIsSwitching(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && password.trim()) {
      handleSwitch()
    }
  }

  return (
    <>
      <DropdownMenu
        modal={false}
        open={dropdownOpen}
        onOpenChange={setDropdownOpen}
      >
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="rounded-lg relative"
            aria-label={t.switchAccount}
          >
            <RefreshCw className="size-4" />
            <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {coManagers.length}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="flex items-center gap-2">
            <Users className="size-4" />
            {t.coManagers}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {coManagers.map((manager) => (
            <DropdownMenuItem
              key={manager.id}
              onClick={() => handleSelectManager(manager)}
              className="cursor-pointer"
            >
              <div className="flex items-center gap-3 w-full">
                <Avatar className="size-8">
                  <AvatarImage src={manager.avatar} alt="" />
                  <AvatarFallback className="text-xs bg-muted">
                    {getInitials(manager.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium truncate">
                    {manager.name}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">
                    {manager.email}
                  </span>
                </div>
              </div>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Password confirmation dialog */}
      <Dialog open={!!selectedManager} onOpenChange={handleCloseDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="size-5" />
              {t.switchTo} {selectedManager?.name}
            </DialogTitle>
            <DialogDescription>{t.enterPassword}</DialogDescription>
          </DialogHeader>

          {selectedManager && (
            <div className="space-y-4 py-2">
              {/* Target manager info */}
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                <Avatar className="size-10">
                  <AvatarImage src={selectedManager.avatar} alt="" />
                  <AvatarFallback className="bg-muted">
                    {getInitials(selectedManager.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold truncate">
                    {selectedManager.name}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">
                    {selectedManager.email}
                  </span>
                </div>
              </div>

              {/* Password input */}
              <div className="space-y-2">
                <Label htmlFor="switch-password">{t.passwordLabel}</Label>
                <div className="relative">
                  <Input
                    id="switch-password"
                    type={showPassword ? "text" : "password"}
                    placeholder={t.passwordPlaceholder}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setError("")
                    }}
                    onKeyDown={handleKeyDown}
                    disabled={isSwitching}
                    autoFocus
                    className="pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4 text-muted-foreground" />
                    ) : (
                      <Eye className="size-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
                {error && (
                  <p className="text-sm text-destructive font-medium">
                    {error}
                  </p>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={handleCloseDialog}
              disabled={isSwitching}
            >
              {t.cancel}
            </Button>
            <Button
              onClick={handleSwitch}
              disabled={!password.trim() || isSwitching}
            >
              {isSwitching ? (
                <>
                  <Loader2 className="me-2 size-4 animate-spin" />
                  {t.switching}
                </>
              ) : (
                <>
                  <RefreshCw className="me-2 size-4" />
                  {t.confirm}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
