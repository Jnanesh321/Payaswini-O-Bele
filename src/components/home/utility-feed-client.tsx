"use client"

import { useState, useMemo, useCallback, useEffect } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useLocale, useTranslations } from "next-intl"
import { Search, MapPin, ChevronDown, ShoppingBag, User, X, SlidersHorizontal, Sparkles, Mic, ArrowRight, Zap, ShieldCheck, Tractor } from "lucide-react"
import { FarmerHatIcon } from "@/components/icons/farm-icons"
import { AppLogo } from "@/components/ui/app-logo"
import { useCartStore } from "@/store/cart"
import { getLocaleName } from "@/lib/utils"
import { ToolCard } from "@/components/tools/tool-card"
import { BottomNav } from "@/components/layout/bottom-nav"
import { type TalukOption, REGIONAL_TALUKS, ALL_AREAS_OPTION } from "./location-selector-sheet"
import { resolveRegisteredDispatchHub, calculateDistanceKm } from "@/lib/geo"
import { TaskCarousel, type TaskFilter, SEASONAL_TASKS } from "./task-carousel"
import { ActiveRentalBanner, type ActiveBookingData } from "./active-rental-banner"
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

interface UtilityFeedClientProps {
  initialTools: ToolCardType[]
  activeBooking: ActiveBookingData | null
}

import { useUserLocation } from "@/hooks/use-user-location"

