"use client"

import { useEffect, useState } from "react"

const STEPS = [
  { at: 300, text: "Quedan 5 minutos" },
  { at: 60, text: "Queda 1 minuto" },
  { at: 0, text: "Tiempo agotado, esperando al profesor" },
]

/** Screen-reader announcements at 5 min / 1 min / 0, plus a visible note once time is up. */
export function RoomTimeAnnouncer({ endsAt }: { endsAt: string }) {
  const [text, setText] = useState("")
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
      <span role="status" aria-live="polite" className="sr-only">{text}</span>
      {over && <span className="text-destructive text-sm font-medium" aria-hidden="true">Tiempo agotado, esperando al profesor</span>}
    </>
  )
}
