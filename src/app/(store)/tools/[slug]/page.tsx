"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import {
  ChevronLeft,
  Check,
  User as UserIcon,
  Wrench,
  Loader2,
  Phone,
  MessageCircle,
  MapPin,
  Calendar,
  ArrowRight,
} from "lucide-react"
import { formatPrice, calculateRentalPrice, getLocaleName, getLocaleDescription } from "@/lib/utils"
import { useLocale, useTranslations } from "next-intl"
import { FarmerShell } from "@/components/layout/farmer-shell"
import { ToolImage } from "@/components/ui"
import { BookingBottomSheet } from "@/components/tools/booking-bottom-sheet"

interface ToolOwner {
  id: string
  name: string
  phone?: string | null
  village?: string | null
  taluk?: string | null
  district?: string | null
}

interface ToolOwnerOffer {
  instanceId: string
  assetCode: string
  ownerId: string
  ownerName: string
  ownerPhone?: string | null
  ownerLocation: string
  taluk?: string
  pricePerDay: number
  deposit: number
  images: string[]
  conditionGrade: string
  rating: number
  reviewCount: number
  notes?: string | null
  canSelfOperate?: boolean
}

interface ToolDetail {
  id: string
  name: string
  slug: string
  translations?: Record<string, { name?: string; description?: string }> | null
  description: string
  pricePerDay: number
  minPrice?: number
  maxPrice?: number
  deposit: number
  images: string[]
  accessories: string[]
  isActive: boolean
  category: string
  availableCount: number
  specs: Record<string, string>
  requiresCertifiedOperator: boolean
  operatorFeePerDay: number
  toolOwner: ToolOwner | null
  canSelfOperate: boolean
  ownerOffers?: ToolOwnerOffer[]
}

const DAY_TIERS = [
  { labelEn: "1 Day", labelKn: "1 ದಿನ", days: 1 },
  { labelEn: "2 Days", labelKn: "2 ದಿನ", days: 2 },
  { labelEn: "3 Days", labelKn: "3 ದಿನ", days: 3 },
  { labelEn: "7 Days", labelKn: "7 ದಿನ", days: 7 },
]

type Scenario = "self" | "operator"

function normalizePhoneForLinks(phone?: string | null): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, "")
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 12 && digits.startsWith("91")) return digits
  return digits.length >= 10 ? digits : null
}

