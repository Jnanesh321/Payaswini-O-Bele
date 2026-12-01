"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { CalendarDays, PlusCircle, Tractor, User } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLocale } from "next-intl"

interface BottomNavProps {
  className?: string
}

export function BottomNav({ className }: BottomNavProps) {
  const pathname = usePathname()
  const locale = useLocale()

  const navItems = [
    {
      id: "tools",
      href: "/",
      label: locale === "kn" ? "ಉಪಕರಣಗಳು" : "Tools",
      icon: Tractor,
      isActive: pathname === "/" || pathname.startsWith("/tools"),
    },
    {
      id: "lend",
      href: "/owner/add-tool",
      label: locale === "kn" ? "ಬಾಡಿಗೆ ನೀಡಿ" : "Lend",
      icon: PlusCircle,
      isActive: pathname.startsWith("/owner"),
    },
    {
      id: "bookings",
      href: "/dashboard",
      label: locale === "kn" ? "ಬುಕಿಂಗ್ಗಳು" : "Bookings",
      icon: CalendarDays,
      isActive: pathname === "/dashboard" || pathname.startsWith("/orders"),
    },
    {
      id: "account",
      href: "/account",
      label: locale === "kn" ? "ಖಾತೆ" : "Account",
      icon: User,
      isActive:
        pathname.startsWith("/account") ||
        pathname.startsWith("/profile") ||
        pathname.startsWith("/onboarding"),
    },
  ]

  return (
    <nav
      aria-label="Mobile Navigation"
      className={cn(
        "fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-safe shadow-[0_-4px_16px_rgba(0,0,0,0.08)] md:hidden",
        className
      )}
    >
      <div className="mx-auto flex min-h-[60px] max-w-lg items-center justify-around px-2">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = item.isActive

          return (
            <Link
              key={item.id}
              href={item.href}
              className={cn(
                "relative flex min-h-[56px] flex-1 flex-col items-center justify-center rounded-xl py-1.5 text-center transition-colors touch-manipulation select-none active:scale-95",
                active
                  ? "text-primary font-bold"
                  : "text-muted-foreground hover:text-foreground font-medium"
              )}
            >
              <div
                className={cn(
                  "flex h-8 w-12 items-center justify-center rounded-full transition-all duration-200",
                  active && "bg-primary/12 text-primary"
                )}
              >
                <Icon
                  size={22}
                  strokeWidth={active ? 2.4 : 1.9}
                  className={active ? "text-primary" : "text-muted-foreground"}
                />
              </div>

              <span
                className={cn(
                  "mt-0.5 text-[11px] leading-tight tracking-tight",
                  active ? "text-primary font-bold" : "text-muted-foreground"
                )}
              >
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
