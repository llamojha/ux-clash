"use client"

import { useState } from "react"
import { Check, Copy, Lock, LockOpen, Users } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { CountdownTimer } from "@/components/countdown-timer"
import { roomsApi } from "./rooms-api"
import { useLocale, useMessages } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"
import { RoomAlert } from "./room-alert"
import { roomError, type RoomError, type RoomView } from "./types"

export function HostPanel({
  room, skewMs, refresh, children,
}: { room: RoomView; skewMs: number; refresh: () => Promise<boolean>; children?: React.ReactNode }) {
  const t = roomMessages[useLocale()]
  const labels = useMessages()
  const [error, setError] = useState<RoomError | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  // Only rendered after the client-side fetch, so `window` exists.
  const url = `${window.location.origin}/clase/${room.code}`

  const submitted = room.seats.filter((s) => s.submitted).length

  async function run(fn: () => Promise<unknown>) {
    setError(null)
    setBusy(true)
    try {
      await fn()
      await refresh()
    } catch (e) {
      setError(roomError(e))
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast(labels.copied)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error(labels.copyFailed)
    }
  }

  const until = room.phase === "open" ? room.submit_until : room.phase === "voting" ? room.voting_until : null
  const endsAt = until ? new Date(Date.parse(until) - skewMs).toISOString() : null

  return (
    <div className="space-y-6">
      <section aria-labelledby="code-h" className="border-border rounded-xl border p-5 text-center sm:p-8">
        <h2 id="code-h" className="text-muted-foreground text-sm font-semibold">{t.roomCode}</h2>
        <p className="mt-2 font-mono text-5xl font-bold tracking-[0.3em] sm:text-7xl" aria-label={room.code.split("").join(" ")}>
          {room.code}
        </p>
        <p className="text-muted-foreground mt-3 text-sm break-all">{url}</p>
        <Button variant="outline" className="mt-3" onClick={copy}>
          {copied ? <Check /> : <Copy />} {t.copy}
        </Button>
      </section>

      <section aria-labelledby="state-h" className="flex flex-wrap items-center gap-3">
        <h2 id="state-h" className="sr-only">{t.state}</h2>
        <span className="bg-muted rounded-full px-3 py-1 text-sm font-medium">{t[room.phase]}</span>
        {endsAt && <CountdownTimer key={room.phase} endsAt={endsAt} />}
        {room.phase === "open" && (
          <span className="text-muted-foreground text-sm">{submitted} {t.of} {room.seat_count} {t.sent}</span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {room.phase === "lobby" && (
            <Button size="lg" disabled={busy || room.seat_count === 0} onClick={() => run(() => roomsApi.start(room.code))}>
              {t.start}
            </Button>
          )}
          {room.phase === "open" && (
            <Button size="lg" disabled={busy} onClick={() => run(() => roomsApi.setPhase(room.code, "voting"))}>
              {t.startVote}
            </Button>
          )}
          {(room.phase === "lobby" || room.phase === "open") && (
            <Button size="lg" variant="outline" disabled={busy} aria-pressed={room.locked} onClick={() => run(() => roomsApi.lock(room.code, !room.locked))}>
              {room.locked ? <Lock /> : <LockOpen />} {room.locked ? t.unlock : t.lock}
            </Button>
          )}
          {(room.phase === "open" || room.phase === "voting") && (
            <Button size="lg" variant="destructive" disabled={busy} onClick={() => setConfirmClose(true)}>
              {t.end}
            </Button>
          )}
        </div>
      </section>

      <RoomAlert error={error} />
      <section aria-labelledby="seats-h">
        <h2 id="seats-h" className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <Users className="size-4" aria-hidden="true" /> {t.students} ({room.seat_count}/{room.max_seats})
        </h2>
        {room.seat_count === 0 ? (
          <p className="text-muted-foreground text-sm">{t.nobody}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {room.seats.map((s) => (
              <li key={s.id} className="border-border flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="truncate">{s.nickname}</span>
                {room.phase !== "lobby" && (
                  <span className={s.submitted ? "text-accent text-xs" : "text-muted-foreground text-xs"}>
                    {s.submitted ? t.submitted : t.pending}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {children}

      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.confirmClose}</AlertDialogTitle>
            <AlertDialogDescription>{t.closing}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => roomsApi.setPhase(room.code, "closed"))}>{t.end}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
