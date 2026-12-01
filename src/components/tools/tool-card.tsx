import { useState, memo } from "react"
import Image from "next/image"
import Link from "next/link"
import { useLocale } from "next-intl"
import { MapPin, User, ChevronDown, ChevronUp, ArrowRight, CheckCircle2 } from "lucide-react"
import type { ToolCard as ToolCardType, OwnerOffer } from "@/types"
import { BookingBottomSheet } from "./booking-bottom-sheet"
import { resolveToolImage } from "@/lib/tool-images"

export interface ToolCardProps {
  id?: string
  slug?: string
  title?: string
  imageUrl?: string | null
  ownerName?: string
  ownerVerified?: boolean
  taluk?: string
  distanceKm?: number
  dailyRate?: number
  deposit?: number
  allowsSelfOperate?: boolean
  requiresCertifiedOperator?: boolean
  onBook?: (tool?: ToolCardType) => void
  tool?: ToolCardType
  index?: number
  variant?: "default" | "utility"
  name?: string
  pricePerDay?: number
  minPrice?: number
  maxPrice?: number
  images?: string[]
  thumbnailUrl?: string | null
  translations?: Record<string, { name?: string; description?: string }> | null
  canSelfOperate?: boolean
  ownerOffers?: OwnerOffer[]
  isSponsored?: boolean
}

