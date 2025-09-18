"use client"

import { ArrowRight, MoonStar, Sun, SunMoon, Sparkles, Star, Zap, Shield, TrendingUp, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useSettings } from "@/hooks/use-settings"
import type { ModeType } from "@/types"
import type { DictionaryType } from "@/lib/get-dictionary"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { LanguageDropdown } from "@/components/language-dropdown"

const modeIcons = {
  light: Sun,
  dark: MoonStar,
  system: SunMoon,
}

interface LandingPageClientProps {
  dictionary: DictionaryType
}

export function LandingPageClient({ dictionary }: LandingPageClientProps) {
  const { settings, updateSettings } = useSettings()
  const [mounted, setMounted] = useState(false)
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 })

  const mode = settings.mode
  const ModeIcon = modeIcons[mode]

  const toggleMode = () => {
    const nextMode: ModeType = mode === "light" ? "dark" : mode === "dark" ? "system" : "light"
    updateSettings({ ...settings, mode: nextMode })
  }

  useEffect(() => {
    setMounted(true)

    const handleMouseMove = (e: MouseEvent) => {
      setMousePosition({ x: e.clientX, y: e.clientY })
    }

    window.addEventListener("mousemove", handleMouseMove)
    return () => window.removeEventListener("mousemove", handleMouseMove)
  }, [])

  const landingTexts = dictionary.landingPage

  return (
    <div className="min-h-screen bg-background relative overflow-hidden w-full">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Background floating elements - reduced on mobile for performance */}
        <div className="absolute top-20 left-4 sm:left-20 w-48 h-48 sm:w-72 sm:h-72 bg-primary/10 sm:bg-primary/20 rounded-full blur-2xl sm:blur-3xl animate-float"></div>
        <div
          className="absolute top-40 right-4 sm:right-32 w-60 h-60 sm:w-96 sm:h-96 bg-secondary/8 sm:bg-secondary/15 rounded-full blur-2xl sm:blur-3xl animate-float"
          style={{ animationDelay: "2s" }}
        ></div>
        <div
          className="absolute bottom-32 left-1/4 sm:left-1/3 w-52 h-52 sm:w-80 sm:h-80 bg-accent/5 sm:bg-accent/10 rounded-full blur-2xl sm:blur-3xl animate-float"
          style={{ animationDelay: "4s" }}
        ></div>

        {/* Interactive cursor glow - only on larger screens for performance */}
        <div
          className="hidden sm:block absolute w-96 h-96 bg-primary/5 rounded-full blur-3xl transition-all duration-300 ease-out pointer-events-none"
          style={{
            left: mousePosition.x - 192,
            top: mousePosition.y - 192,
          }}
        ></div>
      </div>

      <nav className="relative z-50 border-b border-border/40 glass-effect">
        <div className="container">
          <div className="flex h-16 items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center space-x-2 sm:space-x-3 group flex-shrink-0">
              <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300 animate-glow">
                <Sparkles className="text-primary-foreground h-3 w-3 sm:h-4 sm:w-4" />
              </div>
              <span className="font-bold text-lg sm:text-xl tracking-tight">
                Shad<span className="text-gradient">Board</span>
              </span>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-3 lg:space-x-4">
              <LanguageDropdown dictionary={dictionary} />
              
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleMode}
                className="h-9 w-9 px-0 hover:bg-primary/10 transition-all duration-300"
              >
                {mounted && <ModeIcon className="h-4 w-4" />}
              </Button>

              <Link href="/sign-in">
                <Button variant="ghost" size="sm" className="hover:bg-primary/10 transition-all duration-300">
                  {landingTexts.cta.signIn}
                </Button>
              </Link>
              <Link href="/sign-up">
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-lg hover:shadow-xl transition-all duration-300"
                >
                  {landingTexts.cta.signUp}
                </Button>
              </Link>
            </div>

            {/* Mobile Navigation */}
            <div className="flex md:hidden items-center space-x-2">
              <LanguageDropdown dictionary={dictionary} />
              
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleMode}
                className="h-8 w-8 px-0 hover:bg-primary/10 transition-all duration-300"
              >
                {mounted && <ModeIcon className="h-3 w-3" />}
              </Button>

              <Link href="/auth/sign-up">
                <Button
                  size="sm"
                  className="bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-lg hover:shadow-xl transition-all duration-300 text-xs px-3 py-2"
                >
                  {landingTexts.cta.signUp}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <section className="relative z-10 container w-full px-4 sm:px-6 lg:px-8">
        <div className="grid place-items-center lg:max-w-screen-xl gap-8 sm:gap-12 mx-auto py-16 sm:py-24 md:py-40">
          <div className="text-center space-y-8 sm:space-y-12">
            <Badge
              variant="outline"
              className="text-xs sm:text-sm py-2 sm:py-3 px-4 sm:px-6 bg-card/50 backdrop-blur-sm border-primary/20 hover:border-primary/40 transition-all duration-300"
            >
              <span className="mr-2 sm:mr-3">
                <Badge className="bg-gradient-to-r from-primary to-secondary text-primary-foreground shadow-lg">
                  <Star className="w-2 h-2 sm:w-3 sm:h-3 mr-1" />
                  {landingTexts.badge.new}
                </Badge>
              </span>
              <span className="text-foreground/80 text-xs sm:text-sm">{landingTexts.badge.inventorySystemOut}</span>
            </Badge>

            <div className="max-w-5xl mx-auto text-center space-y-4 sm:space-y-6">
              <h1 className="text-3xl sm:text-4xl md:text-6xl lg:text-7xl xl:text-8xl font-bold tracking-tight text-balance leading-tight sm:leading-[0.9] px-2 sm:px-0">
                <span className="block sm:inline">{landingTexts.hero.readyToElevate}{" "}</span>
                <span className="relative inline-block">
                  <span className="text-gradient animate-shimmer">{landingTexts.hero.elevate}</span>
                  <div className="absolute -inset-1 bg-gradient-to-r from-primary/20 to-secondary/20 blur-lg -z-10"></div>
                </span>
                <br />
                <span className="block">{landingTexts.hero.yourBusiness}</span>
              </h1>

              <p className="max-w-3xl mx-auto text-base sm:text-lg md:text-xl lg:text-2xl text-muted-foreground leading-relaxed font-light px-4 sm:px-0">
                {landingTexts.hero.subtitle}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center items-center w-full max-w-md sm:max-w-none mx-auto px-4 sm:px-0">
              <Button
                size="lg"
                className="group bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-2xl hover:shadow-3xl transition-all duration-500 text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-xl sm:rounded-2xl w-full sm:w-auto min-h-[48px]"
              >
                <Link href="/sign-in" className="flex items-center justify-center w-full">
                  <span>{landingTexts.cta.startJourney}</span>
                  <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:translate-x-1 transition-transform duration-300" />
                </Link>
              </Button>

              <Button
                variant="outline"
                size="lg"
                className="group border-2 border-primary/20 hover:border-primary/40 bg-card/50 backdrop-blur-sm hover:bg-card/80 transition-all duration-300 text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-xl sm:rounded-2xl w-full sm:w-auto min-h-[48px]"
              >
                <span>{landingTexts.cta.watchDemo}</span>
                <Sparkles className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:rotate-12 transition-transform duration-300" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 mt-16 sm:mt-20 w-full max-w-6xl px-4 sm:px-0">
            {[
              {
                icon: Zap,
                title: landingTexts.features.lightningFast.title,
                description: landingTexts.features.lightningFast.description,
              },
              {
                icon: Shield,
                title: landingTexts.features.enterpriseSecurity.title,
                description: landingTexts.features.enterpriseSecurity.description,
              },
              {
                icon: TrendingUp,
                title: landingTexts.features.growthAnalytics.title,
                description: landingTexts.features.growthAnalytics.description,
              },
            ].map((feature, index) => (
              <Card
                key={index}
                className="group relative overflow-hidden bg-card/50 backdrop-blur-sm border-border/50 hover:border-primary/30 transition-all duration-500 hover:shadow-2xl hover:-translate-y-1 sm:hover:-translate-y-2"
              >
                <CardContent className="p-6 sm:p-8 text-center space-y-3 sm:space-y-4">
                  <div className="mx-auto w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-xl sm:rounded-2xl flex items-center justify-center group-hover:scale-105 sm:group-hover:scale-110 transition-transform duration-300">
                    <feature.icon className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-semibold text-foreground">{feature.title}</h3>
                  <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{feature.description}</p>
                </CardContent>
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-secondary/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
              </Card>
            ))}
          </div>

          <div className="relative group mt-16 sm:mt-20 w-full max-w-4xl px-4 sm:px-0">
            <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-secondary/20 to-primary/20 rounded-2xl sm:rounded-3xl blur-2xl sm:blur-3xl opacity-60 group-hover:opacity-80 transition-opacity duration-500"></div>

            <div className="relative bg-card/30 backdrop-blur-xl border border-border/50 rounded-2xl sm:rounded-3xl p-6 sm:p-8 lg:p-12 text-center space-y-4 sm:space-y-6">
              <div className="flex justify-center space-x-1 sm:space-x-2 mb-4 sm:mb-6">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 sm:h-6 sm:w-6 text-primary fill-current" />
                ))}
              </div>

              <blockquote className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-light text-foreground/90 italic leading-relaxed px-2 sm:px-0">
                &ldquo;{landingTexts.testimonial.quote}&rdquo;
              </blockquote>

              <div className="flex items-center justify-center space-x-3 sm:space-x-4 pt-4 sm:pt-6">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center flex-shrink-0">
                  <Users className="h-5 w-5 sm:h-6 sm:w-6 text-primary-foreground" />
                </div>
                <div className="text-left">
                  <div className="font-semibold text-foreground text-sm sm:text-base">{landingTexts.testimonial.author}</div>
                  <div className="text-xs sm:text-sm text-muted-foreground">{landingTexts.testimonial.position}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