export default function ToolDetailPage() {
  const params = useParams()
  const router = useRouter()
  const locale = useLocale()
  const tc = useTranslations("categories")
  const fp = (n: number) => formatPrice(n, locale)

  const [tool, setTool] = useState<ToolDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedDays, setSelectedDays] = useState(1)
  const [scenario, setScenario] = useState<Scenario>("self")
  const [isBookingSheetOpen, setIsBookingSheetOpen] = useState(false)
  const [selectedOwnerOffer, setSelectedOwnerOffer] = useState<ToolOwnerOffer | null>(null)

  useEffect(() => {
    const fetchTool = async () => {
      try {
        const res = await fetch(`/api/tools/${params.slug}`)
        const data = await res.json()
        const toolData: ToolDetail = data.data
        setTool(toolData)
        if (toolData?.ownerOffers && toolData.ownerOffers.length > 0) {
          setSelectedOwnerOffer(toolData.ownerOffers[0])
        }
        if (toolData?.requiresCertifiedOperator) {
          setScenario(toolData.canSelfOperate ? "self" : "operator")
        }
      } catch {
        // Ignored
      } finally {
        setLoading(false)
      }
    }
    fetchTool()
  }, [params.slug])

  if (loading) {
    return (
      <FarmerShell
        eyebrow={locale === "kn" ? "ಉಪಕರಣ" : "Tool"}
        title={locale === "kn" ? "ಲೋಡ್ ಆಗುತ್ತಿದೆ…" : "Loading Tool…"}
      >
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </FarmerShell>
    )
  }

  if (!tool) {
    return (
      <FarmerShell
        eyebrow={locale === "kn" ? "ಉಪಕರಣ" : "Tool"}
        title={locale === "kn" ? "ಉಪಕರಣ ಸಿಗಲಿಲ್ಲ" : "Tool Not Found"}
      >
        <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
          <Wrench size={36} className="text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {locale === "kn" ? "ಈ ಉಪಕರಣ ಲಭ್ಯವಿಲ್ಲ." : "This tool could not be found."}
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="min-h-[48px] inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground cursor-pointer"
          >
            <ChevronLeft size={16} />
            <span>{locale === "kn" ? "ಹತ್ತಿರದ ಉಪಕರಣಗಳು" : "Tools Near You"}</span>
          </button>
        </div>
      </FarmerShell>
    )
  }

  const serviceType: "SELF_SERVICE_RENTAL" | "OPERATOR_ONLY" =
    tool.requiresCertifiedOperator && scenario === "operator"
      ? "OPERATOR_ONLY"
      : "SELF_SERVICE_RENTAL"
  const operatorFeePerDay = serviceType === "OPERATOR_ONLY" ? tool.operatorFeePerDay : 0

  const activePricePerDay = selectedOwnerOffer ? selectedOwnerOffer.pricePerDay : tool.pricePerDay
  const activeDeposit = selectedOwnerOffer ? selectedOwnerOffer.deposit : tool.deposit
  const activeOwnerName = selectedOwnerOffer
    ? selectedOwnerOffer.ownerName
    : tool.toolOwner?.name || (locale === "kn" ? "ಸ್ಥಳೀಯ ಮಾಲೀಕರು" : "Local Owner")
  const activeVillage =
    selectedOwnerOffer?.ownerLocation ||
    [tool.toolOwner?.village, tool.toolOwner?.taluk].filter(Boolean).join(", ") ||
    "Kalathur, Kasaragod"
  const rawOwnerPhone = selectedOwnerOffer?.ownerPhone || tool.toolOwner?.phone
  const normalizedPhone = normalizePhoneForLinks(rawOwnerPhone)

  const estimatedStartDate = new Date()
  const estimatedEndDate = new Date(estimatedStartDate.getTime() + selectedDays * 24 * 60 * 60 * 1000)
  const estimatedPricing = calculateRentalPrice(activePricePerDay, estimatedStartDate, estimatedEndDate)
  const rentSubtotal = estimatedPricing.totalAmount + operatorFeePerDay * estimatedPricing.days
  const totalDueOnPickup = rentSubtotal + activeDeposit

  const whatsappText = encodeURIComponent(
    `Namaskara ${activeOwnerName.split(" ")[0]}, I saw your ${tool.name} on O~Bele and would like to ask about renting it.`
  )

  return (
    <FarmerShell
      eyebrow={tc(tool.category)}
      title={getLocaleName(tool, locale)}
      subtitle={activeVillage}
      headerRight={
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined" && window.history.length > 1) {
              router.back()
            } else {
              router.push("/")
            }
          }}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground hover:bg-muted transition active:scale-95 cursor-pointer"
          aria-label="Back"
        >
          <ChevronLeft size={20} />
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-6">
        {/* ── 1. Large Hero Photo ──────────────────────────────────────── */}
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-xs">
          <ToolImage
            src={selectedOwnerOffer?.images?.[0] || tool.images?.[0]}
            alt={tool.name}
            category={tool.category}
            toolName={tool.name}
            className="h-full w-full object-cover"
            fallbackClassName="h-full w-full object-contain p-6"
          />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#1E5631] px-3 py-1 text-xs font-bold text-white shadow-sm">
            <span className="h-2 w-2 rounded-full bg-emerald-300" />
            {tool.availableCount > 0
              ? locale === "kn"
                ? "ಇಂದು ಲಭ್ಯವಿದೆ"
                : "Available Today"
              : locale === "kn"
              ? "ಬಾಡಿಗೆಯಲ್ಲಿದೆ"
              : "Booked Today"}
          </span>
        </div>

        {/* ── 2. Human Trust Strip (Owner + Call + WhatsApp) ───────────── */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <UserIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground truncate">{activeOwnerName}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>{activeVillage}</span>
                </p>
              </div>
            </div>
          </div>

          {normalizedPhone && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <a
                href={`tel:+${normalizedPhone}`}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold text-foreground hover:bg-muted active:scale-97 transition"
              >
                <Phone className="h-4 w-4 text-primary shrink-0" />
                <span>{locale === "kn" ? "ಕರೆ ಮಾಡಿ" : "Call Owner"}</span>
              </a>
              <a
                href={`https://wa.me/${normalizedPhone}?text=${whatsappText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 px-3 py-2.5 text-sm font-bold text-[#128C7E] dark:text-[#25D366] hover:bg-[#25D366]/25 active:scale-97 transition"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>{locale === "kn" ? "ವಾಟ್ಸಾಪ್" : "Ask on WhatsApp"}</span>
              </a>
            </div>
          )}
        </div>

        {/* ── 3. Description & Specs ───────────────────────────────────── */}
        {getLocaleDescription(tool, locale) && (
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-2.5">
            <p className="text-sm leading-relaxed text-foreground/90">
              {getLocaleDescription(tool, locale)}
            </p>
            {tool.specs && Object.keys(tool.specs).length > 0 && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
                {Object.entries(tool.specs).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-muted/50 px-3 py-2 text-xs">
                    <span className="text-muted-foreground">{k}: </span>
                    <span className="font-bold text-foreground">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── 4. Choose Other Owner (if multiple) ──────────────────────── */}
        {tool.ownerOffers && tool.ownerOffers.length > 1 && (
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-2.5">
            <h4 className="text-sm font-bold text-foreground">
              {locale === "kn" ? "ಮಾಲೀಕರನ್ನು ಆಯ್ಕೆಮಾಡಿ" : "Choose Owner"}
            </h4>
            <div className="space-y-2">
              {tool.ownerOffers.map((offer) => {
                const isSelected = selectedOwnerOffer?.instanceId === offer.instanceId
                return (
                  <button
                    key={offer.instanceId}
                    type="button"
                    onClick={() => setSelectedOwnerOffer(offer)}
                    className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-primary bg-primary/8 ring-1 ring-primary"
                        : "border-border bg-background hover:border-primary/40"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-foreground">{offer.ownerName}</p>
                      <p className="text-xs text-muted-foreground">{offer.ownerLocation}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-base font-extrabold tabular-nums text-primary">
                        {fp(offer.pricePerDay)}
                      </span>
                      <span className="text-xs text-muted-foreground"> / day</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ── 5. Operator Option (if required) ─────────────────────────── */}
        {tool.requiresCertifiedOperator && (
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-2.5">
            <h4 className="text-sm font-bold text-foreground">
              {locale === "kn" ? "ಆಪರೇಟರ್ ಬೇಕೇ?" : "Need an Operator?"}
            </h4>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setScenario("operator")}
                className={`min-h-[52px] rounded-xl border p-3 text-center transition ${
                  scenario === "operator"
                    ? "border-primary bg-primary/10 text-primary font-bold"
                    : "border-border text-muted-foreground"
                }`}
              >
                <div className="text-sm font-bold">
                  {locale === "kn" ? "ಆಪರೇಟರ್ ಜೊತೆ" : "With Operator"}
                </div>
                <div className="font-mono text-xs tabular-nums">+{fp(tool.operatorFeePerDay)}/day</div>
              </button>
              <button
                type="button"
                disabled={!tool.canSelfOperate}
                onClick={() => setScenario("self")}
                className={`min-h-[52px] rounded-xl border p-3 text-center transition ${
                  scenario === "self"
                    ? "border-primary bg-primary/10 text-primary font-bold"
                    : "border-border text-muted-foreground opacity-60"
                }`}
              >
                <div className="text-sm font-bold">
                  {locale === "kn" ? "ನೀವೇ ಬಳಸಿ" : "Use It Yourself"}
                </div>
                <div className="text-xs">
                  {tool.canSelfOperate
                    ? locale === "kn"
                      ? "ಅನುಮತಿ ಇದೆ"
                      : "No extra fee"
                    : locale === "kn"
                    ? "ಆಪರೇಟರ್ ಅಗತ್ಯ"
                    : "Operator needed"}
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ── 6. Clear Price Breakdown Box & Book CTA ──────────────────── */}
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-4">
          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Calendar className="h-4 w-4 text-primary" />
              <span>{locale === "kn" ? "ಎಷ್ಟು ದಿನ ಬೇಕು?" : "How Many Days?"}</span>
            </h4>
            <div className="grid grid-cols-4 gap-2">
              {DAY_TIERS.map((tier) => (
                <button
                  key={tier.days}
                  type="button"
                  onClick={() => setSelectedDays(tier.days)}
                  className={`min-h-[48px] rounded-xl border py-2 text-center text-sm font-bold transition ${
                    selectedDays === tier.days
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border bg-background text-foreground hover:border-primary/40"
                  }`}
                >
                  {locale === "kn" ? tier.labelKn : tier.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl bg-muted/50 p-3.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {locale === "kn" ? "ದಿನದ ಬಾಡಿಗೆ" : "Daily Rent"} ({selectedDays}{" "}
                {selectedDays === 1 ? "day" : "days"})
              </span>
              <span className="font-mono font-bold tabular-nums text-foreground">
                {fp(rentSubtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {locale === "kn" ? "ವಾಪಸ್ ಸಿಗುವ ಮುಂಗಡ" : "Refundable Advance"}
              </span>
              <span className="font-mono font-bold tabular-nums text-foreground">
                {activeDeposit > 0 ? (
                  fp(activeDeposit)
                ) : (
                  <span className="inline-flex items-center gap-1 text-primary">
                    <Check className="h-3.5 w-3.5" /> ₹0
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-2.5 text-base font-extrabold">
              <span className="text-foreground">
                {locale === "kn" ? "ಪಡೆಯುವಾಗ ಕೊಡುವ ಒಟ್ಟು ಹಣ" : "Total Due on Pickup"}
              </span>
              <span className="font-mono text-lg tabular-nums text-primary">
                {fp(totalDueOnPickup)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsBookingSheetOpen(true)}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 text-base font-extrabold text-primary-foreground shadow-md transition hover:bg-[#2E7D32] active:scale-[0.98] cursor-pointer"
          >
            <span>{locale === "kn" ? "ಈ ಉಪಕರಣ ಬುಕ್ ಮಾಡಿ" : "Book This Tool"}</span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>

        {/* ── 2-Step Booking Bottom Sheet ──────────────────────────────── */}
        <BookingBottomSheet
          isOpen={isBookingSheetOpen}
          onClose={() => setIsBookingSheetOpen(false)}
          tool={{
            ...tool,
            pricePerDay: activePricePerDay,
            deposit: activeDeposit,
            toolInstanceId: selectedOwnerOffer?.instanceId,
            toolOwner: selectedOwnerOffer
              ? { id: selectedOwnerOffer.ownerId, name: selectedOwnerOffer.ownerName }
              : tool.toolOwner,
          }}
          initialServiceType={serviceType}
        />
      </div>
    </FarmerShell>
  )
}
