"use client"

import { useState, useMemo, useCallback, useRef } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useLocale } from "next-intl"
import { Search, MapPin, ChevronDown, User, X, Mic, ArrowRight, PlusCircle, Tractor } from "lucide-react"
import {
  AllToolsIcon,
  HarvestingPoleIcon,
  SprayerIcon,
  BrushCutterIcon,
  PowerTillerIcon,
  WaterPumpIcon,
} from "@/components/icons/farm-icons"
import { AppLogo } from "@/components/ui/app-logo"
import { ThemeToggle } from "@/components/ui/theme-toggle"
import { useSession } from "@/components/providers/session-provider"
import { getLocaleName } from "@/lib/utils"
import { ToolCard } from "@/components/tools/tool-card"
import { BottomNav } from "@/components/layout/bottom-nav"
import { type TalukOption, REGIONAL_TALUKS } from "./location-selector-sheet"
import { resolveRegisteredDispatchHub, calculateDistanceKm } from "@/lib/geo"
import { ActiveRentalBanner, type ActiveBookingData } from "./active-rental-banner"
import { useUserLocation } from "@/hooks/use-user-location"
import type { ToolCard as ToolCardType } from "@/types"

const LocationSelectorSheet = dynamic(
  () => import("./location-selector-sheet").then((mod) => mod.LocationSelectorSheet),
  { ssr: false }
)
const BookingBottomSheet = dynamic(
  () => import("@/components/tools/booking-bottom-sheet").then((mod) => mod.BookingBottomSheet),
  { ssr: false }
)
const VoiceSearchModal = dynamic(
  () => import("./voice-search-modal").then((mod) => mod.VoiceSearchModal),
  { ssr: false }
)

interface CategoryChip {
  id: string
  labelEn: string
  labelKn: string
  categories: string[]
  icon: React.ComponentType<{ size?: number; className?: string }>
}

const CATEGORY_CHIPS: CategoryChip[] = [
  {
    id: "ALL",
    labelEn: "All Tools",
    labelKn: "ಎಲ್ಲಾ ಉಪಕರಣಗಳು",
    categories: [],
    icon: AllToolsIcon,
  },
  {
    id: "POLES",
    labelEn: "Harvesting Poles",
    labelKn: "ಅಡಿಕೆ ಕೋಲುಗಳು",
    categories: ["CLIMBING_POLES", "HARVESTING_TOOLS"],
    icon: HarvestingPoleIcon,
  },
  {
    id: "SPRAYERS",
    labelEn: "Sprayers",
    labelKn: "ಸ್ಪ್ರೇಯರ್ಗಳು",
    categories: ["SPRAYERS"],
    icon: SprayerIcon,
  },
  {
    id: "CUTTERS",
    labelEn: "Brush Cutters",
    labelKn: "ಬ್ರಶ್ ಕಟ್ಟರ್",
    categories: ["PRUNERS_CUTTERS"],
    icon: BrushCutterIcon,
  },
  {
    id: "TILLERS",
    labelEn: "Tillers",
    labelKn: "ಟಿಲ್ಲರ್ಗಳು",
    categories: ["TILLERS", "TRANSPLANTERS"],
    icon: PowerTillerIcon,
  },
  {
    id: "PUMPS",
    labelEn: "Pumps",
    labelKn: "ನೀರಿನ ಪಂಪ್",
    categories: ["WATER_PUMPS"],
    icon: WaterPumpIcon,
  },
]

interface UtilityFeedClientProps {
  initialTools: ToolCardType[]
  activeBooking: ActiveBookingData | null
}

