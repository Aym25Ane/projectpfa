"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import { useSession } from "next-auth/react"
import {
  ArrowRight,
  BadgePercent,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  Package,
  Rocket,
  Shield,
  Star,
  Sun,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
  X,
} from "lucide-react"

import type { LocaleType, ModeType } from "@/types"
import type { Session } from "next-auth"

import { getUserDashboardUrl } from "@/lib/dashboard-redirect"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn } from "@/lib/utils"

import { useSettings } from "@/hooks/use-settings"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

interface LandingPageClientProps {
  dictionary: Record<string, any>
  locale: LocaleType
  session: Session | null
}

// Animations
const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
} as const

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.1 },
  },
} as const

const scaleIn = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.4, ease: "easeOut" },
  },
} as const

function Navbar({
  dictionary,
  lang,
  dashboardUrl,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
  dashboardUrl: string | null
}) {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { settings, updateSettings } = useSettings()
  const t = dictionary.landingPage?.nav || {}

  const mode = settings.mode

  const setMode = (newMode: ModeType) => {
    updateSettings({ ...settings, mode: newMode })
  }

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const languages = [
    { code: "en", label: "English", flag: "🇬🇧" },
    { code: "fr", label: "Français", flag: "🇫🇷" },
    { code: "ar", label: "العربية", flag: "🇲🇦" },
  ]

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b",
        isScrolled
          ? "bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-slate-200/50 dark:border-slate-800/50 shadow-sm"
          : "bg-transparent border-transparent"
      )}
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16 md:h-20">
          <Link
            href={ensureLocalizedPathname("/", lang)}
            className="flex items-center gap-2 group"
          >
            <div className="w-10 h-10 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:shadow-indigo-500/40 transition-all duration-300">
              <Package className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300">
              Maroc Affiliate
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            <div className="relative group">
              <button className="flex items-center gap-2 px-3 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-sm font-medium text-slate-600 dark:text-slate-300">
                <Globe className="w-4 h-4" />
                <span>{languages.find((l) => l.code === lang)?.flag}</span>
              </button>
              <div className="absolute top-full right-0 mt-2 w-48 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 overflow-hidden transform origin-top-right">
                {languages.map((language) => (
                  <Link
                    key={language.code}
                    href={ensureLocalizedPathname("/", language.code)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors",
                      lang === language.code &&
                        "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400"
                    )}
                  >
                    <span className="text-lg">{language.flag}</span>
                    <span className="text-sm font-medium">
                      {language.label}
                    </span>
                    {lang === language.code && (
                      <Check className="w-4 h-4 ms-auto" />
                    )}
                  </Link>
                ))}
              </div>
            </div>

            <button
              onClick={() => setMode(mode === "dark" ? "light" : "dark")}
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-600 dark:text-slate-300"
            >
              {mode === "dark" ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>

            {dashboardUrl ? (
              <Link href={dashboardUrl}>
                <Button className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 rounded-full px-6 font-medium transition-all shadow-lg shadow-slate-900/20 dark:shadow-white/10">
                  {t.dashboard || "Dashboard"}
                  <LayoutDashboard className="w-4 h-4 ms-2" />
                </Button>
              </Link>
            ) : (
              <div className="flex items-center gap-3">
                <Link href={ensureLocalizedPathname("/sign-in", lang)}>
                  <Button
                    variant="ghost"
                    className="rounded-full font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  >
                    {t.signIn || "Sign In"}
                  </Button>
                </Link>
                <Link href={ensureLocalizedPathname("/register", lang)}>
                  <Button className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full px-6 font-medium shadow-lg shadow-indigo-500/25 transition-all hover:shadow-indigo-500/40">
                    {t.signUp || "Sign Up"}
                  </Button>
                </Link>
              </div>
            )}
          </div>

          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 mb-4 overflow-hidden"
            >
              <div className="p-4 space-y-4">
                <div className="space-y-2">
                  {languages.map((language) => (
                    <Link
                      key={language.code}
                      href={ensureLocalizedPathname("/", language.code)}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors",
                        lang === language.code &&
                          "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400"
                      )}
                    >
                      <span>{language.flag}</span>
                      <span className="font-medium">{language.label}</span>
                    </Link>
                  ))}
                </div>

                <hr className="border-slate-100 dark:border-slate-800" />

                <button
                  onClick={() => setMode(mode === "dark" ? "light" : "dark")}
                  className="flex items-center gap-3 w-full px-4 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {mode === "dark" ? (
                    <>
                      <Sun className="w-5 h-5" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-5 h-5" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </button>

                <hr className="border-slate-100 dark:border-slate-800" />

                {dashboardUrl ? (
                  <Link href={dashboardUrl} className="block">
                    <Button className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl py-6">
                      {t.dashboard || "Dashboard"}
                    </Button>
                  </Link>
                ) : (
                  <div className="space-y-3">
                    <Link
                      href={ensureLocalizedPathname("/sign-in", lang)}
                      className="block"
                    >
                      <Button
                        variant="outline"
                        className="w-full rounded-xl py-6 border-slate-200 dark:border-slate-700"
                      >
                        {t.signIn || "Sign In"}
                      </Button>
                    </Link>
                    <Link
                      href={ensureLocalizedPathname("/register", lang)}
                      className="block"
                    >
                      <Button className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl py-6 shadow-lg shadow-indigo-500/25">
                        {t.signUp || "Sign Up"}
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.nav>
  )
}

