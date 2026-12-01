"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { useLocale } from "next-intl"
import { ArrowLeft, Camera, Check, Loader2, MapPin, X } from "lucide-react"
import { ToolCategory } from "@prisma/client"
import { useSession } from "@/components/providers/session-provider"
import { PhoneCompletionModal } from "@/components/auth"
import {
  HarvestingPoleIcon,
  SprayerIcon,
  BrushCutterIcon,
  PowerTillerIcon,
  WaterPumpIcon,
  AllToolsIcon,
} from "@/components/icons/farm-icons"

const CATEGORY_TILES = [
  {
    value: ToolCategory.CLIMBING_POLES,
    labelEn: "Harvesting Pole",
    labelKn: "ಅಡಿಕೆ ಕೋಲು",
    icon: HarvestingPoleIcon,
  },
  {
    value: ToolCategory.SPRAYERS,
    labelEn: "Sprayer",
    labelKn: "ಸ್ಪ್ರೇಯರ್",
    icon: SprayerIcon,
  },
  {
    value: ToolCategory.PRUNERS_CUTTERS,
    labelEn: "Brush Cutter",
    labelKn: "ಬ್ರಶ್ ಕಟ್ಟರ್",
    icon: BrushCutterIcon,
  },
  {
    value: ToolCategory.TILLERS,
    labelEn: "Power Tiller",
    labelKn: "ಪವರ್ ಟಿಲ್ಲರ್",
    icon: PowerTillerIcon,
  },
  {
    value: ToolCategory.WATER_PUMPS,
    labelEn: "Water Pump",
    labelKn: "ನೀರಿನ ಪಂಪ್",
    icon: WaterPumpIcon,
  },
  {
    value: ToolCategory.OTHER,
    labelEn: "Other Tool",
    labelKn: "ಇತರೆ ಉಪಕರಣ",
    icon: AllToolsIcon,
  },
]

const VILLAGE_CHIPS = [
  "Kalathur, Kasaragod",
  "Kasaragod",
  "Badiadka",
  "Puttur",
  "Sullia",
]

