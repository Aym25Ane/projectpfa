"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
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
  Package,
  Rocket,
  Shield,
  Star,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
  X,
} from "lucide-react"

import styles from "./landing-page-client.module.css"

import type { LocaleType } from "@/types"
import type { Session } from "next-auth"

import { getUserDashboardUrl } from "@/lib/dashboard-redirect"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn } from "@/lib/utils"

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

function SectionBg() {
  return (
    <div className={styles.sectionBg}>
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className={styles.sectionBgSvg}
      >
        <defs>
          <radialGradient id="redTint" cx="0%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#E63946" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="greenTint" cx="100%" cy="70%" r="80%">
            <stop offset="0%" stopColor="#2A9D8F" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#redTint)" />
        <rect width="1440" height="900" fill="url(#greenTint)" />
        <path
          d="M0 600 C 300 500, 600 700, 900 600 C 1100 520, 1300 650, 1440 600 L1440 900 L0 900 Z"
          fill="#000"
          opacity="0.025"
        />
      </svg>
    </div>
  )
}

function Navbar({
  dictionary,
  lang,
  dashboardUrl,
}: {
  dictionary: Record<string, any>
  lang: LocaleType
  dashboardUrl: string | null
}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false)
  const langMenuRef = useRef<HTMLDivElement | null>(null)
  const t = dictionary.landingPage?.nav || {}

  const languages = [
    { code: "en", label: "English", flag: "🇬🇧" },
    { code: "fr", label: "Français", flag: "🇫🇷" },
    { code: "ar", label: "العربية", flag: "🇲🇦" },
  ]

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node
      if (!langMenuRef.current?.contains(target)) {
        setIsLangMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handleOutsideClick)
    return () => document.removeEventListener("mousedown", handleOutsideClick)
  }, [])

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={styles.navbar}
    >
      <div className={styles.navInner}>
        <div className={styles.navRow}>
          <Link
            href={ensureLocalizedPathname("/", lang)}
            className={styles.logoLink}
            aria-label="Maroc Affiliate"
          >
            <Image
              src="/images/logo.png"
              alt="Maroc Affiliate"
              width={260}
              height={76}
              priority
              sizes="(max-width: 768px) 180px, 260px"
              className={styles.logo}
            />
          </Link>

          <div className={styles.desktopActions}>
            <div className={styles.languageWrap} ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setIsLangMenuOpen((prev) => !prev)}
                className={styles.languagePill}
                aria-expanded={isLangMenuOpen}
              >
                <Globe className="w-4 h-4" />
                <span>{languages.find((l) => l.code === lang)?.flag}</span>
                <ChevronDown className="w-4 h-4" />
              </button>
              <div
                className={cn(
                  styles.languageMenu,
                  isLangMenuOpen && styles.languageMenuOpen
                )}
              >
                {languages.map((language) => (
                  <Link
                    key={language.code}
                    href={ensureLocalizedPathname("/", language.code)}
                    className={cn(
                      styles.languageItem,
                      lang === language.code && styles.languageItemActive
                    )}
                    onClick={() => setIsLangMenuOpen(false)}
                  >
                    <span>{language.flag}</span>
                    <span>{language.label}</span>
                    {lang === language.code && (
                      <Check className="w-4 h-4 ms-auto" />
                    )}
                  </Link>
                ))}
              </div>
            </div>

            {dashboardUrl ? (
              <Link href={dashboardUrl} className={styles.loginTextBtn}>
                {t.dashboard || "Dashboard"}
                <LayoutDashboard className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href={ensureLocalizedPathname("/sign-in", lang)}
                  className={styles.loginTextBtn}
                >
                  {t.signIn || "Sign In"}
                </Link>
                <Link
                  href={ensureLocalizedPathname("/register", lang)}
                  className={styles.registerGradientBtn}
                >
                  {t.signUp || "Sign Up"}
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className={styles.mobileMenuBtn}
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
              className={styles.mobileMenu}
            >
              <div className={styles.mobileMenuContent}>
                <div className={styles.mobileLangList}>
                  {languages.map((language) => (
                    <Link
                      key={language.code}
                      href={ensureLocalizedPathname("/", language.code)}
                      className={cn(
                        styles.mobileLangItem,
                        lang === language.code && styles.mobileLangItemActive
                      )}
                    >
                      <span>{language.flag}</span>
                      <span className="font-medium">{language.label}</span>
                      {lang === language.code && (
                        <Check className="w-4 h-4 ms-auto" />
                      )}
                    </Link>
                  ))}
                </div>

                {dashboardUrl ? (
                  <Link href={dashboardUrl} className={styles.mobilePrimaryBtn}>
                    <span>{t.dashboard || "Dashboard"}</span>
                  </Link>
                ) : (
                  <div className={styles.mobileAuthList}>
                    <Link
                      href={ensureLocalizedPathname("/sign-in", lang)}
                      className={styles.mobileGhostBtn}
                    >
                      {t.signIn || "Sign In"}
                    </Link>
                    <Link
                      href={ensureLocalizedPathname("/register", lang)}
                      className={styles.mobilePrimaryBtn}
                    >
                      {t.signUp || "Sign Up"}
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
  const statsT = dictionary.landingPage?.stats || {}
  const isRtl = lang === "ar"

  const subtitleRaw =
    t.subtitle ||
    "Join Maroc Affiliate and ship from the warehouse closest to your customer."
  const descriptionText =
    t.description ||
    "Reduce delivery costs by 30-50% with our multi-warehouse network."

  const escapedDescription = String(descriptionText)
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const subtitleText = String(subtitleRaw)
    .replace(new RegExp(`\\s*${escapedDescription}\\.?\\s*$`, "i"), "")
    .trim()

  return (
    <section className={styles.heroSection}>
      <Image
        src="/images/landing-bg.png"
        alt="Maroc Affiliate background"
        fill
        priority
        fetchPriority="high"
        sizes="100vw"
        className={styles.heroBackground}
      />
      <div className={styles.heroOverlay} />

      <div className={styles.heroContainer}>
        <div className={styles.heroGrid}>
          <motion.div
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
            className={cn(styles.heroLeft, isRtl && "lg:order-2")}
          >
            <motion.h1 variants={fadeInUp} className={styles.heroTitle}>
              <span className={styles.heroTitleRed}>
                {t.title || "Sell More,"}
              </span>{" "}
              <span className={styles.heroTitleGreen}>
                {t.titleAccent || "Ship for Less"}
              </span>
            </motion.h1>

            <motion.p variants={fadeInUp} className={styles.heroSubtitleStrong}>
              {subtitleText || subtitleRaw}
            </motion.p>

            <motion.p variants={fadeInUp} className={styles.heroSubtitleSoft}>
              {descriptionText}
            </motion.p>

            <motion.div variants={fadeInUp} className={styles.heroActions}>
              {dashboardUrl ? (
                <Link href={dashboardUrl} className={styles.ctaPrimaryBtn}>
                  {dictionary.landingPage?.nav?.dashboard || "Dashboard"}
                  <ArrowRight className="w-5 h-5" />
                </Link>
              ) : (
                <>
                  <Link
                    href={ensureLocalizedPathname("/register", lang)}
                    className={styles.ctaPrimaryBtn}
                  >
                    {t.cta || "Start Selling Today"}
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                  <Link
                    href={ensureLocalizedPathname("/sign-in", lang)}
                    className={styles.ctaSecondaryBtn}
                  >
                    {t.ctaSecondary || "Sign In"}
                  </Link>
                </>
              )}
            </motion.div>

            <motion.div variants={fadeInUp} className={styles.statsRow}>
              <div className={styles.statCard}>
                <div className={styles.statValue}>
                  <Warehouse className="w-5 h-5" />{" "}
                  {statsT?.warehouses?.value || "3+"}
                </div>
                <div className={styles.statLabel}>
                  {statsT?.warehouses?.label || "Warehouses"}
                </div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statValue}>
                  <Check className="w-5 h-5" />{" "}
                  {statsT?.sellers?.value || "500+"}
                </div>
                <div className={styles.statLabel}>
                  {statsT?.sellers?.label || "Active Sellers"}
                </div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statValue}>
                  <TrendingUp className="w-5 h-5" />{" "}
                  {statsT?.cities?.value || "50+"}
                </div>
                <div className={styles.statLabel}>
                  {statsT?.cities?.label || "Cities Covered"}
                </div>
              </div>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.2, ease: "easeOut" }}
            className={cn(styles.heroRight, isRtl && "lg:order-1")}
          >
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{
                repeat: Infinity,
                duration: 3.5,
                ease: "easeInOut",
              }}
              className={styles.savingBadge}
            >
              <span className={styles.savingBadgeIcon}>
                <TrendingUp className="w-5 h-5" />
              </span>
              <div>
                <p>{t.savingsBadge?.label || "Average Savings:"}</p>
                <strong>{t.savingsBadge?.value || "45%"}</strong>
              </div>
            </motion.div>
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
    <section id="how-it-works" className={styles.section}>
      <SectionBg />
      <div className={styles.sectionInner}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2 variants={fadeInUp} className={styles.sectionTitle}>
            {t.title || "How It Works"}
          </motion.h2>
          <motion.p variants={fadeInUp} className={styles.sectionSubtitle}>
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
            const accentColors = [
              {
                num: "text-red-600/15",
                icon: "text-red-600",
                hover: "hover:border-red-200",
              },
              {
                num: "text-green-600/15",
                icon: "text-green-700",
                hover: "hover:border-green-200",
              },
              {
                num: "text-red-600/15",
                icon: "text-red-600",
                hover: "hover:border-red-200",
              },
            ]
            const accent = accentColors[index] || accentColors[0]
            return (
              <motion.div key={index} variants={scaleIn}>
                <div
                  className={cn(
                    "group relative h-full bg-white rounded-3xl p-8 border border-slate-200/80",
                    accent.hover,
                    "transition-all duration-300 hover:shadow-xl hover:shadow-slate-900/5"
                  )}
                >
                  <div className="absolute top-0 right-0 p-6 opacity-100 group-hover:opacity-100 transition-opacity">
                    <span className={cn("text-8xl font-bold", accent.num)}>
                      {index + 1}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center shadow-sm mb-6 group-hover:scale-110 transition-transform duration-300 border border-slate-100">
                      <Icon className={cn("w-8 h-8", accent.icon)} />
                    </div>
                    <h3 className="text-xl font-bold mb-3 text-slate-900">
                      {step.title || "Step " + (index + 1)}
                    </h3>
                    <p className="text-slate-600 leading-relaxed">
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
    <section className={styles.section}>
      <SectionBg />
      <div className={styles.sectionInner}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2 variants={fadeInUp} className={styles.sectionTitle}>
            {t.title || "Why Choose Us"}
          </motion.h2>
          <motion.p variants={fadeInUp} className={styles.sectionSubtitle}>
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
            const isEven = index % 2 === 0
            return (
              <motion.div key={index} variants={fadeInUp}>
                <Card className="h-full bg-white border-slate-200/80 hover:border-red-200 transition-all duration-300 group hover:shadow-lg hover:shadow-slate-900/5">
                  <CardContent className="p-8">
                    <div
                      className={cn(
                        "w-12 h-12 rounded-xl flex items-center justify-center mb-6 transition-colors duration-300",
                        isEven
                          ? "bg-red-50 group-hover:bg-red-600"
                          : "bg-green-50 group-hover:bg-green-700"
                      )}
                    >
                      <Icon
                        className={cn(
                          "w-6 h-6 group-hover:text-white transition-colors duration-300",
                          isEven ? "text-red-600" : "text-green-700"
                        )}
                      />
                    </div>
                    <h3 className="text-lg font-bold mb-3 text-slate-900">
                      {item.title || "Benefit " + (index + 1)}
                    </h3>
                    <p className="text-slate-600 text-sm leading-relaxed">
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
    <section className={styles.section}>
      <SectionBg />
      <div className={styles.sectionInner}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2 variants={fadeInUp} className={styles.sectionTitle}>
            {t.title || "Our Warehouses"}
          </motion.h2>
          <motion.p variants={fadeInUp} className={styles.sectionSubtitle}>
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
                    ? "bg-gradient-to-br from-red-600 to-green-700 text-white border-transparent shadow-xl shadow-red-500/20"
                    : "bg-white border-slate-200/80"
                )}
              >
                <div className="flex flex-col items-center text-center">
                  <div
                    className={cn(
                      "w-16 h-16 rounded-full flex items-center justify-center mb-6",
                      location.active
                        ? "bg-white/20 backdrop-blur-sm"
                        : "bg-slate-50 shadow-sm"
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
                      !location.active && "text-slate-900"
                    )}
                  >
                    {location.city || "City"}
                  </h3>
                  <Badge
                    className={cn(
                      "px-4 py-1.5 rounded-full text-sm font-medium border-0",
                      location.active
                        ? "bg-white text-red-600 hover:bg-white/90"
                        : "bg-slate-100 text-slate-500"
                    )}
                  >
                    {location.active
                      ? t.current || "Active"
                      : t.comingSoon || "Coming Soon"}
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
    <section className={styles.section}>
      <SectionBg />
      <div className={styles.sectionInner}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={fadeInUp}
          className="max-w-4xl mx-auto"
        >
          <div className="relative bg-white rounded-[2.5rem] p-10 md:p-16 shadow-2xl shadow-slate-900/5 border border-slate-200/80 text-center">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="w-20 h-20 bg-gradient-to-br from-red-600 to-green-700 rounded-full flex items-center justify-center shadow-lg shadow-red-500/20 border-4 border-white">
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
              <blockquote className="text-2xl md:text-3xl font-medium mb-10 leading-relaxed text-slate-900">
                &quot;
                {t.quote ||
                  "Since I started using Maroc Affiliate, my delivery costs have dropped significantly. Shipping from the nearest warehouse saves me thousands every month!"}
                &quot;
              </blockquote>
              <div>
                <div className="font-bold text-xl text-slate-900">
                  {t.author || "Souad M."}
                </div>
                <div className="text-slate-600 mt-1">{t.role || "Seller"}</div>
                <div className="flex items-center justify-center gap-1 text-sm text-red-600 mt-2">
                  <MapPin className="w-3 h-3" />
                  {t.city || "Fès"}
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
    <section className={styles.section}>
      <SectionBg />
      <div className={styles.sectionInner}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="text-center mb-16"
        >
          <motion.h2 variants={fadeInUp} className={styles.sectionTitle}>
            {t.title || "Frequently Asked Questions"}
          </motion.h2>
          <motion.p variants={fadeInUp} className={styles.sectionSubtitle}>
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
                    ? "border-red-200 bg-red-50/30"
                    : "border-slate-200/80 bg-white"
                )}
              >
                <button
                  onClick={() =>
                    setOpenIndex(openIndex === index ? null : index)
                  }
                  className="w-full p-6 text-left flex items-center justify-between gap-4"
                >
                  <span className="font-semibold text-lg text-slate-900">
                    {item.question || "Question " + (index + 1)}
                  </span>
                  {openIndex === index ? (
                    <ChevronUp className="w-5 h-5 text-red-600 flex-shrink-0" />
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
                      <div className="px-6 pb-6 text-slate-600 leading-relaxed">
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
    <section className={styles.section}>
      <SectionBg />
      <div className={styles.sectionInner}>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={staggerContainer}
          className="max-w-4xl mx-auto text-center"
        >
          <motion.h2
            variants={fadeInUp}
            className="text-4xl md:text-5xl lg:text-6xl font-bold mb-8 text-slate-900 tracking-tight"
          >
            {t.title || "Ready to Start Selling?"}
          </motion.h2>
          <motion.p
            variants={fadeInUp}
            className="text-xl text-slate-600 max-w-2xl mx-auto mb-12 leading-relaxed"
          >
            {t.subtitle ||
              "Join hundreds of successful sellers on Maroc Affiliate and transform your business today."}
          </motion.p>
          <motion.div variants={fadeInUp}>
            {dashboardUrl ? (
              <Link href={dashboardUrl}>
                <Button
                  size="lg"
                  className="bg-white text-slate-900 hover:bg-slate-50 rounded-full px-10 h-16 text-lg font-bold shadow-xl shadow-slate-900/10 transition-all hover:-translate-y-1 border border-slate-200"
                >
                  {dictionary.landingPage?.nav?.dashboard || "Go to Dashboard"}
                  <ArrowRight className="w-5 h-5 ms-2" />
                </Button>
              </Link>
            ) : (
              <Link href={ensureLocalizedPathname("/register", lang)}>
                <Button
                  size="lg"
                  className="bg-gradient-to-r from-rose-600 via-red-600 to-green-600 hover:from-rose-500 hover:to-green-500 text-white rounded-full px-10 h-16 text-lg font-bold shadow-2xl shadow-red-500/25 transition-all hover:-translate-y-1 border border-white/20"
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
    <footer className={styles.footer}>
      <div className={styles.sectionInner}>
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <Link
            href={ensureLocalizedPathname("/", _lang)}
            className="inline-flex items-center"
          >
            <Image
              src="/images/logo.png"
              alt="Maroc Affiliate"
              width={160}
              height={46}
              unoptimized
              className="h-auto w-[140px]"
            />
          </Link>

          <div className="flex flex-wrap justify-center items-center gap-8 text-sm font-medium text-slate-600">
            <Link href="#" className="hover:text-slate-900 transition-colors">
              {t.privacy || "Privacy"}
            </Link>
            <Link href="#" className="hover:text-slate-900 transition-colors">
              {t.terms || "Terms"}
            </Link>
            <Link href="#" className="hover:text-slate-900 transition-colors">
              {t.contact || "Contact"}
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
      dir={lang === "ar" ? "rtl" : "ltr"}
      className={cn(styles.pageRoot, lang === "ar" && styles.rtl)}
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