function HeroSection({
  dictionary,
  lang,
  dashboardUrl,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
  dashboardUrl: string | null
}) {
  const t = dictionary.landingPage?.hero || {}
  const isRtl = lang === "ar"

  return (
    <section className="relative min-h-screen w-full pt-32 pb-20 overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Abstract Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[70%] h-[70%] rounded-full bg-violet-200/30 dark:bg-violet-900/20 blur-3xl" />
        <div className="absolute top-[20%] -right-[10%] w-[60%] h-[60%] rounded-full bg-indigo-200/30 dark:bg-indigo-900/20 blur-3xl" />
        <div className="absolute bottom-[10%] left-[20%] w-[50%] h-[50%] rounded-full bg-fuchsia-200/30 dark:bg-fuchsia-900/20 blur-3xl" />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
            className={cn("space-y-10", isRtl && "lg:order-2")}
          >
            <motion.div variants={fadeInUp}>
              <Badge className="bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-900/50 px-4 py-2 text-sm font-medium rounded-full shadow-sm">
                <MapPin className="w-4 h-4 me-2 inline text-indigo-500" />
                {t.badge || "First multi-warehouse platform in Morocco"}
              </Badge>
            </motion.div>

            <motion.h1
              variants={fadeInUp}
              className="text-5xl md:text-6xl lg:text-7xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white"
            >
              {t.title || "Sell more,"}{" "}
              <span className="bg-gradient-to-r from-violet-600 via-indigo-600 to-fuchsia-600 bg-clip-text text-transparent">
                {t.titleAccent || "Ship for less"}
              </span>
            </motion.h1>

            <motion.p
              variants={fadeInUp}
              className="text-xl text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed"
            >
              {t.subtitle ||
                "Join Maroc Affiliate and reduce your delivery costs by 30-50%. Our multi-warehouse network brings products closer to your customers across Morocco."}
            </motion.p>

            <motion.div variants={fadeInUp} className="flex flex-wrap gap-4">
              {dashboardUrl ? (
                <Link href={dashboardUrl}>
                  <Button
                    size="lg"
                    className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 rounded-full px-8 h-14 text-lg font-medium shadow-xl shadow-slate-900/20 dark:shadow-white/10 transition-all hover:-translate-y-1"
                  >
                    {dictionary.landingPage?.nav?.dashboard ||
                      "Go to Dashboard"}
                    <ArrowRight className="w-5 h-5 ms-2" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href={ensureLocalizedPathname("/register", lang)}>
                    <Button
                      size="lg"
                      className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full px-8 h-14 text-lg font-medium shadow-xl shadow-indigo-500/30 transition-all hover:-translate-y-1"
                    >
                      {t.cta || "Start Selling"}
                      <Rocket className="w-5 h-5 ms-2" />
                    </Button>
                  </Link>
                  <Link href="#how-it-works">
                    <Button
                      size="lg"
                      variant="outline"
                      className="rounded-full px-8 h-14 text-lg border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300"
                    >
                      {t.ctaSecondary || "How It Works"}
                    </Button>
                  </Link>
                </>
              )}
            </motion.div>

            <motion.div
              variants={fadeInUp}
              className="flex flex-wrap gap-10 pt-8 border-t border-slate-200 dark:border-slate-800"
            >
              <div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white">
                  {t.stats?.warehouses || "3+"}
                </div>
                <div className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                  {t.stats?.warehousesLabel || "Warehouses"}
                </div>
              </div>
              <div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white">
                  {t.stats?.sellers || "500+"}
                </div>
                <div className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                  {t.stats?.sellersLabel || "Active Sellers"}
                </div>
              </div>
              <div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white">
                  {t.stats?.savings || "30-50%"}
                </div>
                <div className="text-sm font-medium text-slate-500 dark:text-slate-400 mt-1">
                  {t.stats?.savingsLabel || "Delivery Savings"}
                </div>
              </div>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
            className={cn("relative", isRtl && "lg:order-1")}
          >
            <div className="relative z-10">
              <div className="relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-4 shadow-2xl shadow-indigo-500/20 border border-slate-200 dark:border-slate-800">
                <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-indigo-500/5 rounded-[2.5rem]" />

                {/* Stylized Map Representation */}
                <div className="relative aspect-square rounded-[2rem] overflow-hidden bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="absolute inset-0 opacity-50">
                    <svg
                      className="w-full h-full text-slate-200 dark:text-slate-800"
                      fill="currentColor"
                      viewBox="0 0 100 100"
                    >
                      <pattern
                        id="grid"
                        width="10"
                        height="10"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 10 0 L 0 0 0 10"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="0.5"
                        />
                      </pattern>
                      <rect width="100" height="100" fill="url(#grid)" />
                    </svg>
                  </div>

                  {/* Map Points */}
                  <div className="absolute inset-0">
                    {/* Fes */}
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.5 }}
                      className="absolute top-[35%] left-[55%] flex flex-col items-center"
                    >
                      <div className="relative">
                        <div className="w-4 h-4 bg-violet-600 rounded-full shadow-lg shadow-violet-500/50 z-10 relative" />
                        <div className="absolute inset-0 bg-violet-600 rounded-full animate-ping opacity-75" />
                      </div>
                      <div className="mt-2 bg-white dark:bg-slate-800 px-3 py-1 rounded-full shadow-lg border border-slate-100 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white">
                        Fès
                      </div>
                    </motion.div>

                    {/* Casablanca */}
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.7 }}
                      className="absolute top-[45%] left-[35%] flex flex-col items-center opacity-60"
                    >
                      <div className="w-3 h-3 bg-slate-400 dark:bg-slate-600 rounded-full" />
                      <div className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        Casablanca
                      </div>
                    </motion.div>

                    {/* Marrakech */}
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.9 }}
                      className="absolute top-[65%] left-[40%] flex flex-col items-center opacity-60"
                    >
                      <div className="w-3 h-3 bg-slate-400 dark:bg-slate-600 rounded-full" />
                      <div className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                        Marrakech
                      </div>
                    </motion.div>

                    {/* Connection Lines */}
                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                      <motion.path
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 1.5, delay: 1 }}
                        d="M 55 35 L 35 45"
                        fill="none"
                        stroke="url(#lineGradient)"
                        strokeWidth="2"
                        strokeDasharray="4 4"
                        strokeLinecap="round"
                      />
                      <motion.path
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 1.5, delay: 1.5 }}
                        d="M 55 35 L 40 65"
                        fill="none"
                        stroke="url(#lineGradient)"
                        strokeWidth="2"
                        strokeDasharray="4 4"
                        strokeLinecap="round"
                      />
                      <defs>
                        <linearGradient
                          id="lineGradient"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="0%"
                        >
                          <stop offset="0%" stopColor="#8b5cf6" />
                          <stop offset="100%" stopColor="#6366f1" />
                        </linearGradient>
                      </defs>
                    </svg>
                  </div>
                </div>

                {/* Floating Cards */}
                <motion.div
                  animate={{ y: [0, -10, 0] }}
                  transition={{
                    repeat: Infinity,
                    duration: 4,
                    ease: "easeInOut",
                  }}
                  className="absolute -top-6 -right-6 bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-xl border border-slate-100 dark:border-slate-700"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Savings
                      </div>
                      <div className="text-lg font-bold text-slate-900 dark:text-white">
                        45%
                      </div>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  animate={{ y: [0, 10, 0] }}
                  transition={{
                    repeat: Infinity,
                    duration: 5,
                    ease: "easeInOut",
                    delay: 1,
                  }}
                  className="absolute -bottom-6 -left-6 bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-xl border border-slate-100 dark:border-slate-700"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                      <Truck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Delivery
                      </div>
                      <div className="text-lg font-bold text-slate-900 dark:text-white">
                        24h
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Decorative Blob */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-gradient-to-br from-violet-500/20 to-indigo-500/20 rounded-full blur-3xl -z-10" />
          </motion.div>
        </div>
      </div>
    </section>
  )
}

