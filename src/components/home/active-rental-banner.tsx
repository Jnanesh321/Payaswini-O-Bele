"use client"

import { useRouter } from "next/navigation"
import { DeliveryNotificationBanner } from "@/components/notifications/delivery-notification-banner"

export interface ActiveBookingData {
  id: string
  bookingRef?: string
  status: string
  toolName: string
  operatorName?: string | null
  startDate: string | Date
  endDate: string | Date
  serviceType: string
}

interface ActiveRentalBannerProps {
  booking: ActiveBookingData | null
  locale?: string
}

function getStatusDisplay(status: string, locale: string) {
  switch (status) {
    case "REQUESTED":
    case "OWNER_PENDING":
      return {
        badge: locale === "kn" ? "ಮಾಲೀಕರ ಒಪ್ಪಿಗೆ ಬಾಕಿ" : "Waiting for Owner",
        color: "bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/30",
        dot: "bg-amber-500",
        headline: locale === "kn" ? "ಮಾಲೀಕರು ಒಪ್ಪಿಗೆ ನೀಡುತ್ತಿದ್ದಾರೆ" : "Waiting for Owner to Agree",
      }
    case "OWNER_ACCEPTED":
    case "OPERATOR_PENDING":
      return {
        badge: locale === "kn" ? "ಮಾಲೀಕರು ಒಪ್ಪಿದ್ದಾರೆ" : "Owner Agreed",
        color: "bg-blue-500/20 text-blue-800 dark:text-blue-300 border-blue-500/30",
        dot: "bg-blue-500",
        headline: locale === "kn" ? "ಮಾಲೀಕರು ಒಪ್ಪಿದ್ದಾರೆ — ಪಡೆಯಲು ಸಿದ್ಧ" : "Owner Agreed — Ready for Pickup",
      }
    case "OPERATOR_ASSIGNED":
    case "OPERATOR_ACCEPTED":
      return {
        badge: locale === "kn" ? "ಮಾಲೀಕರು ಒಪ್ಪಿದ್ದಾರೆ" : "Owner Agreed",
        color: "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
        dot: "bg-emerald-500",
        headline: locale === "kn" ? "ಉಪಕರಣ ಪಡೆಯಲು ಸಿದ್ಧವಾಗಿದೆ" : "Ready to Pick Up Tool",
      }
    case "FETCHING_TOOL":
    case "TOOL_COLLECTED":
      return {
        badge: locale === "kn" ? "ಉಪಕರಣ ಪಡೆಯಲಾಗಿದೆ" : "Tool Picked Up",
        color: "bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border-indigo-500/30",
        dot: "bg-indigo-500",
        headline: locale === "kn" ? "ಉಪಕರಣ ಪಡೆಯಲಾಗಿದೆ" : "Tool Picked Up",
      }
    case "TRAVELLING_TO_FARM":
      return {
        badge: locale === "kn" ? "ತೋಟಕ್ಕೆ ಬರುತ್ತಿದ್ದಾರೆ" : "On the Way",
        color: "bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/30",
        dot: "bg-amber-500 animate-pulse",
        headline: locale === "kn" ? "ನಿಮ್ಮ ತೋಟಕ್ಕೆ ಬರುತ್ತಿದ್ದಾರೆ" : "On the Way to Your Farm",
      }
    case "ARRIVED":
    case "WORK_STARTED":
    case "WORK_RESUMED":
      return {
        badge: locale === "kn" ? "ಉಪಕರಣ ಪಡೆಯಲಾಗಿದೆ" : "Tool Picked Up",
        color: "bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 border-emerald-600/30",
        dot: "bg-emerald-600 animate-ping",
        headline: locale === "kn" ? "ಕೃಷಿ ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ" : "Work in Progress",
      }
    case "WORK_COMPLETED":
    case "RETURNING_TOOL":
    case "TOOL_RETURNED":
    case "INSPECTION":
      return {
        badge: locale === "kn" ? "ಉಪಕರಣ ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ" : "Tool Returned",
        color: "bg-teal-500/20 text-teal-800 dark:text-teal-300 border-teal-500/30",
        dot: "bg-teal-500",
        headline: locale === "kn" ? "ಉಪಕರಣ ಹಿಂತಿರುಗಿಸಲಾಗಿದೆ" : "Tool Returned — Refundable Advance Settling",
      }
    default:
      return {
        badge: locale === "kn" ? "ನಿಮ್ಮ ಬುಕಿಂಗ್" : "Your Booking",
        color: "bg-primary/20 text-primary border-primary/30",
        dot: "bg-primary",
        headline: locale === "kn" ? "ಚಾಲ್ತಿಯಲ್ಲಿರುವ ಬುಕಿಂಗ್" : "Ongoing Booking",
      }
  }
}

export function ActiveRentalBanner({ booking, locale = "en" }: ActiveRentalBannerProps) {
  const router = useRouter()
  if (!booking) return null

  const display = getStatusDisplay(booking.status, locale)

  return (
    <div className="w-full">
      <DeliveryNotificationBanner
        status={display.badge}
        eta={display.headline}
        toolName={booking.toolName}
        orderId={booking.bookingRef || `#${booking.id.slice(-6)}`}
        showTriggerLabel={locale === "kn" ? "ವಿವರ ನೋಡಿ" : "Check Progress"}
        onClick={() => router.push(`/orders/${booking.id}`)}
      />
    </div>
  )
}
