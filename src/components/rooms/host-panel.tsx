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
import { ERROR_COPY, errorKind, type RoomView } from "./types"

const PHASE_LABEL: Record<RoomView["phase"], string> = {
  lobby: "Sala de espera",
  open: "Diseñando",
  voting: "Votación",
  closed: "Clase cerrada",
}

export function HostPanel({
  room, skewMs, refresh, children,
}: { room: RoomView; skewMs: number; refresh: () => Promise<void>; children?: React.ReactNode }) {
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  // Only rendered after the client-side fetch, so `window` exists.
  const url = `${window.location.origin}/clase/${room.code}`

  const submitted = room.seats.filter((s) => s.submitted).length

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    try {
      await fn()
      await refresh()
    } catch (e) {
      toast.error(ERROR_COPY[errorKind(e)])
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast("Enlace copiado")
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("No se pudo copiar el enlace")
    }
  }

  const until = room.phase === "open" ? room.submit_until : room.phase === "voting" ? room.voting_until : null
  const endsAt = until ? new Date(Date.parse(until) - skewMs).toISOString() : null

  return (
    <div className="space-y-6">
      <section aria-labelledby="code-h" className="border-border rounded-xl border p-5 text-center sm:p-8">
        <h2 id="code-h" className="text-muted-foreground text-sm font-semibold">Código de la clase</h2>
        <p className="mt-2 font-mono text-5xl font-bold tracking-[0.3em] sm:text-7xl" aria-label={room.code.split("").join(" ")}>
          {room.code}
        </p>
        <p className="text-muted-foreground mt-3 text-sm break-all">{url}</p>
        <Button variant="outline" className="mt-3" onClick={copy}>
          {copied ? <Check /> : <Copy />} Copiar enlace
        </Button>
      </section>

      <section aria-labelledby="state-h" className="flex flex-wrap items-center gap-3">
        <h2 id="state-h" className="sr-only">Estado de la clase</h2>
        <span className="bg-muted rounded-full px-3 py-1 text-sm font-medium">{PHASE_LABEL[room.phase]}</span>
        {endsAt && <CountdownTimer key={endsAt} endsAt={endsAt} />}
        {room.phase === "open" && (
          <span className="text-muted-foreground text-sm">{submitted} de {room.seat_count} han enviado</span>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {room.phase === "lobby" && (
            <Button size="lg" disabled={busy || room.seat_count === 0} onClick={() => run(() => roomsApi.start(room.code))}>
              Empezar
            </Button>
          )}
          {room.phase === "open" && (
            <Button size="lg" disabled={busy} onClick={() => run(() => roomsApi.setPhase(room.code, "voting"))}>
              Abrir votación
            </Button>
          )}
          {(room.phase === "lobby" || room.phase === "open") && (
            <Button size="lg" variant="outline" disabled={busy} aria-pressed={room.locked} onClick={() => run(() => roomsApi.lock(room.code, !room.locked))}>
              {room.locked ? <Lock /> : <LockOpen />} {room.locked ? "Abrir entrada" : "Cerrar entrada"}
            </Button>
          )}
          {(room.phase === "open" || room.phase === "voting") && (
            <Button size="lg" variant="destructive" disabled={busy} onClick={() => setConfirmClose(true)}>
              Cerrar clase
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="seats-h">
        <h2 id="seats-h" className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <Users className="size-4" aria-hidden="true" /> Alumnos ({room.seat_count}/{room.max_seats})
        </h2>
        {room.seat_count === 0 ? (
          <p className="text-muted-foreground text-sm">Todavía no se ha unido nadie. Comparte el código.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {room.seats.map((s) => (
              <li key={s.id} className="border-border flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span className="truncate">{s.nickname}</span>
                {room.phase !== "lobby" && (
                  <span className={s.submitted ? "text-accent text-xs" : "text-muted-foreground text-xs"}>
                    {s.submitted ? "Enviado" : "Pendiente"}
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
            <AlertDialogTitle>¿Cerrar la clase?</AlertDialogTitle>
            <AlertDialogDescription>Nadie podrá enviar ni votar más. Se mostrará la clasificación final.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => run(() => roomsApi.setPhase(room.code, "closed"))}>Cerrar clase</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