function HowItWorksSection({
  dictionary,
  lang: _lang,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
}) {
  const t = dictionary.landingPage?.howItWorks || {}
  const stepsObj = t.steps || {}
  const steps = Object.values(stepsObj)
  const stepIcons = [Users, Package, TrendingUp]

  return (
    <section
      id="how-it-works"
      className="py-24 w-full bg-white dark:bg-slate-950"
    >
      <div className="container mx-auto px-4">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2
            variants={fadeInUp}
            className="text-3xl md:text-4xl font-bold mb-4 text-slate-900 dark:text-white"
          >
            {t.title || "How It Works"}
          </motion.h2>
          <motion.p
            variants={fadeInUp}
            className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto"
          >
            {t.subtitle || "Start selling in three simple steps"}
          </motion.p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="grid md:grid-cols-3 gap-8"
        >
          {steps.map((step: any, index: number) => {
            const Icon = stepIcons[index] || Package
            return (
              <motion.div key={index} variants={scaleIn}>
                <div className="group relative h-full bg-slate-50 dark:bg-slate-900 rounded-3xl p-8 border border-slate-100 dark:border-slate-800 hover:border-indigo-200 dark:hover:border-indigo-800 transition-all duration-300 hover:shadow-xl hover:shadow-indigo-500/10">
                  <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                    <span className="text-8xl font-bold text-indigo-600">
                      {index + 1}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm mb-6 group-hover:scale-110 transition-transform duration-300 border border-slate-100 dark:border-slate-700">
                      <Icon className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <h3 className="text-xl font-bold mb-3 text-slate-900 dark:text-white">
                      {step.title || "Step " + (index + 1)}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {step.description || "Description"}
                    </p>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}

function BenefitsSection({
  dictionary,
  lang: _lang,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
}) {
  const t = dictionary.landingPage?.benefits || {}
  const itemsObj = t.items || {}
  const items = Object.values(itemsObj)
  const benefitIcons = [
    TrendingUp,
    Truck,
    Warehouse,
    Clock,
    Shield,
    BadgePercent,
  ]

  return (
    <section className="py-24 w-full bg-slate-50 dark:bg-slate-900/50">
      <div className="container mx-auto px-4">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2
            variants={fadeInUp}
            className="text-3xl md:text-4xl font-bold mb-4 text-slate-900 dark:text-white"
          >
            {t.title || "Why Choose Us"}
          </motion.h2>
          <motion.p
            variants={fadeInUp}
            className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto"
          >
            {t.subtitle || "Everything you need to grow your business"}
          </motion.p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {items.map((item: any, index: number) => {
            const Icon = benefitIcons[index] || Package
            return (
              <motion.div key={index} variants={fadeInUp}>
                <Card className="h-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-200 dark:hover:border-indigo-800 transition-all duration-300 group hover:shadow-lg hover:shadow-indigo-500/5">
                  <CardContent className="p-8">
                    <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl flex items-center justify-center mb-6 group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-300">
                      <Icon className="w-6 h-6 text-indigo-600 dark:text-indigo-400 group-hover:text-white transition-colors duration-300" />
                    </div>
                    <h3 className="text-lg font-bold mb-3 text-slate-900 dark:text-white">
                      {item.title || "Benefit " + (index + 1)}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                      {item.description || "Description"}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}

function WarehouseSection({
  dictionary,
  lang: _lang,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
}) {
  const t = dictionary.landingPage?.warehouse || {}
  const citiesObj = t.cities || {}
  const locations = [
    { city: citiesObj.fes || "Fès", active: true },
    { city: citiesObj.casablanca || "Casablanca", active: false },
    { city: citiesObj.marrakech || "Marrakech", active: false },
  ]

  return (
    <section className="py-24 w-full bg-white dark:bg-slate-950">
      <div className="container mx-auto px-4">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2
            variants={fadeInUp}
            className="text-3xl md:text-4xl font-bold mb-4 text-slate-900 dark:text-white"
          >
            {t.title || "Our Warehouses"}
          </motion.h2>
          <motion.p
            variants={fadeInUp}
            className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto"
          >
            {t.subtitle || "Strategic locations across Morocco"}
          </motion.p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto"
        >
          {locations.map((location: any, index: number) => (
            <motion.div key={index} variants={scaleIn}>
              <div
                className={cn(
                  "relative overflow-hidden rounded-3xl p-8 transition-all duration-300 border",
                  location.active
                    ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-white border-transparent shadow-xl shadow-indigo-500/30"
                    : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                )}
              >
                <div className="flex flex-col items-center text-center">
                  <div
                    className={cn(
                      "w-16 h-16 rounded-full flex items-center justify-center mb-6",
                      location.active
                        ? "bg-white/20 backdrop-blur-sm"
                        : "bg-white dark:bg-slate-800 shadow-sm"
                    )}
                  >
                    <MapPin
                      className={cn(
                        "w-8 h-8",
                        location.active ? "text-white" : "text-slate-400"
                      )}
                    />
                  </div>
                  <h3
                    className={cn(
                      "text-2xl font-bold mb-4",
                      !location.active && "text-slate-900 dark:text-white"
                    )}
                  >
                    {location.city || "City"}
                  </h3>
                  <Badge
                    className={cn(
                      "px-4 py-1.5 rounded-full text-sm font-medium border-0",
                      location.active
                        ? "bg-white text-indigo-600 hover:bg-white/90"
                        : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    )}
                  >
                    {location.active
                      ? t.activeLabel || "Active"
                      : t.comingSoonLabel || "Coming Soon"}
                  </Badge>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

function TestimonialSection({
  dictionary,
  lang: _lang,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
}) {
  const t = dictionary.landingPage?.testimonial || {}

  return (
    <section className="py-24 w-full bg-slate-50 dark:bg-slate-900/50">
      <div className="container mx-auto px-4">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeInUp}
          className="max-w-4xl mx-auto"
        >
          <div className="relative bg-white dark:bg-slate-900 rounded-[2.5rem] p-10 md:p-16 shadow-2xl shadow-indigo-500/10 border border-slate-100 dark:border-slate-800 text-center">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="w-20 h-20 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-full flex items-center justify-center shadow-lg shadow-indigo-500/30 border-4 border-white dark:border-slate-950">
                <span className="text-3xl font-bold text-white">
                  {(t.author || "S").charAt(0)}
                </span>
              </div>
            </div>

            <div className="mt-8">
              <div className="flex justify-center gap-1 mb-8">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className="w-6 h-6 fill-amber-400 text-amber-400"
                  />
                ))}
              </div>
              <blockquote className="text-2xl md:text-3xl font-medium mb-10 leading-relaxed text-slate-900 dark:text-white">
                &quot;
                {t.quote ||
                  "Since I started using Maroc Affiliate, my delivery costs have dropped by 40%. My customers receive their orders faster and I can focus on what I do best - selling quality hijabs."}
                &quot;
              </blockquote>
              <div>
                <div className="font-bold text-xl text-slate-900 dark:text-white">
                  {t.author || "Souad M."}
                </div>
                <div className="text-slate-600 dark:text-slate-400 mt-1">
                  {t.role || "Hijab Seller"}
                </div>
                <div className="flex items-center justify-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 mt-2">
                  <MapPin className="w-3 h-3" />
                  {t.location || "Fès, Morocco"}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function FAQSection({
  dictionary,
  lang: _lang,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
}) {
  const t = dictionary.landingPage?.faq || {}
  const itemsObj = t.items || {}
  const items = Object.values(itemsObj)
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section className="py-24 w-full bg-white dark:bg-slate-950">
      <div className="container mx-auto px-4">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2
            variants={fadeInUp}
            className="text-3xl md:text-4xl font-bold mb-4 text-slate-900 dark:text-white"
          >
            {t.title || "Frequently Asked Questions"}
          </motion.h2>
          <motion.p
            variants={fadeInUp}
            className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto"
          >
            {t.subtitle || "Got questions? We have answers."}
          </motion.p>
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="max-w-3xl mx-auto space-y-4"
        >
          {items.map((item: any, index: number) => (
            <motion.div key={index} variants={fadeInUp}>
              <div
                className={cn(
                  "border rounded-2xl overflow-hidden transition-all duration-300",
                  openIndex === index
                    ? "border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-900/10"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                )}
              >
                <button
                  onClick={() =>
                    setOpenIndex(openIndex === index ? null : index)
                  }
                  className="w-full p-6 text-left flex items-center justify-between gap-4"
                >
                  <span className="font-semibold text-lg text-slate-900 dark:text-white">
                    {item.question || "Question " + (index + 1)}
                  </span>
                  {openIndex === index ? (
                    <ChevronUp className="w-5 h-5 text-indigo-600 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  )}
                </button>
                <AnimatePresence>
                  {openIndex === index && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="px-6 pb-6 text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.answer || "Answer"}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

function CTASection({
  dictionary,
  lang,
  dashboardUrl,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
  dashboardUrl: string | null
}) {
  const t = dictionary.landingPage?.cta || {}

  return (
    <section className="py-24 w-full relative overflow-hidden">
      <div className="absolute inset-0 bg-slate-900 dark:bg-slate-950">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-600/20 to-indigo-600/20" />
      </div>

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="max-w-4xl mx-auto text-center"
        >
          <motion.h2
            variants={fadeInUp}
            className="text-4xl md:text-5xl lg:text-6xl font-bold mb-8 text-white tracking-tight"
          >
            {t.title || "Ready to Start Selling?"}
          </motion.h2>
          <motion.p
            variants={fadeInUp}
            className="text-xl text-slate-300 max-w-2xl mx-auto mb-12 leading-relaxed"
          >
            {t.subtitle ||
              "Join hundreds of successful sellers on Maroc Affiliate and transform your business today."}
          </motion.p>
          <motion.div variants={fadeInUp}>
            {dashboardUrl ? (
              <Link href={dashboardUrl}>
                <Button
                  size="lg"
                  className="bg-white text-indigo-600 hover:bg-slate-100 rounded-full px-10 h-16 text-lg font-bold shadow-2xl shadow-white/10 transition-all hover:-translate-y-1"
                >
                  {dictionary.landingPage?.nav?.dashboard || "Go to Dashboard"}
                  <ArrowRight className="w-5 h-5 ms-2" />
                </Button>
              </Link>
            ) : (
              <Link href={ensureLocalizedPathname("/register", lang)}>
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-full px-10 h-16 text-lg font-bold shadow-2xl shadow-indigo-500/40 transition-all hover:-translate-y-1 border border-white/10"
                >
                  {t.button || "Create Free Account"}
                  <Rocket className="w-5 h-5 ms-2" />
                </Button>
              </Link>
            )}
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}

function FooterSection({
  dictionary,
  lang: _lang,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
}) {
  const t = dictionary.landingPage?.footer || {}

  return (
    <footer className="py-12 bg-slate-950 text-slate-400 border-t border-slate-900">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-900/20">
              <Package className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-white">
              Maroc Affiliate
            </span>
          </div>

          <div className="flex flex-wrap justify-center items-center gap-8 text-sm font-medium">
            <Link href="#" className="hover:text-white transition-colors">
              {t.privacy || "Privacy Policy"}
            </Link>
            <Link href="#" className="hover:text-white transition-colors">
              {t.terms || "Terms of Service"}
            </Link>
            <Link href="#" className="hover:text-white transition-colors">
              {t.contact || "Contact Us"}
            </Link>
          </div>

          <div className="text-sm text-slate-500">
            {t.copyright?.replace(
              "{year}",
              new Date().getFullYear().toString()
            ) ||
              "© " +
                new Date().getFullYear() +
                " Maroc Affiliate. All rights reserved."}
          </div>
        </div>
      </div>
    </footer>
  )
}

export default function LandingPageClient({
  dictionary,
  locale,
  session: _session,
}: LandingPageClientProps) {
  const { data: session, status } = useSession()
  const [dashboardUrl, setDashboardUrl] = useState<string | null>(null)
  const lang = locale // Alias for internal use

  useEffect(() => {
    if (status === "authenticated" && session) {
      const url = getUserDashboardUrl(session as any)
      setDashboardUrl(url)
    }
  }, [session, status])

  return (
    <div
      className={cn(
        "min-h-screen w-full overflow-x-hidden bg-slate-50 dark:bg-slate-950",
        lang === "ar" && "rtl"
      )}
    >
      <Navbar dictionary={dictionary} lang={lang} dashboardUrl={dashboardUrl} />
      <HeroSection
        dictionary={dictionary}
        lang={lang}
        dashboardUrl={dashboardUrl}
      />
      <HowItWorksSection dictionary={dictionary} lang={lang} />
      <BenefitsSection dictionary={dictionary} lang={lang} />
      <WarehouseSection dictionary={dictionary} lang={lang} />
      <TestimonialSection dictionary={dictionary} lang={lang} />
      <FAQSection dictionary={dictionary} lang={lang} />
      <CTASection
        dictionary={dictionary}
        lang={lang}
        dashboardUrl={dashboardUrl}
      />
      <FooterSection dictionary={dictionary} lang={lang} />
    </div>
  )
}