export function UtilityFeedClient({ initialTools, activeBooking }: UtilityFeedClientProps) {
  const locale = useLocale()
  const t = useTranslations("homeUtility")
  const itemCount = useCartStore((s) => s.getItemCount())
  const { coords: liveGpsCoords, nearestHub: gpsNearestHub, distanceKm: gpsDistanceKm } = useUserLocation()

  // State
  const [manualLocation, setManualLocation] = useState<TalukOption | null>(null)
  const [manualGps, setManualGps] = useState<{ latitude: number; longitude: number } | null>(null)
  const [browseAnyway, setBrowseAnyway] = useState(false)
  const selectedLocation = manualLocation || gpsNearestHub || REGIONAL_TALUKS[0]
  const gpsCoords = manualGps || (liveGpsCoords ? { latitude: liveGpsCoords.latitude, longitude: liveGpsCoords.longitude } : null)

  // Location-driven availability: if user GPS is > 60km away from any active hub and hasn't manually selected a hub
  const isOutOfCoverage = Boolean(
    !manualLocation && !browseAnyway && gpsCoords && gpsDistanceKm !== null && gpsDistanceKm > 60
  )

  const [isLocationSheetOpen, setIsLocationSheetOpen] = useState(false)
  const [selectedBookingTool, setSelectedBookingTool] = useState<ToolCardType | null>(null)
  const [isBookingSheetOpen, setIsBookingSheetOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedTaskId, setSelectedTaskId] = useState<string>("ALL")
  const [quickTag, setQuickTag] = useState<"ALL" | "FAST" | "ASSURED" | "OPERATOR">("ALL")
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false)

  const handleOpenBooking = useCallback((toolObj?: ToolCardType) => {
    if (toolObj) {
      setSelectedBookingTool(toolObj)
      setIsBookingSheetOpen(true)
    }
  }, [])

  // Switch Language
  const toggleLanguage = () => {
    const nextLocale = locale === "kn" ? "en" : "kn"
    if (typeof document !== "undefined") {
      document.cookie = `NEXT_LOCALE=${nextLocale}; path=/; max-age=${365 * 24 * 60 * 60}; SameSite=Lax`
      window.location.reload()
    }
  }

  // Filtered Tools
  const activeTask = useMemo(
    () => SEASONAL_TASKS.find((task) => task.id === selectedTaskId) || SEASONAL_TASKS[0],
    [selectedTaskId]
  )

  const filteredTools = useMemo(() => {
    return initialTools.filter((tool) => {
      // 1. Task filter
      if (activeTask.categories.length > 0) {
        if (!activeTask.categories.includes(tool.category)) {
          return false
        }
      }

      // 2. Real Taluk / Operating Hub Filter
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

      // 3. Quick tag filter (honest criteria)
      if (quickTag === "FAST") {
        // Fast dispatch: verified owner & immediate availability
        if (tool.availableCount <= 0 || !tool.ownerVerified) return false
      } else if (quickTag === "ASSURED") {
        if (!tool.ownerVerified) return false
      } else if (quickTag === "OPERATOR") {
        if (!tool.requiresCertifiedOperator) return false
      }

      // 4. Search query filter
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
  }, [initialTools, activeTask, quickTag, searchQuery, selectedLocation])

  const HOME_SUMMARY_LIMIT = 3
  const displayedTools = useMemo(() => {
    return filteredTools.slice(0, HOME_SUMMARY_LIMIT)
  }, [filteredTools])
  const remainingCount = Math.max(0, filteredTools.length - HOME_SUMMARY_LIMIT)

  return (
    <div className="relative min-h-screen bg-neutral-100/70 dark:bg-neutral-900 text-foreground flex flex-col items-center justify-start">
      {/* Container restricted to mobile app viewport width on larger screens */}
      <div className="relative flex w-full max-w-md mx-auto flex-col min-h-screen bg-[#FAF7F0] dark:bg-background border-x border-neutral-200/80 shadow-md">
        
        {/* ── 1. Top Mobile App Bar (Sticky + pt-safe) ──────────────── */}
        <header className="sticky top-0 z-30 flex flex-col border-b border-border/70 bg-background/95 backdrop-blur-md pt-safe px-4 pb-3 shadow-xs">
          {/* Upper Row: Location + Brand Logo + Actions */}
          <div className="flex items-center justify-between py-2 gap-2">
            {/* Location Selector Trigger */}
            <button
              type="button"
              onClick={() => setIsLocationSheetOpen(true)}
              className="flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-2.5 py-1 text-left shadow-2xs hover:border-primary/50 transition active:scale-98"
            >
              <div className="relative flex items-center justify-center text-primary">
                <MapPin size={15} className="text-primary" />
                {gpsCoords && (
                  <span className="absolute -top-1 -right-1 flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                )}
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground leading-none">
                    {locale === "kn" ? "ಸೇವಾ ಕೇಂದ್ರ" : "Operating Hub"}
                  </span>
                  {gpsCoords && (
                    <span className="text-[8px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 font-extrabold px-1 rounded leading-none">
                      GPS
                    </span>
                  )}
                </div>
                <span className="font-display text-xs font-bold text-foreground leading-tight flex items-center gap-0.5">
                  <span className="max-w-[130px] truncate">
                    {locale === "kn" ? selectedLocation.nameKn : selectedLocation.name}
                  </span>
                  <ChevronDown size={13} className="text-muted-foreground shrink-0" />
                </span>
              </div>
            </button>

            {/* Right Action Icons: Language Toggle + Cart + Account */}
            <div className="flex items-center gap-1.5">
              {/* Language Switcher Button */}
              <button
                type="button"
                onClick={toggleLanguage}
                title="Switch Language"
                className="flex h-7 items-center justify-center rounded-lg border border-border/80 bg-card px-2 text-[11px] font-bold text-foreground hover:bg-muted active:scale-95 transition"
              >
                <span className={locale === "kn" ? "text-primary font-extrabold" : "text-muted-foreground"}>
                  KN
                </span>
                <span className="mx-0.5 text-muted-foreground/60">|</span>
                <span className={locale === "en" ? "text-primary font-extrabold" : "text-muted-foreground"}>
                  EN
                </span>
              </button>

              {/* Cart Icon */}
              <Link
                href="/cart"
                className="relative flex h-8 w-8 items-center justify-center rounded-full bg-card border border-border/80 text-foreground hover:bg-muted active:scale-95 transition"
                aria-label="Cart"
              >
                <ShoppingBag size={17} />
                {itemCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground shadow-xs">
                    {itemCount > 9 ? "9+" : itemCount}
                  </span>
                )}
              </Link>

              {/* Profile Icon */}
              <Link
                href="/dashboard#account"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-card border border-border/80 text-foreground hover:bg-muted active:scale-95 transition"
                aria-label="Profile"
              >
                <User size={17} />
              </Link>
            </div>
          </div>

          {/* Lower Row: Embedded Quick Search Field with Mic Button */}
          <div className="relative mt-1 flex items-center">
            <Search size={16} className="absolute left-3.5 text-primary pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={locale === "kn" ? "ಉಪಕರಣ ಅಥವಾ ಧ್ವನಿ ಮೂಲಕ ಹುಡುಕಿ..." : "Search machinery or tap mic..."}
              className="w-full rounded-2xl border border-border/80 bg-card/90 py-2.5 pl-10 pr-16 text-xs text-foreground placeholder:text-muted-foreground shadow-2xs focus:border-primary focus:bg-card focus:outline-hidden transition-all"
            />
            <div className="absolute right-2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
                >
                  <X size={12} />
                </button>
              )}
              {/* Vernacular Voice Mic Button */}
              <button
                type="button"
                onClick={() => setIsVoiceModalOpen(true)}
                title={locale === "kn" ? "ಧ್ವನಿ ಹುಡುಕಾಟ" : "Voice Search"}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20 active:scale-95 transition"
              >
                <Mic size={14} className="text-primary" />
              </button>
            </div>
          </div>

          {/* Quick-Commerce Filter Chips (Instamart Style) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 pb-0.5">
            {[
              { id: "ALL", labelEn: "All", labelKn: "ಎಲ್ಲವೂ", icon: null },
              { id: "FAST", labelEn: "Fast Dispatch", labelKn: "ತ್ವರಿತ ಸೇವೆ", icon: Zap },
              { id: "ASSURED", labelEn: "Assured", labelKn: "ಖಚಿತ", icon: ShieldCheck },
              { id: "OPERATOR", labelEn: "Operator", labelKn: "ಆಪರೇಟರ್", icon: FarmerHatIcon },
            ].map((chip) => {
              const isSelected = quickTag === chip.id
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setQuickTag(chip.id as "ALL" | "FAST" | "ASSURED" | "OPERATOR")}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all ${
                    isSelected
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "border border-border/80 bg-card text-muted-foreground hover:text-foreground hover:border-primary/40"
                  }`}
                >
                  {chip.icon && <chip.icon className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  <span>{locale === "kn" ? chip.labelKn : chip.labelEn}</span>
                </button>
              )
            })}
          </div>
        </header>

        {/* ── 2. Scrollable Body Content (High density) ─────────────── */}
        <main className="flex-1 px-4 py-3 space-y-4 pb-28">
          
          {/* Active Booking Banner (if ongoing rental) */}
          <ActiveRentalBanner booking={activeBooking} locale={locale} />

          {/* Seasonal Task / Crop Quick-Filters Carousel */}
          <TaskCarousel
            selectedTaskId={selectedTaskId}
            onSelectTask={(task) => setSelectedTaskId(task.id)}
            locale={locale}
          />

          {/* Section: Available Near You Today (Curated Summary of 2-3 Sponsored/Top Pick Tools) */}
          <div>
            <div className="mb-2.5 flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-sm font-bold text-foreground">
                  {locale === "kn" ? "ಪ್ರಾಯೋಜಿತ ಮತ್ತು ಜನಪ್ರಿಯ ಸಾಧನಗಳು" : "Sponsored & Featured Tools"}
                </h2>
                <span className="rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-[10px] font-extrabold border border-amber-500/20">
                  {displayedTools.length} {locale === "kn" ? "ಆಯ್ಕೆಗಳು" : "Picks"}
                </span>
              </div>

              <Link
                href={searchQuery.trim() ? `/tools?search=${encodeURIComponent(searchQuery.trim())}` : "/tools"}
                className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
              >
                <span>{locale === "kn" ? "ಕ್ಯಾಟಲಾಗ್ ವೀಕ್ಷಿಸಿ" : "View Catalog"}</span>
                <span className="text-xs">→</span>
              </Link>
            </div>

            {/* Utility Tool Cards 1-Column Vertical List */}
            {isOutOfCoverage ? (
              <div className="rounded-3xl border border-amber-200 dark:border-amber-900/60 bg-gradient-to-b from-amber-50/90 via-card to-amber-50/30 dark:from-amber-950/20 dark:to-card p-6 text-center shadow-xs my-3 space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 shadow-2xs">
                  <Tractor size={28} />
                </div>
                <div>
                  <h3 className="font-heading text-base font-bold text-foreground">
                    {locale === "kn" ? "ನಾವು ಶೀಘ್ರದಲ್ಲೇ ನಿಮ್ಮ ಊರಿಗೆ ಬರುತ್ತಿದ್ದೇವೆ!" : "We're coming to your area soon!"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed max-w-xs mx-auto">
                    {locale === "kn"
                      ? `ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಜಿಪಿಎಸ್ ಸ್ಥಳದಲ್ಲಿ ಇನ್ನೂ ಓ~ಬೆಳೆ ಉಪಕರಣ ಕೇಂದ್ರಗಳು ಲಭ್ಯವಿಲ್ಲ (ಹತ್ತಿರದ ಕೇಂದ್ರ ಸುಮಾರು ${gpsDistanceKm} ಕಿ.ಮೀ ದೂರದಲ್ಲಿದೆ). ನಾವು ಸೇವೆಯನ್ನು ಇತರ ಜಿಲ್ಲೆಗಳಿಗೂ ವಿಸ್ತರಿಸುತ್ತಿದ್ದೇವೆ.`
                      : `O~Bele doesn't have active equipment hubs or certified operators within direct dispatch radius of your current location (nearest hub is ~${gpsDistanceKm} km away). We are expanding soon!`}
                  </p>
                </div>

                <div className="pt-2 flex flex-col gap-2 max-w-xs mx-auto">
                  <button
                    type="button"
                    onClick={() => setBrowseAnyway(true)}
                    className="w-full py-2.5 px-4 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition shadow-xs"
                  >
                    {locale === "kn" ? "ಉಪಕರಣಗಳನ್ನು ವೀಕ್ಷಿಸಿ (ಕ್ಯಾಟಲಾಗ್ ಮೋಡ್)" : "Explore Equipment Catalog Anyway"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsLocationSheetOpen(true)}
                    className="w-full py-2 px-4 rounded-xl border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted transition"
                  >
                    {locale === "kn" ? "ಬೇರೆ ಕೇಂದ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ" : "Select an Active Service Hub"}
                  </button>
                </div>
              </div>
            ) : displayedTools.length > 0 ? (
              <div className="flex flex-col gap-3.5">
                {displayedTools.map((tool) => {
                  const dailyRateInRupees =
                    tool.pricePerDay >= 1000 ? Math.round(tool.pricePerDay / 100) : tool.pricePerDay;
                  const depositInRupees =
                    tool.deposit >= 10000 ? Math.round(tool.deposit / 100) : (tool.deposit || 1000);

                  // Honest real-coordinate distance calculation (or undefined if no GPS)
                  const toolHub = resolveRegisteredDispatchHub(tool.taluk || tool.owner?.taluk);
                  const realDistanceKm = (gpsCoords && toolHub)
                    ? calculateDistanceKm(gpsCoords.latitude, gpsCoords.longitude, toolHub.lat, toolHub.lng)
                    : (typeof tool.distanceKm === "number" ? tool.distanceKm : undefined);

                  return (
                    <ToolCard
                      key={tool.id}
                      id={tool.id}
                      slug={tool.slug}
                      title={getLocaleName(tool, locale)}
                      imageUrl={tool.images?.[0] || tool.thumbnailUrl || null}
                      ownerName={tool.owner?.name || "Verified Owner"}
                      ownerVerified={tool.owner?.isVerified ?? true}
                      taluk={tool.taluk || "Kasaragod"}
                      distanceKm={realDistanceKm}
                      dailyRate={dailyRateInRupees}
                      deposit={depositInRupees}
                      allowsSelfOperate={tool.canSelfOperate ?? !tool.requiresCertifiedOperator}
                      requiresCertifiedOperator={tool.requiresCertifiedOperator}
                      onBook={handleOpenBooking}
                      tool={tool}
                      isSponsored={true}
                    />
                  )
                })}

                {/* ── See More / Full Machinery Catalog CTA ── */}
                <div className="pt-1">
                  <Link
                    href={searchQuery.trim() ? `/tools?search=${encodeURIComponent(searchQuery.trim())}` : "/tools"}
                    className="group relative flex w-full items-center justify-between overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/10 via-card to-amber-500/10 p-4 shadow-2xs hover:border-primary/50 hover:shadow-sm transition-all duration-200 active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary shadow-2xs group-hover:scale-105 transition-transform">
                        <Tractor size={22} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-display text-xs font-bold text-foreground">
                            {locale === "kn" ? "ಸಂಪೂರ್ಣ ಯಂತ್ರೋಪಕರಣ ಕ್ಯಾಟಲಾಗ್" : "Full Machinery Catalog"}
                          </h4>
                          {remainingCount > 0 && (
                            <span className="rounded-full bg-primary text-white font-extrabold text-[9px] px-2 py-0.5 shadow-2xs">
                              +{remainingCount} {locale === "kn" ? "ಹೆಚ್ಚು ಲಭ್ಯ" : "more"}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {locale === "kn"
                            ? "ಎಲ್ಲಾ ಕೃಷಿ ಯಂತ್ರಗಳು, ಆಪರೇಟರ್ ದರಗಳು ಮತ್ತು ಫಿಲ್ಟರ್‌ಗಳನ್ನು ನೋಡಿ"
                            : "Browse all equipment, specs, owner rates & certified operators"}
                        </p>
                      </div>
                    </div>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-xs group-hover:translate-x-0.5 group-hover:bg-primary/90 transition-all">
                      <ArrowRight size={15} />
                    </div>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <Tractor size={26} />
                </div>
                <p className="font-display text-xs font-bold text-foreground">
                  {locale === "kn" ? "ಯಾವುದೇ ಉಪಕರಣಗಳು ಕಂಡುಬಂದಿಲ್ಲ" : "No equipment matching filter"}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {locale === "kn"
                    ? "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹುಡುಕಾಟ ಪದ ಅಥವಾ ಕಾರ್ಯ ಫಿಲ್ಟರ್ ಅನ್ನು ಬದಲಾಯಿಸಿ."
                    : "Try selecting another seasonal task or clearing the search query."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("")
                    setSelectedTaskId("ALL")
                  }}
                  className="mt-3 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-primary/90 transition"
                >
                  {locale === "kn" ? "ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ" : "Reset Filters"}
                </button>
              </div>
            )}
          </div>
        </main>

        {/* ── 3. Persistent Bottom Navigation Bar ─────────────────────── */}
        <BottomNav />

        {/* ── 4. Location Selector Bottom Sheet ─────────────────────── */}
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

        {/* ── 5. Booking Bottom Sheet (Figma Spec) ──────────────────── */}
        {isBookingSheetOpen && selectedBookingTool && (
          <BookingBottomSheet
            isOpen={isBookingSheetOpen}
            onClose={() => setIsBookingSheetOpen(false)}
            tool={selectedBookingTool}
          />
        )}

        {/* ── 6. Vernacular Voice Search Modal ──────────────────────── */}
        {isVoiceModalOpen && (
          <VoiceSearchModal
            isOpen={isVoiceModalOpen}
            onClose={() => setIsVoiceModalOpen(false)}
            onSelectQuery={(q) => setSearchQuery(q)}
            locale={locale}
          />
        )}
      </div>
    </div>
  )
}
