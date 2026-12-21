"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { PageShell } from "@/components/page-shell"
import { HostPanel } from "./host-panel"
import { JoinForm } from "./join-form"
import { RoomEditor } from "./room-editor"
import { RoomGallery } from "./room-gallery"
import { useRoom } from "./use-room"
import { ERROR_COPY, type RoomPhase } from "./types"

const ANNOUNCE: Record<RoomPhase, string> = {
  lobby: "Esperando al profesor",
  open: "La clase ha empezado. ¡A diseñar!",
  voting: "Votación abierta",
  closed: "La clase ha terminado",
}

function Note({ title, text, action }: { title: string; text?: string; action?: boolean }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {text && <p className="text-muted-foreground mt-2 text-sm">{text}</p>}
      {action && (
        <Button className="mt-6" render={<Link href="/" />} nativeButton={false}>Volver al inicio</Button>
      )}
    </div>
  )
}

function Centered(props: { title: string; text?: string; action?: boolean }) {
  return (
    <PageShell className="max-w-md">
      <Note {...props} />
    </PageShell>
  )
}

export function RoomClient({ code }: { code: string }) {
  const { room, error, loading, skewMs, refresh } = useRoom(code)
  const [live, setLive] = useState("")
  const lastPhase = useRef<RoomPhase | null>(null)

  // Announce phase changes to screen readers (not the first load).
  useEffect(() => {
    if (!room) return
    if (lastPhase.current && lastPhase.current !== room.phase) setLive(ANNOUNCE[room.phase])
    lastPhase.current = room.phase
  }, [room])

  if (!room) {
    if (loading) {
      return (
        <PageShell className="max-w-md py-16 text-center" >
          <p role="status" className="text-muted-foreground text-sm">Cargando clase…</p>
        </PageShell>
      )
    }
    if (error === "disabled") return <Centered title={ERROR_COPY.disabled} action />
    if (error === "expired") return <Centered title="Esta clase ha caducado" text="Pide al profesor que cree una nueva." action />
    if (error === "not_found") return <Centered title="No encontramos esa clase" text="Revisa el código e inténtalo de nuevo." action />
    return (
      <Centered
        title={ERROR_COPY[error ?? "unknown"]}
        text="Seguimos intentándolo cada pocos segundos."
      />
    )
  }

  const banner =
    error && error !== "expired" && error !== "not_found" && error !== "disabled" ? (
      <p role="status" className="bg-muted text-muted-foreground mb-4 rounded-lg px-3 py-2 text-sm">
        {ERROR_COPY[error]}
      </p>
    ) : null

  if (room.role === "seat" && room.phase === "open") {
    return (
      <>
        <div aria-live="polite" role="status" className="sr-only">{live}</div>
        {banner && <div className="px-4 pt-2">{banner}</div>}
        <RoomEditor room={room} skewMs={skewMs} />
      </>
    )
  }

  let body: React.ReactNode
  if (room.role === "host") {
    body = (
      <>
        <h1 className="mb-6 text-2xl font-bold tracking-tight">{room.challenge.title}</h1>
        <HostPanel room={room} skewMs={skewMs} refresh={refresh}>
          {(room.phase === "voting" || room.phase === "closed" || (room.phase === "open" && room.submissions.length > 0)) && (
            <RoomGallery room={room} skewMs={skewMs} refresh={refresh} />
          )}
        </HostPanel>
      </>
    )
  } else if (room.role === "none") {
    body =
      room.phase === "closed" ? (
        <Note title="La clase ya está cerrada" text="El profesor ha terminado esta clase." />
      ) : room.phase === "voting" ? (
        <Note title="La votación ya ha empezado" text="Ya no se puede entrar a esta clase." />
      ) : room.locked ? (
        <Note title={ERROR_COPY.locked} text="Pídele al profesor que la vuelva a abrir." />
      ) : (
        <JoinForm code={room.code} onJoined={refresh} />
      )
  } else if (room.phase === "lobby") { // role seat
    body = (
      <div className="mx-auto max-w-md space-y-3 py-10 text-center">
        <h1 className="text-2xl font-bold tracking-tight">Esperando al profesor…</h1>
        <p className="text-muted-foreground text-sm">
          Estás dentro como <strong className="text-foreground">{room.me?.nickname}</strong>. La clase empezará pronto.
        </p>
        <p className="text-muted-foreground text-sm">{room.seat_count} en la sala · {room.challenge.title}</p>
      </div>
    )
  } else {
    // seat in voting / closed ("open" returned earlier with the editor)
    body = <RoomGallery room={room} skewMs={skewMs} refresh={refresh} />
  }

  return (
    <>
      <div aria-live="polite" role="status" className="sr-only">{live}</div>
      <PageShell className={room.phase !== "lobby" && room.role !== "none" ? "max-w-6xl" : "max-w-3xl"}>
        {banner}
        {body}
      </PageShell>
    </>
  )
}
