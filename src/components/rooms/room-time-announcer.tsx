"use client"

import { useEffect, useState } from "react"

import { useLocale } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"

const STEPS = [
  { at: 300, text: "five" },
  { at: 60, text: "one" },
  { at: 0, text: "zero" },
] as const

/** Screen-reader announcements at 5 min / 1 min / 0, plus a visible note once time is up. */
export function RoomTimeAnnouncer({ endsAt }: { endsAt: string }) {
  const t = roomMessages[useLocale()]
  const [text, setText] = useState<typeof STEPS[number]["text"] | null>(null)
  const [over, setOver] = useState(() => Date.parse(endsAt) <= Date.now())

  useEffect(() => {
    const end = Date.parse(endsAt)
    let last = Math.ceil((end - Date.now()) / 1000)
    const id = setInterval(() => {
      const left = Math.ceil((end - Date.now()) / 1000)
      const hit = STEPS.find((s) => last > s.at && left <= s.at)
      if (hit) setText(hit.text)
      setOver(left <= 0)
      last = left
    }, 1000)
    return () => clearInterval(id)
  }, [endsAt])

  return (
    <>
      <span role="status" aria-live="polite" className="sr-only">{over ? t.zero : text && t[text]}</span>
      {over && <span className="text-destructive text-sm font-medium" aria-hidden="true">{t.zero}</span>}
    </>
  )
}
