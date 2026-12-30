"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { roomsApi } from "./rooms-api"
import { roomError, type RoomError, type RoomErrorKind, type RoomView } from "./types"

const POLL_MS = 3000
const BACKOFF_MS = 10000
// Errors that polling cannot fix: stop asking.
const TERMINAL: RoomErrorKind[] = ["not_found", "expired", "disabled"]

export interface UseRoom {
  room: RoomView | null
  /** Last error; transient ones keep `room` from the previous poll. */
  error: RoomError | null
  loading: boolean
  /** Offset to add to the client clock to get server time (ms). */
  skewMs: number
  /** Resolves true when a read that started after this call succeeded. */
  refresh: () => Promise<boolean>
}

/** Polls GET /api/rooms/CODE every 3 s, refreshes when the tab becomes visible again. */
export function useRoom(code: string): UseRoom {
  const [room, setRoom] = useState<RoomView | null>(null)
  const [error, setError] = useState<RoomError | null>(null)
  const [loading, setLoading] = useState(true)
  const [skewMs, setSkewMs] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopped = useRef(false)
  const inflight = useRef(false)
  const failures = useRef(0)
  const delay = useRef(POLL_MS)
  // A write bumps the epoch so reads that started before it never overwrite newer state.
  const epoch = useRef(0)
  const current = useRef<Promise<boolean> | null>(null)
  // Automatic reads (timer, visibility) wait until this time after a 429.
  const retryAt = useRef(0)

  const load = useCallback(async (): Promise<boolean> => {
    if (inflight.current || stopped.current) return false
    inflight.current = true
    const started = epoch.current
    let ok = false
    try {
      const sent = Date.now()
      const r = await roomsApi.get(code)
      if (epoch.current !== started) return false
      const t = Date.parse(r.now)
      // Midpoint of the request approximates when the server stamped its clock.
      if (Number.isFinite(t)) setSkewMs(t - (sent + Date.now()) / 2)
      setRoom(r)
      setError(null)
      failures.current = 0
      delay.current = POLL_MS
      retryAt.current = 0
      ok = true
    } catch (e) {
      if (epoch.current !== started) return false
      const failure = roomError(e)
      const { kind } = failure
      setError(failure)
      failures.current++
      if (TERMINAL.includes(kind)) {
        stopped.current = true
        setRoom(null)
      }
      if (failures.current >= 4 || !["network", "rate_limited", "server", "unknown"].includes(kind)) {
        stopped.current = true
      }
      delay.current = kind === "rate_limited" ? Math.max(BACKOFF_MS, (failure.retryAfter ?? 0) * 1000) : POLL_MS
      retryAt.current = kind === "rate_limited" ? Date.now() + delay.current : 0
    } finally {
      inflight.current = false
      setLoading(false)
    }
    return ok
  }, [code])

  const read = useCallback(() => {
    const p = load()
    current.current = p
    return p
  }, [load])

  const tick = useRef<() => Promise<boolean>>(async () => false)

  useEffect(() => {
    stopped.current = false
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current)
      if (stopped.current) return
      timer.current = setTimeout(async () => {
        if (document.visibilityState === "visible") await read()
        schedule()
      }, delay.current)
    }
    tick.current = () => read().then((ok) => { schedule(); return ok })
    void tick.current()
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() >= retryAt.current) void tick.current()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      stopped.current = true
      if (timer.current) clearTimeout(timer.current)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [read])

  const refresh = useCallback(async () => {
    failures.current = 0
    stopped.current = false
    epoch.current++
    // Wait for the superseded read to settle (its result is discarded), then read again.
    let prev: Promise<boolean> | null
    do {
      prev = current.current
      await prev?.catch(() => false)
    } while (current.current !== prev)
    return tick.current()
  }, [])

  return { room, error, loading, skewMs, refresh }
}