export const ToolCard = memo(function ToolCard({
  id = "",
  slug = "",
  title,
  imageUrl,
  ownerName = "Local Owner",
  ownerVerified = true,
  taluk = "Kalathur, Kasaragod",
  distanceKm,
  dailyRate,
  deposit = 1000,
  allowsSelfOperate = true,
  requiresCertifiedOperator = false,
  onBook,
  tool,
  name,
  pricePerDay,
  images,
  thumbnailUrl,
  ownerOffers,
}: ToolCardProps) {
  const locale = useLocale()
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [isOwnersExpanded, setIsOwnersExpanded] = useState(false)
  const [selectedOwner, setSelectedOwner] = useState<OwnerOffer | null>(null)

  const finalId = id || tool?.id || ""
  const finalSlug = slug || tool?.slug || finalId
  const finalTitle = title || name || tool?.name || "Farm Tool"
  const rawImage =
    imageUrl ||
    (images && images[0]) ||
    (tool?.images && tool.images[0]) ||
    thumbnailUrl ||
    tool?.thumbnailUrl

  const finalImage = resolveToolImage(rawImage, tool?.category, finalTitle)

  const offers: OwnerOffer[] = ownerOffers || tool?.ownerOffers || []
  const hasMultipleOwners = offers.length > 1

  const rawOwnerName =
    selectedOwner?.ownerName || ownerName || tool?.owner?.name || "Local Owner"
  const ownerFirstName = rawOwnerName.split(" ")[0] || rawOwnerName
  const finalOwnerVerified = ownerVerified ?? tool?.owner?.isVerified ?? true
  const finalTaluk = selectedOwner?.taluk || taluk || tool?.taluk || "Kalathur, Kasaragod"
  const finalDistance =
    typeof distanceKm === "number"
      ? distanceKm
      : typeof tool?.distanceKm === "number"
      ? tool.distanceKm
      : null

  const rawRate =
    selectedOwner?.pricePerDay !== undefined
      ? selectedOwner.pricePerDay
      : dailyRate !== undefined
      ? dailyRate
      : pricePerDay
        ? pricePerDay >= 1000
          ? Math.round(pricePerDay / 100)
          : pricePerDay
        : tool?.pricePerDay
          ? tool.pricePerDay >= 1000
            ? Math.round(tool.pricePerDay / 100)
            : tool.pricePerDay
          : 0

  const finalDailyRate = rawRate > 1000 ? Math.round(rawRate / 100) : rawRate

  const rawDep =
    selectedOwner?.deposit !== undefined
      ? selectedOwner.deposit
      : deposit !== undefined
      ? deposit
      : tool?.deposit || 1000
  const finalDeposit = rawDep > 10000 ? Math.round(rawDep / 100) : rawDep

  const finalRequiresCert = requiresCertifiedOperator ?? tool?.requiresCertifiedOperator ?? false
  const isAvailable = (tool?.availableCount ?? 1) > 0

  const toolObj = tool || {
    id: finalId,
    slug: finalSlug,
    name: finalTitle,
    pricePerDay: finalDailyRate * 100,
    deposit: finalDeposit * 100,
    requiresCertifiedOperator: finalRequiresCert,
    taluk: finalTaluk,
    distanceKm: finalDistance ?? undefined,
    images: selectedOwner?.images && selectedOwner.images.length > 0 ? selectedOwner.images : [finalImage],
    canSelfOperate: selectedOwner?.canSelfOperate ?? allowsSelfOperate,
    toolInstanceId: selectedOwner?.instanceId,
    toolOwner: selectedOwner ? { id: selectedOwner.ownerId, name: selectedOwner.ownerName } : undefined,
  }

  const handleBookOwner = (e: React.MouseEvent, offer?: OwnerOffer) => {
    e.preventDefault()
    e.stopPropagation()
    if (offer) {
      setSelectedOwner(offer)
    }
    if (onBook) {
      onBook({
        ...(toolObj as unknown as ToolCardType),
        pricePerDay: (offer ? (offer.pricePerDay > 1000 ? Math.round(offer.pricePerDay / 100) : offer.pricePerDay) : finalDailyRate) * 100,
        deposit: (offer ? (offer.deposit > 10000 ? Math.round(offer.deposit / 100) : offer.deposit) : finalDeposit) * 100,
        owner: offer
          ? { id: offer.ownerId, name: offer.ownerName, isVerified: true }
          : (tool?.owner || { id: "system", name: rawOwnerName, isVerified: finalOwnerVerified }),
      })
    } else {
      setIsSheetOpen(true)
    }
  }

  const detailHref = `/tools/${finalSlug || finalId}`

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition-all duration-200 hover:shadow-md">
      {/* Large 16:10 Tool Photo */}
      <Link href={detailHref} className="relative block aspect-[16/10] w-full overflow-hidden bg-muted">
        <Image
          src={finalImage}
          alt={finalTitle}
          fill
          className="object-cover transition-transform duration-300 group-hover:scale-103"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />

        {/* Clear Available Today Green Pill */}
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          {isAvailable ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E5631] px-3 py-1 text-xs font-bold text-white shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-300" />
              {locale === "kn" ? "ಇಂದು ಲಭ್ಯವಿದೆ" : "Available Today"}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-neutral-800/85 px-3 py-1 text-xs font-bold text-white shadow-sm">
              {locale === "kn" ? "ಈಗ ಬಾಡಿಗೆಯಲ್ಲಿದೆ" : "Booked Today"}
            </span>
          )}
        </div>

        {/* Village / Taluk Badge */}
        <div className="absolute bottom-3 left-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-background/95 px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur-xs">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="max-w-[190px] truncate">
              {typeof finalDistance === "number" ? `${finalDistance} km • ${finalTaluk}` : finalTaluk}
            </span>
          </span>
        </div>
      </Link>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <Link href={detailHref} className="block hover:text-primary transition-colors">
            <h3 className="text-lg font-bold leading-snug text-foreground line-clamp-2">
              {finalTitle}
            </h3>
          </Link>

          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground/85">
              <User className="h-4 w-4 shrink-0 text-primary" />
              <span>{ownerFirstName}</span>
            </span>
            <span className="text-border">•</span>
            <span className="text-xs font-semibold text-muted-foreground">
              {finalRequiresCert
                ? (locale === "kn" ? "ಆಪರೇಟರ್ ಜೊತೆ" : "With Operator")
                : (locale === "kn" ? "ನೀವೇ ಬಳಸಬಹುದು" : "Use It Yourself")}
            </span>
          </div>
        </div>

        {/* Optional Other Owners Drawer */}
        {hasMultipleOwners && (
          <div className="rounded-xl border border-border bg-muted/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setIsOwnersExpanded(!isOwnersExpanded)}
              className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-xs font-bold text-foreground hover:bg-muted/70 transition"
            >
              <span>
                {isOwnersExpanded
                  ? (locale === "kn" ? "ಮಾಲೀಕರ ಪಟ್ಟಿ ಮುಚ್ಚಿ" : "Hide other owners")
                  : (locale === "kn" ? `${offers.length} ಮಾಲೀಕರು ಲಭ್ಯ` : `${offers.length} owners nearby`)}
              </span>
              {isOwnersExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {isOwnersExpanded && (
              <div className="divide-y divide-border border-t border-border bg-card p-2 space-y-1.5">
                {offers.map((offer) => {
                  const offerRate = offer.pricePerDay >= 1000 ? Math.round(offer.pricePerDay / 100) : offer.pricePerDay
                  const isCurrentSelected = selectedOwner?.instanceId === offer.instanceId

                  return (
                    <div
                      key={offer.instanceId}
                      className={`flex items-center justify-between gap-2 rounded-xl p-2.5 ${
                        isCurrentSelected ? "bg-primary/10 border border-primary/30" : "bg-muted/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-foreground flex items-center gap-1">
                          <span>{offer.ownerName.split(" ")[0]}</span>
                          <CheckCircle2 size={12} className="text-primary shrink-0" />
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">{offer.ownerLocation}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                          ₹{offerRate}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleBookOwner(e, offer)}
                          className="min-h-[36px] rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                        >
                          {locale === "kn" ? "ಆಯ್ಕೆ" : "Pick"}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Price & Large Thumb-Friendly CTA */}
        <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-2xl font-extrabold tabular-nums text-foreground">
                ₹{finalDailyRate.toLocaleString("en-IN")}
              </span>
              <span className="text-sm font-semibold text-muted-foreground">
                {locale === "kn" ? "/ ದಿನ" : "/ day"}
              </span>
            </div>
            <p className="text-xs font-medium text-primary">
              {locale === "kn" ? "ಉಪಕರಣ ಪಡೆದಾಗ ಹಣ ನೀಡಿ" : "Pay cash on pickup"}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => handleBookOwner(e)}
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-xs transition-all hover:bg-[#2E7D32] active:scale-95 cursor-pointer"
          >
            <span>{locale === "kn" ? "ಬುಕ್ ಮಾಡಿ" : "Book"}</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </div>

      {!onBook && isSheetOpen && (
        <BookingBottomSheet
          isOpen={isSheetOpen}
          onClose={() => setIsSheetOpen(false)}
          tool={toolObj as unknown as ToolCardType}
        />
      )}
    </article>
  )
})