export function UtilityFeedClient({ initialTools, activeBooking }: UtilityFeedClientProps) {
  const locale = useLocale()
  const { data: session, status } = useSession()
  const toolsSectionRef = useRef<HTMLElement>(null)
  const { coords: liveGpsCoords, nearestHub: gpsNearestHub, distanceKm: gpsDistanceKm } = useUserLocation()

  const [manualLocation, setManualLocation] = useState<TalukOption | null>(null)
  const [manualGps, setManualGps] = useState<{ latitude: number; longitude: number } | null>(null)
  const [browseAnyway, setBrowseAnyway] = useState(false)
  const selectedLocation = manualLocation || gpsNearestHub || REGIONAL_TALUKS[0]
  const gpsCoords = manualGps || (liveGpsCoords ? { latitude: liveGpsCoords.latitude, longitude: liveGpsCoords.longitude } : null)

  const isOutOfCoverage = Boolean(
    !manualLocation && !browseAnyway && gpsCoords && gpsDistanceKm !== null && gpsDistanceKm > 60
  )

  const [isLocationSheetOpen, setIsLocationSheetOpen] = useState(false)
  const [selectedBookingTool, setSelectedBookingTool] = useState<ToolCardType | null>(null)
  const [isBookingSheetOpen, setIsBookingSheetOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL")
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false)

  const handleOpenBooking = useCallback((toolObj?: ToolCardType) => {
    if (toolObj) {
      setSelectedBookingTool(toolObj)
      setIsBookingSheetOpen(true)
    }
  }, [])

  const scrollToTools = () => {
    setSelectedCategoryId("ALL")
    toolsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const toggleLanguage = () => {
    const nextLocale = locale === "kn" ? "en" : "kn"
    if (typeof document !== "undefined") {
      document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=${365 * 24 * 60 * 60}; SameSite=Lax`
      window.location.reload()
    }
  }

  const activeCategory = useMemo(
    () => CATEGORY_CHIPS.find((c) => c.id === selectedCategoryId) || CATEGORY_CHIPS[0],
    [selectedCategoryId]
  )

  const filteredTools = useMemo(() => {
    return initialTools.filter((tool) => {
      if (activeCategory.categories.length > 0 && !activeCategory.categories.includes(tool.category)) {
        return false
      }

      if (selectedLocation && selectedLocation.id !== "all" && selectedLocation.name !== "All Areas") {
        const targetId = selectedLocation.id.toLowerCase()
        const targetName = selectedLocation.name.toLowerCase()
        const targetDistrict = (selectedLocation.district || "").toLowerCase()

        const toolTaluk = (tool.taluk || "").toLowerCase()
        const ownerTaluk = (tool.owner?.taluk || "").toLowerCase()
        const ownerVillage = (tool.owner?.village || "").toLowerCase()
        const offers = tool.ownerOffers || []

        const matchesMain =
          toolTaluk.includes(targetId) ||
          targetName.includes(toolTaluk) ||
          ownerTaluk.includes(targetId) ||
          targetName.includes(ownerTaluk) ||
          ownerVillage.includes(targetId) ||
          targetName.includes(ownerVillage) ||
          (targetDistrict && toolTaluk.includes(targetDistrict))

        const matchesOffers = offers.some((offer) => {
          const ot = (offer.taluk || offer.ownerLocation || "").toLowerCase()
          return ot.includes(targetId) || targetName.includes(ot)
        })

        if (!matchesMain && !matchesOffers) {
          return false
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const nameEn = (tool.name || "").toLowerCase()
        const nameKn = ((tool.translations?.kn as { name?: string })?.name || "").toLowerCase()
        const category = (tool.category || "").toLowerCase()
        const desc = (tool.description || "").toLowerCase()
        if (!nameEn.includes(q) && !nameKn.includes(q) && !category.includes(q) && !desc.includes(q)) {
          return false
        }
      }

      return true
    })
  }, [initialTools, activeCategory, searchQuery, selectedLocation])

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-background text-foreground pb-28 md:pb-12">
      {/* ── 1. Clean Top Bar (Sticky + pt-safe) ────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md pt-safe shadow-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-1.5 sm:gap-2.5 px-3 sm:px-4 py-2.5">
          {/* O~Bele Logo Mark */}
          <Link href="/" className="shrink-0 flex items-center" aria-label="O Bele Home">
            <AppLogo width={96} height={34} className="h-7 sm:h-8 w-auto" priority />
          </Link>

          {/* Compact Village / Area Selector Pill */}
          <button
            type="button"
            onClick={() => setIsLocationSheetOpen(true)}
            className="flex min-h-[42px] min-w-0 flex-1 max-w-[155px] sm:max-w-[220px] items-center justify-center gap-1 rounded-full border border-border bg-background px-2.5 py-1.5 text-left transition hover:border-primary/60 active:scale-97"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate text-xs sm:text-sm font-bold text-foreground">
              {locale === "kn" ? selectedLocation.nameKn : selectedLocation.name}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>

          {/* Right Controls: Language, Theme Toggle, Profile/Login */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={toggleLanguage}
              title={locale === "kn" ? "Switch to English" : "ಕನ್ನಡಕ್ಕೆ ಬದಲಾಯಿಸಿ"}
              className="flex h-10 min-w-[40px] items-center justify-center rounded-xl border border-border bg-background px-2 text-xs font-bold text-foreground hover:bg-muted active:scale-95 transition"
            >
              {locale === "kn" ? "EN" : "ಕನ್ನಡ"}
            </button>

            <ThemeToggle />

            {status === "authenticated" && session?.user ? (
              <Link
                href="/account"
                className="flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-border bg-primary/10 px-2.5 sm:px-3 text-xs font-bold text-primary hover:bg-primary/15 active:scale-95 transition"
                aria-label={locale === "kn" ? "ಖಾತೆ" : "Account"}
              >
                <User className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">
                  {session.user.name?.split(" ")[0] || (locale === "kn" ? "ಖಾತೆ" : "Account")}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="flex h-10 shrink-0 items-center justify-center gap-1 rounded-xl bg-primary px-2.5 sm:px-3.5 text-xs font-bold text-primary-foreground hover:bg-[#2E7D32] active:scale-95 transition"
              >
                <User className="h-4 w-4 shrink-0" />
                <span>{locale === "kn" ? "ಲಾಗಿನ್" : "Login"}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ── Main Content ───────────────────────────────────────────────── */}
      <div className="mx-auto max-w-5xl px-4 py-4 space-y-6">
        {/* Active Booking Banner (if user has an ongoing booking) */}
        <ActiveRentalBanner booking={activeBooking} locale={locale} />

        {/* ── 2. Immediate Action Hero (Compact & Practical) ─────────────── */}
        <section aria-label="Quick Actions" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={scrollToTools}
            className="flex min-h-[76px] items-center justify-between gap-3 rounded-2xl bg-primary p-4 text-left text-primary-foreground shadow-sm transition-all hover:bg-[#2E7D32] active:scale-[0.99] cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <Tractor className="h-6 w-6 text-white" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-extrabold leading-tight">
                  {locale === "kn" ? "ಉಪಕರಣ ಬೇಕು" : "I Need a Tool"}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-white/85 font-medium">
                  {locale === "kn"
                    ? "I Need a Tool • ಹತ್ತಿರದ ಉಪಕರಣ ನೋಡಿ"
                    : "ಉಪಕರಣ ಬೇಕು • See tools near your farm"}
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-white/90" />
          </button>

          <Link
            href="/owner/add-tool"
            className="flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border-2 border-primary/30 bg-card p-4 text-left text-foreground shadow-xs transition-all hover:border-primary hover:bg-primary/5 active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <PlusCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-extrabold leading-tight">
                  {locale === "kn" ? "ಉಪಕರಣ ಬಾಡಿಗೆಗೆ ನೀಡಿ" : "Rent Out My Tool"}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground font-medium">
                  {locale === "kn"
                    ? "Rent Out My Tool • ನಿಮ್ಮ ಉಪಕರಣದಿಂದ ಆದಾಯ ಗಳಿಸಿ"
                    : "ಉಪಕರಣ ಬಾಡಿಗೆಗೆ ನೀಡಿ • Earn from your farm tools"}
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-primary" />
          </Link>
        </section>

        {/* ── 3. Search & Visual Category Chips ──────────────────────────── */}
        <section className="space-y-3">
          {/* Thumb-Friendly Search Bar */}
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-4 h-5 w-5 text-primary" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                locale === "kn"
                  ? "ಕೋಲು, ಸ್ಪ್ರೇಯರ್, ಟಿಲ್ಲರ್ ಹುಡುಕಿ..."
                  : "Search pole, sprayer, brush cutter, tiller..."
              }
              className="min-h-[52px] w-full rounded-2xl border border-border bg-card pl-12 pr-20 text-base text-foreground placeholder:text-muted-foreground shadow-2xs focus:border-primary focus:outline-hidden transition-all"
            />
            <div className="absolute right-2 flex items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsVoiceModalOpen(true)}
                title={locale === "kn" ? "ಧ್ವನಿ ಹುಡುಕಾಟ" : "Voice Search"}
                aria-label="Voice Search"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary hover:bg-primary/20 active:scale-95 transition"
              >
                <Mic className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Large Horizontal Category Pills */}
          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
            {CATEGORY_CHIPS.map((chip) => {
              const Icon = chip.icon
              const isSelected = selectedCategoryId === chip.id
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(chip.id)}
                  className={`shrink-0 inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition-all active:scale-95 cursor-pointer ${
                    isSelected
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "border border-border bg-card text-foreground hover:border-primary/50"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{locale === "kn" ? chip.labelKn : chip.labelEn}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* ── 4. Tools Near You (Photo-First Grid) ───────────────────────── */}
        <section ref={toolsSectionRef} id="tools-near-you" className="space-y-4 scroll-mt-20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-foreground">
                {locale === "kn" ? "ಹತ್ತಿರದ ಉಪಕರಣಗಳು" : "Tools Near You"}
              </h2>
              <p className="text-xs font-medium text-muted-foreground">
                {locale === "kn"
                  ? `${filteredTools.length} ಉಪಕರಣಗಳು ಲಭ್ಯವಿವೆ`
                  : `${filteredTools.length} tools available • ಹತ್ತಿರದ ಉಪಕರಣಗಳು`}
              </p>
            </div>

            <Link
              href={searchQuery.trim() ? `/tools?search=${encodeURIComponent(searchQuery.trim())}` : "/tools"}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-primary hover:border-primary/50 transition"
            >
              <span>{locale === "kn" ? "ಎಲ್ಲಾ ನೋಡಿ" : "See All"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isOutOfCoverage ? (
            <div className="rounded-2xl border border-border bg-card p-6 text-center shadow-xs space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Tractor className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-foreground">
                  {locale === "kn" ? "ನಿಮ್ಮ ಊರಿಗೆ ಶೀಘ್ರದಲ್ಲೇ ಬರುತ್ತಿದ್ದೇವೆ" : "We are expanding to your area"}
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  {locale === "kn"
                    ? `ಹತ್ತಿರದ ಉಪಕರಣಗಳು ಸುಮಾರು ${gpsDistanceKm} ಕಿ.ಮೀ ದೂರದಲ್ಲಿವೆ. ನೀವು ಈಗಲೂ ಎಲ್ಲಾ ಉಪಕರಣಗಳನ್ನು ನೋಡಬಹುದು.`
                    : `Nearest listed tools are ~${gpsDistanceKm} km away. You can still browse all tools or pick another village.`}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                <button
                  type="button"
                  onClick={() => setBrowseAnyway(true)}
                  className="min-h-[48px] rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:bg-[#2E7D32] transition"
                >
                  {locale === "kn" ? "ಎಲ್ಲಾ ಉಪಕರಣ ನೋಡಿ" : "Show All Tools Anyway"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsLocationSheetOpen(true)}
                  className="min-h-[48px] rounded-xl border border-border bg-background px-5 py-3 text-sm font-bold text-foreground hover:bg-muted transition"
                >
                  {locale === "kn" ? "ಗ್ರಾಮ ಬದಲಾಯಿಸಿ" : "Change Village / Area"}
                </button>
              </div>
            </div>
          ) : filteredTools.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTools.map((tool) => {
                const dailyRateInRupees =
                  tool.pricePerDay >= 1000 ? Math.round(tool.pricePerDay / 100) : tool.pricePerDay
                const depositInRupees =
                  tool.deposit >= 10000 ? Math.round(tool.deposit / 100) : (tool.deposit || 1000)

                const toolHub = resolveRegisteredDispatchHub(tool.taluk || tool.owner?.taluk)
                const realDistanceKm =
                  gpsCoords && toolHub
                    ? calculateDistanceKm(gpsCoords.latitude, gpsCoords.longitude, toolHub.lat, toolHub.lng)
                    : typeof tool.distanceKm === "number"
                    ? tool.distanceKm
                    : undefined

                return (
                  <ToolCard
                    key={tool.id}
                    id={tool.id}
                    slug={tool.slug}
                    title={getLocaleName(tool, locale)}
                    imageUrl={tool.images?.[0] || tool.thumbnailUrl || null}
                    ownerName={tool.owner?.name || "Local Owner"}
                    ownerVerified={tool.owner?.isVerified ?? true}
                    taluk={tool.taluk || "Kalathur, Kasaragod"}
                    distanceKm={realDistanceKm}
                    dailyRate={dailyRateInRupees}
                    deposit={depositInRupees}
                    allowsSelfOperate={tool.canSelfOperate ?? !tool.requiresCertifiedOperator}
                    requiresCertifiedOperator={tool.requiresCertifiedOperator}
                    onBook={handleOpenBooking}
                    tool={tool}
                  />
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Tractor className="h-6 w-6" />
              </div>
              <p className="text-base font-bold text-foreground">
                {locale === "kn" ? "ಯಾವುದೇ ಉಪಕರಣಗಳು ಕಂಡುಬಂದಿಲ್ಲ" : "No tools found here"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {locale === "kn"
                  ? "ಬೇರೆ ವರ್ಗವನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಎಲ್ಲಾ ಪ್ರದೇಶಗಳನ್ನು ನೋಡಿ."
                  : "Try selecting All Tools or another village."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("")
                  setSelectedCategoryId("ALL")
                }}
                className="mt-4 min-h-[48px] rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-xs hover:bg-[#2E7D32] transition"
              >
                {locale === "kn" ? "ಎಲ್ಲಾ ಉಪಕರಣ ತೋರಿಸಿ" : "Show All Tools"}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ── Mobile Bottom Navigation (4 Tabs) ──────────────────────────── */}
      <BottomNav />

      {/* ── Location Selector Bottom Sheet ─────────────────────────────── */}
      {isLocationSheetOpen && (
        <LocationSelectorSheet
          isOpen={isLocationSheetOpen}
          onClose={() => setIsLocationSheetOpen(false)}
          selectedLocation={selectedLocation.id}
          onSelectLocation={(taluk, coords) => {
            setManualLocation(taluk)
            if (coords) setManualGps(coords)
          }}
          locale={locale}
        />
      )}

      {/* ── 2-Step Booking Bottom Sheet ────────────────────────────────── */}
      {isBookingSheetOpen && selectedBookingTool && (
        <BookingBottomSheet
          isOpen={isBookingSheetOpen}
          onClose={() => setIsBookingSheetOpen(false)}
          tool={selectedBookingTool}
        />
      )}

      {/* ── Voice Search Modal ─────────────────────────────────────────── */}
      {isVoiceModalOpen && (
        <VoiceSearchModal
          isOpen={isVoiceModalOpen}
          onClose={() => setIsVoiceModalOpen(false)}
          onSelectQuery={(q) => setSearchQuery(q)}
          locale={locale}
        />
      )}
    </div>
  )
}
