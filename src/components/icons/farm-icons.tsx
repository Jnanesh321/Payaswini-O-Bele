import React from "react"

export interface FarmIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string
  className?: string
}

/**
 * Power Tiller / Rotary Cultivator icon
 */
export function PowerTillerIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Tiller wheel */}
      <circle cx="7" cy="17" r="3.5" />
      <path d="M7 15v4" />
      <path d="M5 17h4" />
      {/* Chassis and motor */}
      <rect x="5" y="7" width="6" height="5" rx="1" />
      {/* Handlebar extending back */}
      <path d="M10 9l8-4h3" />
      <path d="M10 11l7-1" />
      {/* Rotor blades / tines at front-bottom */}
      <path d="M14 17l2 3" />
      <path d="M16 17l-1 3" />
      <path d="M12 17h6" />
    </svg>
  )
}

/**
 * Backpack / Battery Sprayer icon
 */
export function SprayerIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Tank body */}
      <rect x="6" y="7" width="8" height="12" rx="2" />
      {/* Tank cap */}
      <path d="M8 7V5h4v2" />
      {/* Hose connecting to spray lance */}
      <path d="M14 15c2 0 3-1 3-3V7" />
      {/* Spray wand / lance */}
      <path d="M17 7l4-3" />
      {/* Spray droplets */}
      <path d="M22 3.5l1-.5" />
      <path d="M21 2l.5-1" />
      <path d="M22.5 5.5l1 .5" />
    </svg>
  )
}

/**
 * Brush Cutter / Grass Trimmer icon
 */
export function BrushCutterIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Motor head at top */}
      <rect x="2" y="3" width="5" height="4" rx="1" />
      {/* Shaft running diagonally */}
      <path d="M6 7l11 11" />
      {/* Handle grips */}
      <path d="M9 8l2 2" />
      <path d="M11 10l-2 2" />
      {/* Circular cutting blade / head at bottom right */}
      <circle cx="19" cy="19" r="2.5" />
      {/* Cutting guard */}
      <path d="M16.5 16.5c1.5-1 4 0 4.5 1.5" />
    </svg>
  )
}

/**
 * Arecanut / Coconut Telescopic Harvesting Pole with Sickle
 */
export function HarvestingPoleIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Long telescoping pole */}
      <path d="M4 20L18 6" />
      {/* Telescopic section collar rings */}
      <circle cx="8" cy="16" r="1" fill="currentColor" />
      <circle cx="13" cy="11" r="1" fill="currentColor" />
      {/* Curved harvesting sickle / cutter hook at top */}
      <path d="M18 6c0-2.5 2-4 4-3-1 2.5 0 4.5-2 5.5" />
    </svg>
  )
}

/**
 * Water Pump / Motor Pump icon
 */
export function WaterPumpIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Motor body cylinder */}
      <rect x="3" y="7" width="9" height="10" rx="1.5" />
      <path d="M5 7v10" />
      <path d="M7 7v10" />
      <path d="M9 7v10" />
      {/* Pump impeller housing */}
      <circle cx="16" cy="12" r="4" />
      {/* Outlet pipe pointing up */}
      <path d="M16 8V3h3" />
      {/* Base mounting frame */}
      <path d="M2 19h18" />
    </svg>
  )
}

/**
 * Areca / Coconut Palm Tree icon
 */
export function PalmTreeIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Slender trunk with rings */}
      <path d="M12 21c-.5-5 1-10 1-13" />
      <path d="M10.5 17h2.5" />
      <path d="M11 13h2.5" />
      {/* Palm fronds / leaves arching outwards */}
      <path d="M13 8C10 6 7 7 4 9c4-1 6 1 9 1" />
      <path d="M13 8c3-2 6-1 9 1-4-1-6 1-9 1" />
      <path d="M13 8c-1-3-4-5-7-5 3 2 4 4 7 5" />
      <path d="M13 8c1-3 4-5 7-5-3 2-4 4-7 5" />
      {/* Arecanut / coconut cluster */}
      <circle cx="11.5" cy="9.5" r="1" fill="currentColor" />
      <circle cx="14" cy="9.5" r="1" fill="currentColor" />
    </svg>
  )
}

/**
 * Farmer / Operator Hat icon
 */
export function FarmerHatIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Wide straw brim */}
      <path d="M2 17c5-2 15-2 20 0" />
      {/* Hat crown */}
      <path d="M6 16c.5-4 1.5-8 6-8s5.5 4 6 8" />
      {/* Ribbon / band */}
      <path d="M6.8 14.5c2.5-.8 7.9-.8 10.4 0" />
    </svg>
  )
}

/**
 * All Farm Tools / Toolbox grid icon
 */
export function AllToolsIcon({ size = 20, className = "w-5 h-5", ...props }: FarmIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  )
}
