"use client"

import { useEffect, useState } from "react"
import { roomsApi } from "./rooms-api"
import { errorKind, type RoomErrorKind, type RoomSubmission, type RoomView } from "./types"

const RETRY_MS = [3000, 6000, 12000]

/** Reload on phase/submission changes or manual refresh. Retry transient failures even during a stable vote. */
export function useGallery(room: RoomView, enabled: boolean) {
  const [items, setItems] = useState<RoomSubmission[] | null>(null)
  const [error, setError] = useState<RoomErrorKind | null>(null)
  const [nonce, setNonce] = useState(0)
  const key = `${room.phase}|${room.submissions.map((s) => `${s.id}:${s.updated_at}`).join(",")}|${nonce}`

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let retries = 0
    async function load() {
      try {
        const g = await roomsApi.gallery(room.code)
        if (cancelled) return
        setItems(g.submissions)
        setError(null)
      } catch (e) {
        if (cancelled) return
        const kind = errorKind(e)
        setError(kind)
        if (retries >= RETRY_MS.length) return
        if (kind === "network" || kind === "unknown" || kind === "rate_limited") {
          const delay = RETRY_MS[retries++]
          timer = setTimeout(load, kind === "rate_limited" ? Math.max(delay, 10000) : delay)
        }
      }
    }
    void load()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [room.code, enabled, key])

  return { items, error, reload: () => setNonce((n) => n + 1) }
}