export default function AddToolPage() {
  const router = useRouter()
  const locale = useLocale()
  const { data: session } = useSession()

  const [name, setName] = useState("")
  const [category, setCategory] = useState<string>(ToolCategory.CLIMBING_POLES)
  const [pricePerDay, setPricePerDay] = useState("")
  const [deposit, setDeposit] = useState("")
  const [village, setVillage] = useState("Kalathur, Kasaragod")
  const [description, setDescription] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [showPhoneModal, setShowPhoneModal] = useState(false)

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const localUrl = URL.createObjectURL(file)
    setPhotoPreview(localUrl)
    setUploadingPhoto(true)
    setError("")

    try {
      const compressedDataUrl = await new Promise<string>((resolve) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement("canvas")
          const maxDim = 1200
          let { width, height } = img
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width)
              width = maxDim
            } else {
              width = Math.round((width * maxDim) / height)
              height = maxDim
            }
          }
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext("2d")
          ctx?.drawImage(img, 0, 0, width, height)
          resolve(canvas.toDataURL("image/jpeg", 0.82))
        }
        img.onerror = () => resolve(localUrl)
        img.src = localUrl
      })

      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()

      if (res.ok && data.success && data.url) {
        setImageUrl(data.url)
        setPhotoPreview(data.url)
      } else {
        setImageUrl(compressedDataUrl)
        setPhotoPreview(compressedDataUrl)
      }
    } catch {
      setImageUrl(localUrl)
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleRemovePhoto = () => {
    setImageUrl("")
    setPhotoPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const executeSubmit = async () => {
    setLoading(true)
    setError("")

    const finalDescription = description.trim()
      ? `${description.trim()} (Location: ${village})`
      : `${name.trim()} available for rent in ${village}`

    try {
      const res = await fetch("/api/owner/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          category,
          pricePerDay: pricePerDay.trim(),
          deposit: deposit.trim() || "0",
          conditionGrade: "GOOD",
          requiresCertifiedOperator: false,
          operatorFeePerDay: "0",
          description: finalDescription,
          quantity: 1,
          imageUrl: imageUrl.trim() || undefined,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        if (data.needsPhone) {
          setShowPhoneModal(true)
          return
        }
        setError(data.error || "Could not list your tool. Please try again.")
        return
      }

      router.push("/owner")
      router.refresh()
    } catch {
      setError("Network error. Please check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!name.trim()) {
      setError(locale === "kn" ? "ಉಪಕರಣದ ಹೆಸರನ್ನು ಬರೆಯಿರಿ" : "Please enter your tool name")
      return
    }
    if (!pricePerDay.trim()) {
      setError(locale === "kn" ? "ದಿನದ ಬಾಡಿಗೆಯನ್ನು ಬರೆಯಿರಿ" : "Please enter the daily rent")
      return
    }

    const userPhone = session?.user?.phone
    const hasValidPhone = Boolean(
      userPhone &&
      userPhone.startsWith("91") &&
      userPhone.length === 12 &&
      !userPhone.includes("000000")
    )

    if (session?.user?.needsPhone || !hasValidPhone) {
      setShowPhoneModal(true)
      return
    }

    await executeSubmit()
  }

  return (
    <div className="min-h-screen bg-background text-foreground pb-32">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-foreground hover:bg-muted active:scale-95 transition"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-lg font-extrabold leading-tight text-foreground">
              {locale === "kn" ? "ಉಪಕರಣ ಬಾಡಿಗೆಗೆ ನೀಡಿ" : "Rent Out My Tool"}
            </h1>
            <p className="text-xs font-medium text-muted-foreground">
              {locale === "kn"
                ? "Rent Out My Tool • ಸುಲಭವಾಗಿ ಪಟ್ಟಿ ಮಾಡಿ"
                : "ಉಪಕರಣ ಬಾಡಿಗೆಗೆ ನೀಡಿ • Takes 1 minute"}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-5">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Take / Upload Tool Photo */}
          <section className="space-y-2.5">
            <label className="block text-sm font-extrabold text-foreground">
              {locale === "kn" ? "1. ಉಪಕರಣದ ಫೋಟೋ ತೆಗೆಯಿರಿ" : "1. Take or Upload Tool Photo"}
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handlePhotoSelect}
            />

            {photoPreview ? (
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border-2 border-primary bg-muted">
                <img
                  src={photoPreview}
                  alt="Tool Preview"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black transition"
                  aria-label="Remove photo"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="flex min-h-[150px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/50 bg-card p-6 text-center transition hover:border-primary hover:bg-primary/5 active:scale-[0.99] cursor-pointer"
              >
                {uploadingPhoto ? (
                  <Loader2 className="h-9 w-9 animate-spin text-primary" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                    <Camera className="h-7 w-7" />
                  </div>
                )}
                <p className="text-base font-bold text-foreground">
                  {uploadingPhoto
                    ? locale === "kn"
                      ? "ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತಿದೆ…"
                      : "Uploading photo…"
                    : locale === "kn"
                    ? "ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ / ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ"
                    : "Tap to Take Photo or Pick from Gallery"}
                </p>
              </button>
            )}
          </section>

          {/* 2. Tool Name & Category Tiles */}
          <section className="space-y-3">
            <div>
              <label className="mb-1.5 block text-sm font-extrabold text-foreground">
                {locale === "kn" ? "2. ಉಪಕರಣದ ಹೆಸರು *" : "2. Tool Name *"}
              </label>
              <input
                type="text"
                required
                placeholder={
                  locale === "kn"
                    ? "ಉದಾ: 40 ಅಡಿ ಅಡಿಕೆ ಕೋಲು, ಪವರ್ ಟಿಲ್ಲರ್"
                    : "e.g. 40ft Carbon Areca Pole, Battery Sprayer"
                }
                className="min-h-[54px] w-full rounded-2xl border border-border bg-card px-4 text-base font-semibold text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-hidden"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-extrabold text-foreground">
                {locale === "kn" ? "ಉಪಕರಣದ ವಿಧ ಆಯ್ಕೆಮಾಡಿ" : "Choose Tool Type"}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {CATEGORY_TILES.map((tile) => {
                  const Icon = tile.icon
                  const isSelected = category === tile.value
                  return (
                    <button
                      key={tile.value}
                      type="button"
                      onClick={() => setCategory(tile.value)}
                      className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition cursor-pointer ${
                        isSelected
                          ? "border-primary bg-primary/12 text-primary ring-1 ring-primary font-extrabold"
                          : "border-border bg-card text-foreground hover:border-primary/40 font-semibold"
                      }`}
                    >
                      <Icon className="h-6 w-6 shrink-0" />
                      <span className="text-xs leading-tight">
                        {locale === "kn" ? tile.labelKn : tile.labelEn}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          {/* 3. Daily Rent & Refundable Advance */}
          <section className="space-y-3">
            <label className="block text-sm font-extrabold text-foreground">
              {locale === "kn" ? "3. ದಿನದ ಬಾಡಿಗೆ ಮತ್ತು ಮುಂಗಡ ಹಣ" : "3. Daily Rent & Refundable Advance"}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-muted-foreground">
                  {locale === "kn" ? "ದಿನದ ಬಾಡಿಗೆ (₹) *" : "Daily Rent (₹) *"}
                </span>
                <div className="flex min-h-[56px] items-center rounded-2xl border border-border bg-card px-3.5 focus-within:border-primary">
                  <span className="font-mono text-lg font-extrabold text-primary mr-1.5">₹</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    required
                    min="100"
                    max="15000"
                    placeholder="350"
                    className="w-full bg-transparent font-mono text-lg font-extrabold tabular-nums text-foreground outline-hidden"
                    value={pricePerDay}
                    onChange={(e) => setPricePerDay(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-muted-foreground">
                  {locale === "kn" ? "ವಾಪಸ್ ಸಿಗುವ ಮುಂಗಡ (₹)" : "Refundable Advance (₹)"}
                </span>
                <div className="flex min-h-[56px] items-center rounded-2xl border border-border bg-card px-3.5 focus-within:border-primary">
                  <span className="font-mono text-lg font-extrabold text-primary mr-1.5">₹</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="500"
                    className="w-full bg-transparent font-mono text-lg font-extrabold tabular-nums text-foreground outline-hidden"
                    value={deposit}
                    onChange={(e) => setDeposit(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 4. Your Village / Area */}
          <section className="space-y-2.5">
            <label className="block text-sm font-extrabold text-foreground">
              {locale === "kn" ? "4. ನಿಮ್ಮ ಗ್ರಾಮ / ಪ್ರದೇಶ" : "4. Your Village / Area"}
            </label>
            <div className="flex flex-wrap gap-2">
              {VILLAGE_CHIPS.map((v) => {
                const isSelected = village === v
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVillage(v)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:border-primary/40"
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{v}</span>
                  </button>
                )
              })}
            </div>
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="Or type your village name"
              className="min-h-[48px] w-full rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground focus:border-primary focus:outline-hidden"
            />
          </section>

          {/* Optional Short Note */}
          <section className="space-y-1.5">
            <label className="block text-xs font-bold text-muted-foreground">
              {locale === "kn" ? "ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ (ಐಚ್ಛಿಕ)" : "Extra Note (Optional)"}
            </label>
            <textarea
              rows={2}
              placeholder={
                locale === "kn"
                  ? "ಉದಾ: ಬೆಳಿಗ್ಗೆ 7 ರಿಂದ ಸಿಗುತ್ತದೆ, ಉತ್ತಮ ಸ್ಥಿತಿಯಲ್ಲಿದೆ"
                  : "e.g. Good condition, pickup from near temple road"
              }
              className="w-full rounded-2xl border border-border bg-card p-3.5 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-hidden resize-none"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </section>

          {error && (
            <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-center text-sm font-bold text-destructive">
              {error}
            </p>
          )}
        </form>
      </main>

      {/* Sticky Submit Footer */}
      <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-border bg-card/95 backdrop-blur-md p-4 pb-safe">
        <div className="mx-auto max-w-lg">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-4 text-base font-extrabold text-primary-foreground shadow-md transition hover:bg-[#2E7D32] active:scale-[0.98] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <>
                <Check className="h-5 w-5 stroke-[2.5]" />
                <span>{locale === "kn" ? "ಈಗಲೇ ಪಟ್ಟಿ ಮಾಡಿ" : "List My Tool Now"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <PhoneCompletionModal
        isOpen={showPhoneModal}
        onClose={() => setShowPhoneModal(false)}
        onSuccess={() => {
          setShowPhoneModal(false)
          executeSubmit()
        }}
        canDismiss
      />
    </div>
  )
}
