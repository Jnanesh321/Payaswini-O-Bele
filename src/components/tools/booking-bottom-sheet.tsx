"use client"

import { useState, useMemo, useCallback, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "@/components/providers/session-provider"
import { useLocale, useTranslations } from "next-intl"
import { motion, AnimatePresence } from "framer-motion"
import {
  X,
  MapPin,
  CheckCircle2,
  Minus,
  Plus,
  ArrowRight,
  Loader2,
  Check,
  Navigation,
} from "lucide-react"
import { formatPrice } from "@/lib/utils"
import type { ToolCard as ToolCardType } from "@/types"
import { ShiftSelector, type ShiftType, FARM_SHIFTS } from "./shift-selector"
import { useUserLocation } from "@/hooks/use-user-location"
import { PhoneCompletionModal } from "@/components/auth"

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => {
      open: () => void
      on: (event: string, cb: (response: Record<string, unknown>) => void) => void
    }
  }
}

function loadRazorpay(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return resolve()
    if (window.Razorpay) return resolve()
    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Failed to load Razorpay SDK"))
    document.body.appendChild(script)
  })
}

export interface BookingBottomSheetProps {
  isOpen: boolean
  onClose: () => void
  tool: {
    id: string
    name: string
    slug?: string
    translations?: Record<string, { name?: string; description?: string }> | null
    pricePerDay: number
    deposit?: number
    requiresCertifiedOperator?: boolean
    operatorFeePerDay?: number
    taluk?: string
    distanceKm?: number
    canSelfOperate?: boolean
    toolOwner?: { name?: string; id?: string } | null
    toolInstanceId?: string
  } | null
  initialServiceType?: "OPERATOR_ONLY" | "SELF_SERVICE_RENTAL"
  onSuccess?: () => void
}

