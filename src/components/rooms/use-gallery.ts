"use client"

import { useEffect, useState } from "react"
import { roomsApi } from "./rooms-api"
import { errorKind, type RoomErrorKind, type RoomSubmission, type RoomView } from "./types"

/**
 * Loads html/css of the submissions (GET /gallery, not polled). It reloads only when the
 * phase or the set of submissions (id + updated_at, from the polled view) changes.
 */
export function useGallery(room: RoomView, enabled: boolean) {
  const [items, setItems] = useState<RoomSubmission[] | null>(null)
  const [error, setError] = useState<RoomErrorKind | null>(null)
  const [nonce, setNonce] = useState(0)
  const key = `${room.phase}|${room.submissions.map((s) => `${s.id}:${s.updated_at}`).join(",")}|${nonce}`

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    roomsApi
      .gallery(room.code)
      .then((g) => {
        if (cancelled) return
        setItems(g.submissions)
        setError(null)
      })
      .catch((e) => !cancelled && setError(errorKind(e)))
    return () => {
      cancelled = true
    }
  }, [room.code, enabled, key])

  return { items, error, reload: () => setNonce((n) => n + 1) }
}