export function BookingBottomSheet({
  isOpen,
  onClose,
  tool,
  initialServiceType,
  onSuccess,
}: BookingBottomSheetProps) {
  const router = useRouter()
  const locale = useLocale()
  const { data: session } = useSession()

  // 1. Operator Option State
  const defaultServiceType: "OPERATOR_ONLY" | "SELF_SERVICE_RENTAL" =
    initialServiceType ||
    (tool?.requiresCertifiedOperator ? "OPERATOR_ONLY" : "SELF_SERVICE_RENTAL")

  const [serviceType, setServiceType] = useState<"OPERATOR_ONLY" | "SELF_SERVICE_RENTAL">(
    defaultServiceType
  )

  // 2. Shift / Slot Duration State
  const [selectedShift, setSelectedShift] = useState<ShiftType>("FULL_DAY")
  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(0) // 0 = Today, 1 = Tomorrow, 2 = Day After
  const [days, setDays] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showPhoneModal, setShowPhoneModal] = useState<boolean>(false)

  // 3. Fulfillment Delivery Option State ("pickup": ₹0 vs "delivery": ₹50)
  const [deliveryType, setDeliveryType] = useState<"pickup" | "delivery">("pickup")

  // 4. Payment Mode State ("PAY_ON_HANDOVER" vs "ONLINE")
  const [paymentMode, setPaymentMode] = useState<"PAY_ON_HANDOVER" | "ONLINE">("PAY_ON_HANDOVER")

  // Farm GPS location tracking
  const { coords: cachedGps, isLocating: isLocatingGps, detectLocation: detectGpsLocation } = useUserLocation()
  const [pinnedGps, setPinnedGps] = useState<{ latitude: number; longitude: number; accuracy?: number } | null>(null)
  const farmCoords = pinnedGps || cachedGps

  const handlePinFarmGps = async () => {
    try {
      const res = await detectGpsLocation()
      setPinnedGps({
        latitude: res.coords.latitude,
        longitude: res.coords.longitude,
        accuracy: res.coords.accuracy,
      })
    } catch {
      // Ignored
    }
  }

  // Date pill options
  const dateOptions = useMemo(() => {
    const now = new Date()
    return [0, 1, 2].map((offset) => {
      const d = new Date()
      d.setDate(now.getDate() + offset)
      const dayName =
        offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : d.toLocaleDateString("en-IN", { weekday: "short" })
      const dateStr = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
      return {
        offset,
        label: `${dayName}, ${dateStr}`,
        date: d,
      }
    })
  }, [])

  // Dynamic pricing calculations (amounts in paise)
  const rawPricePerDay = tool?.pricePerDay || 0
  const pricePerDay = rawPricePerDay > 0 && rawPricePerDay < 1000 ? rawPricePerDay * 100 : rawPricePerDay
  const rawOpFee = tool?.operatorFeePerDay ?? 40000
  const operatorFeePerDay = rawOpFee > 0 && rawOpFee < 1000 ? rawOpFee * 100 : rawOpFee
  const rawDeposit = tool?.deposit ?? 0
  const deposit = rawDeposit > 0 && rawDeposit < 10000 ? rawDeposit * 100 : rawDeposit

  const activeShift = FARM_SHIFTS.find((s) => s.id === selectedShift) || FARM_SHIFTS[2]
  const effectiveMultiplier = selectedShift === "MULTI_DAY" ? days : activeShift.daysMultiplier

  const toolRentalTotal = Math.round(pricePerDay * effectiveMultiplier)
  const isWithOperator = serviceType === "OPERATOR_ONLY"
  const operatorWageTotal = isWithOperator ? Math.round(operatorFeePerDay * effectiveMultiplier) : 0
  const deliveryFee = deliveryType === "delivery" ? 5000 : 0
  const totalBookingValue = toolRentalTotal + operatorWageTotal + deposit + deliveryFee
  const totalPayableUpfront = paymentMode === "PAY_ON_HANDOVER" ? 0 : totalBookingValue

  // Format Helper
  const fp = (paise: number) => formatPrice(paise, locale)

  // Razorpay or Pay-on-Handover Checkout Trigger
  const handleProceedToPay = useCallback(async () => {
    if (!tool) return
    setErrorMessage(null)

    // Check Authentication
    if (!session?.user?.id) {
      const callback = window.location.pathname
      router.push(`/login?callbackUrl=${encodeURIComponent(callback)}`)
      return
    }

    // Check if user has a verified contact phone number for handovers
    const userPhone = session.user.phone
    const hasValidPhone = Boolean(
      userPhone &&
      userPhone.startsWith("91") &&
      userPhone.length === 12 &&
      !userPhone.includes("000000")
    )

    if (session.user.needsPhone || !hasValidPhone) {
      setShowPhoneModal(true)
      return
    }

    setLoading(true)

    try {
      const startDate = new Date()
      startDate.setDate(startDate.getDate() + selectedDayOffset)
      startDate.setHours(selectedShift === "AFTERNOON" ? 13 : 6, 0, 0, 0)

      const durationDays = selectedShift === "MULTI_DAY" ? days : Math.max(1, Math.ceil(activeShift.daysMultiplier))
      const endDate = new Date(startDate)
      endDate.setDate(endDate.getDate() + durationDays)

      const deliveryAddress = farmCoords
        ? `Farm GPS: ${farmCoords.latitude.toFixed(5)}, ${farmCoords.longitude.toFixed(5)} (${tool.taluk || "Local Hub"})`
        : `${tool.taluk || "Kasaragod / Puttur"} Hub Dispatch`

      // ── A. Pay on Handover (UPI / Cash at Pickup) — Instant Booking in OWNER_PENDING ──
      if (paymentMode === "PAY_ON_HANDOVER") {
        const res = await fetch("/api/rentals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            toolId: tool.id,
            toolInstanceId: (tool as Record<string, unknown>).toolInstanceId,
            serviceType,
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            deliveryType,
            deliveryAddress,
            paymentMode: "PAY_ON_HANDOVER",
            notes: "Pay on Handover (UPI/Cash at Pickup)",
          }),
        })

        const resData = await res.json()
        if (!res.ok || !resData.success) {
          throw new Error(resData.error || "Failed to create booking")
        }

        const bookingId = resData.data?.id
        onClose()
        if (onSuccess) onSuccess()
        const targetUrl = bookingId ? `/orders/${bookingId}` : "/dashboard"
        router.push(targetUrl)
        return
      }

      // ── B. Pay Online Now (Razorpay Escrow) ──
      await loadRazorpay()

      const res = await fetch("/api/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryType,
          deliveryAddress,
          items: [
            {
              toolId: tool.id,
              toolInstanceId: (tool as Record<string, unknown>).toolInstanceId,
              toolOwnerId: tool.toolOwner?.id,
              serviceType,
              startDate: startDate.toISOString(),
              endDate: endDate.toISOString(),
            },
          ],
        }),
      })

      const resData = await res.json()
      if (!res.ok || !resData.success) {
        throw new Error(resData.error || "Failed to create order")
      }

      const orderPayload = resData.data || resData
      const orderId = orderPayload.orderId || orderPayload.razorpayOrderId
      const key = orderPayload.key || orderPayload.keyId || "rzp_test_placeholder"
      const bookingId = orderPayload.bookingId || orderPayload.bookings?.[0]?.id

      // Mock order checkout handler (when mock gateway enabled)
      if (orderId?.startsWith("order_mock_")) {
        const verifyRes = await fetch("/api/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: orderId,
            razorpay_payment_id: `pay_mock_${Date.now()}`,
            razorpay_signature: "mock_signature_dev",
            bookingId,
          }),
        })

        const verifyData = await verifyRes.json()
        if (verifyData.success) {
          onClose()
          if (onSuccess) onSuccess()
          const targetUrl = bookingId ? `/orders/${bookingId}` : "/dashboard"
          router.push(targetUrl)
          return
        } else {
          setErrorMessage(verifyData.error || "Mock payment verification failed. Please try again.")
          setLoading(false)
          return
        }
      }

      // Verify Razorpay SDK loaded successfully
      if (typeof window === "undefined" || !window.Razorpay) {
        setErrorMessage("Payment gateway failed to load. Please check your mobile data connection and try again.")
        setLoading(false)
        return
      }

      // Live / Sandbox Razorpay Modal
      const options = {
        key,
        amount: orderPayload.amount || totalPayableUpfront,
        currency: orderPayload.currency || "INR",
        name: "Payaswini O Bele",
        description: `${tool.name} (${activeShift.labelEn})`,
        order_id: orderId,
        handler: async (response: {
          razorpay_payment_id: string
          razorpay_order_id: string
          razorpay_signature: string
        }) => {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                bookingId,
              }),
            })
            const verifyData = await verifyRes.json()
            if (verifyData.success) {
              onClose()
              if (onSuccess) onSuccess()
              const targetUrl = bookingId ? `/orders/${bookingId}` : "/dashboard"
              router.push(targetUrl)
            } else {
              setErrorMessage(verifyData.error || "Payment verification failed")
            }
          } catch {
            setErrorMessage("Payment verification error")
          }
        },
        prefill: {
          name: session.user.name || undefined,
          email: session.user.email || undefined,
        },
        theme: {
          color: "#2D5016",
        },
        modal: {
          ondismiss: () => {
            setLoading(false)
          },
        },
      }

      const rzp = new window.Razorpay(options)
      rzp.open()
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Booking initialization failed")
      setLoading(false)
    }
  }, [
    tool,
    session,
    selectedDayOffset,
    days,
    serviceType,
    deliveryType,
    paymentMode,
    totalPayableUpfront,
    totalBookingValue,
    farmCoords,
    activeShift,
    router,
    onClose,
    onSuccess,
  ])

  if (!tool) return null

  const ownerName = tool.toolOwner?.name || "Mahabaleshwara Bhat"
  const locationTaluk = tool.taluk || "Badiadka"
  const distanceKm = tool.distanceKm || 3.8

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs p-0 sm:items-center sm:p-4">
          {/* Backdrop Tap to Close */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0"
          />

          {/* Modal Bottom Sheet */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-[440px] flex-col rounded-t-3xl sm:rounded-2xl border border-border bg-card shadow-2xl overflow-hidden pb-safe text-foreground"
          >
            {/* ── Drag Handle ──────────────────────────────────── */}
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-border sm:hidden" />

            {/* ── Header ───────────────────────────────────────── */}
            <div className="flex items-start justify-between border-b border-border px-5 py-3.5">
              <div>
                <h2 className="text-base font-extrabold text-foreground leading-snug line-clamp-1">
                  {tool.name}
                </h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1 font-semibold text-foreground">
                    <span>{ownerName}</span>
                    <CheckCircle2 size={14} className="text-primary" />
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <MapPin size={13} className="text-primary" />
                    <span>{locationTaluk}</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* ── Scrollable Sheet Body ────────────────────────── */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {errorMessage && (
                <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {errorMessage}
                </div>
              )}

              {/* ── Step 1: Start Date & Number of Days ──────────── */}
              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  {locale === "kn" ? "1. ದಿನಾಂಕ ಮತ್ತು ದಿನಗಳು" : "1. Start Date & Days"}
                </span>

                <div className="grid grid-cols-3 gap-2">
                  {dateOptions.map((opt) => {
                    const isSelected = selectedDayOffset === opt.offset
                    return (
                      <button
                        key={opt.offset}
                        type="button"
                        onClick={() => setSelectedDayOffset(opt.offset)}
                        className={`min-h-[48px] rounded-xl border py-2 px-1 text-center text-xs font-bold transition-all ${
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground shadow-xs"
                            : "border-border bg-background text-foreground hover:border-primary/40"
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>

                <ShiftSelector
                  selectedShift={selectedShift}
                  onSelectShift={(s) => setSelectedShift(s)}
                  baseDailyRatePaise={pricePerDay}
                  locale={locale}
                />

                {selectedShift === "MULTI_DAY" && (
                  <div className="flex items-center justify-between rounded-2xl border border-border bg-background p-3.5">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-muted-foreground">
                        {locale === "kn" ? "ಒಟ್ಟು ದಿನಗಳು" : "Number of Days"}
                      </span>
                      <span className="text-sm font-extrabold text-foreground">
                        {days} {days === 1 ? "Day" : "Days"}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={days <= 2}
                        onClick={() => setDays((d) => Math.max(2, d - 1))}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-card border border-border text-foreground shadow-2xs hover:bg-muted disabled:opacity-40 transition"
                        aria-label="Decrease days"
                      >
                        <Minus size={18} />
                      </button>

                      <span className="w-6 text-center font-mono text-base font-extrabold tabular-nums text-foreground">
                        {days}
                      </span>

                      <button
                        type="button"
                        disabled={days >= 14}
                        onClick={() => setDays((d) => Math.min(14, d + 1))}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-card border border-border text-foreground shadow-2xs hover:bg-muted disabled:opacity-40 transition"
                        aria-label="Increase days"
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* ── Step 2: Pick Up or Farm Delivery ─────────────── */}
              <div className="space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  {locale === "kn" ? "2. ಉಪಕರಣ ಪಡೆಯುವ ವಿಧಾನ" : "2. How Will You Take It?"}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDeliveryType("pickup")}
                    className={`min-h-[76px] rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      deliveryType === "pickup"
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-background hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {locale === "kn" ? "ಮಾಲೀಕರ ತೋಟದಿಂದ ಪಡೆಯಿರಿ" : "Pick Up From Owner's Farm"}
                      </span>
                      <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 font-mono text-xs font-extrabold text-primary">
                        {locale === "kn" ? "ಉಚಿತ" : "Free"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {locationTaluk}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryType("delivery")}
                    className={`min-h-[76px] rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      deliveryType === "delivery"
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-background hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {locale === "kn" ? "ತೋಟಕ್ಕೆ ತಲುಪಿಸಿ" : "Deliver to My Farm"}
                      </span>
                      <span className="shrink-0 font-mono text-xs font-extrabold text-foreground">
                        +₹50
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {farmCoords ? "GPS Pinned" : locale === "kn" ? "ತೋಟದ ಸ್ಥಳ" : "To your farm gate"}
                    </p>
                  </button>
                </div>

                {deliveryType === "delivery" && (
                  <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-bold text-foreground">
                        {farmCoords
                          ? locale === "kn"
                            ? "ತೋಟದ ಸ್ಥಳ ಗುರುತಿಸಲಾಗಿದೆ"
                            : "Farm Location Pinned"
                          : locale === "kn"
                          ? "ತೋಟದ ಸ್ಥಳ ಗುರುತಿಸಿ"
                          : "Pin Your Farm Location"}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {farmCoords
                          ? `${farmCoords.latitude.toFixed(4)}, ${farmCoords.longitude.toFixed(4)}`
                          : "Tap to share GPS"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handlePinFarmGps}
                      disabled={isLocatingGps}
                      className="min-h-[44px] shrink-0 rounded-xl bg-primary/12 px-3.5 text-xs font-bold text-primary hover:bg-primary/20 flex items-center gap-1.5"
                    >
                      {isLocatingGps ? <Loader2 size={14} className="animate-spin" /> : <Navigation size={14} />}
                      <span>{farmCoords ? "Pinned" : "Use GPS"}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* ── Operator Toggle (only if tool supports/requires it) ── */}
              {tool.requiresCertifiedOperator && (
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">
                    {locale === "kn" ? "ಆಪರೇಟರ್ ಆಯ್ಕೆ" : "Operator Option"}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setServiceType("OPERATOR_ONLY")}
                      className={`min-h-[48px] rounded-xl border p-2.5 text-left text-xs font-bold transition ${
                        isWithOperator
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      <div>{locale === "kn" ? "ಆಪರೇಟರ್ ಜೊತೆ" : "With Operator"}</div>
                      <div className="font-mono text-[11px]">+{fp(operatorFeePerDay)}/day</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!tool.requiresCertifiedOperator || tool.canSelfOperate !== false) {
                          setServiceType("SELF_SERVICE_RENTAL")
                        }
                      }}
                      className={`min-h-[48px] rounded-xl border p-2.5 text-left text-xs font-bold transition ${
                        !isWithOperator
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      <div>{locale === "kn" ? "ನೀವೇ ಬಳಸಿ" : "Use It Yourself"}</div>
                      <div className="text-[11px]">No extra fee</div>
                    </button>
                  </div>
                </div>
              )}

              {/* ── Payment Mode ─────────────────────────────────── */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">
                  {locale === "kn" ? "ಹಣ ಪಾವತಿ ವಿಧಾನ" : "Payment"}
                </span>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMode("PAY_ON_HANDOVER")}
                    className={`flex min-h-[56px] w-full items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                      paymentMode === "PAY_ON_HANDOVER"
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-background"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {locale === "kn" ? "ಉಪಕರಣ ಪಡೆದಾಗ ಹಣ ನೀಡಿ" : "Pay Cash When You Take It"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {locale === "kn" ? "ಇಂದು ₹0 ಪಾವತಿ • ಉಪಕರಣ ನೋಡಿ ಹಣ ಕೊಡಿ" : "Pay ₹0 now • Pay owner when picking up"}
                      </p>
                    </div>
                    <Check size={18} className={paymentMode === "PAY_ON_HANDOVER" ? "text-primary" : "text-transparent"} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMode("ONLINE")}
                    className={`flex min-h-[52px] w-full items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                      paymentMode === "ONLINE"
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border bg-background"
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {locale === "kn" ? "ಈಗಲೇ ಆನ್‌ಲೈನ್ ಪಾವತಿಸಿ (UPI)" : "Pay Online Now (UPI)"}
                      </p>
                    </div>
                    <Check size={18} className={paymentMode === "ONLINE" ? "text-primary" : "text-transparent"} />
                  </button>
                </div>
              </div>

              {/* ── Clear Price Breakdown ────────────────────────── */}
              <div className="rounded-2xl border border-border bg-muted/50 p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {locale === "kn" ? "ಬಾಡಿಗೆ" : "Daily Rent"} ({activeShift.labelEn})
                  </span>
                  <span className="font-mono font-bold tabular-nums text-foreground">{fp(toolRentalTotal)}</span>
                </div>

                {isWithOperator && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{locale === "kn" ? "ಆಪರೇಟರ್ ಶುಲ್ಕ" : "Operator"}</span>
                    <span className="font-mono font-bold tabular-nums text-foreground">{fp(operatorWageTotal)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {locale === "kn" ? "ವಾಪಸ್ ಸಿಗುವ ಮುಂಗಡ" : "Refundable Advance"}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-foreground">{fp(deposit)}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    {deliveryType === "delivery"
                      ? locale === "kn" ? "ತೋಟಕ್ಕೆ ತಲುಪಿಸುವ ಶುಲ್ಕ" : "Farm Delivery"
                      : locale === "kn" ? "ಮಾಲೀಕರ ತೋಟದಿಂದ ಪಡೆಯಿರಿ" : "Pick Up From Owner's Farm"}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-primary">
                    {deliveryType === "delivery" ? fp(deliveryFee) : locale === "kn" ? "ಉಚಿತ (₹0)" : "Free (₹0)"}
                  </span>
                </div>

                <div className="flex items-baseline justify-between border-t border-border pt-2.5">
                  <span className="font-extrabold text-foreground">
                    {paymentMode === "PAY_ON_HANDOVER"
                      ? locale === "kn" ? "ಪಡೆಯುವಾಗ ಕೊಡುವ ಒಟ್ಟು ಹಣ" : "Total Due on Pickup"
                      : locale === "kn" ? "ಈಗ ಪಾವತಿಸುವ ಒಟ್ಟು ಹಣ" : "Total Payable Now"}
                  </span>
                  <span className="font-mono text-lg font-extrabold tabular-nums text-primary">
                    {fp(totalBookingValue)}
                  </span>
                </div>
              </div>
            </div>

            {/* ── Bottom CTA Footer ──────────────────────────────── */}
            <div className="border-t border-border bg-card p-4 space-y-2">
              <button
                type="button"
                disabled={loading}
                onClick={handleProceedToPay}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-primary hover:bg-[#2E7D32] active:scale-[0.98] px-5 py-4 text-base font-extrabold text-primary-foreground shadow-md transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>{locale === "kn" ? "ಬುಕ್ ಆಗುತ್ತಿದೆ…" : "Confirming…"}</span>
                  </>
                ) : paymentMode === "PAY_ON_HANDOVER" ? (
                  <>
                    <span>{locale === "kn" ? "ಬುಕಿಂಗ್ ಖಚಿತಪಡಿಸಿ (ನಗದು ಪಾವತಿ)" : "Confirm Booking (Pay Cash on Pickup)"}</span>
                    <ArrowRight size={18} />
                  </>
                ) : (
                  <>
                    <span>{locale === "kn" ? `${fp(totalPayableUpfront)} ಪಾವತಿಸಿ` : `Pay ${fp(totalPayableUpfront)} via UPI`}</span>
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      {/* ── One-Time Phone Number Completion Prompt ── */}
      <PhoneCompletionModal
        isOpen={showPhoneModal}
        onClose={() => setShowPhoneModal(false)}
        onSuccess={() => {
          setShowPhoneModal(false)
          handleProceedToPay()
        }}
        canDismiss
      />
    </AnimatePresence>
  )
}
