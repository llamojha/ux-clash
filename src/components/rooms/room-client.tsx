"use client"

import Link from "next/link"
import { useLocale, useMessages } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"
import { localizeChallenge } from "@/lib/i18n/challenges"
import { Button } from "@/components/ui/button"
import { PageShell } from "@/components/page-shell"
import { HostPanel } from "./host-panel"
import { JoinForm } from "./join-form"
import { RoomEditor } from "./room-editor"
import { RoomGallery } from "./room-gallery"
import { useRoom } from "./use-room"
import { RoomAlert } from "./room-alert"

function Note({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {text && <p className="text-muted-foreground mt-2 text-sm">{text}</p>}
    </div>
  )
}

export function RoomClient({ code }: { code: string }) {
  const { room, error, loading, skewMs, refresh } = useRoom(code)
  const locale = useLocale()
  const t = roomMessages[locale]
  const labels = useMessages()
  const terminal = error && ["disabled", "expired", "not_found"].includes(error.kind)
  const banner = error && (
    <div className="p-3 text-center">
      <RoomAlert error={error} code={code} />
      {terminal ? <Link href="/">{labels.goHome}</Link> : <Button onClick={refresh}>{labels.retry}</Button>}
    </div>
  )
  if (!room) {
    if (loading) {
      return (
        <PageShell className="max-w-md py-16 text-center" >
          <p role="status" className="text-muted-foreground text-sm">{t.loading}</p>
        </PageShell>
      )
    }
    return <PageShell className="max-w-md">{banner}</PageShell>
  }

  const copy = localizeChallenge(room.challenge, locale)
  const title = <>{copy.title} {copy.original && <small>({labels.original})</small>}</>
  if (room.role === "seat" && room.phase === "open") {
    return (
      <>
        <div aria-live="polite" role="status" className="sr-only">{t[room.phase]}</div>
        {banner && <div className="px-4 pt-2">{banner}</div>}
        <RoomEditor room={room} skewMs={skewMs} blocked={!!error} />
      </>
    )
  }

  let body: React.ReactNode
  if (room.role === "host") {
    body = (
      <>
        <h1 className="mb-6 text-2xl font-bold tracking-tight">{title}</h1>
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
        <Note title={t.closed} text={t.late} />
      ) : room.phase === "voting" ? (
        <Note title={t.voting} text={t.late} />
      ) : room.locked ? (
        <Note title={t.errors.locked} />
      ) : (
        <JoinForm code={room.code} onJoined={refresh} />
      )
  } else if (room.phase === "lobby") { // role seat
    body = (
      <div className="mx-auto max-w-md space-y-3 py-10 text-center">
        <h1 className="text-2xl font-bold tracking-tight">{t.waiting}</h1>
        <p className="text-muted-foreground text-sm">
          {t.as} <strong className="text-foreground">{room.me?.nickname}</strong>. {t.soon}
        </p>
        <p className="text-muted-foreground text-sm">{room.seat_count} {t.inside} · {title}</p>
      </div>
    )
  } else {
    // seat in voting / closed ("open" returned earlier with the editor)
    body = <RoomGallery room={room} skewMs={skewMs} refresh={refresh} blocked={!!error} />
  }

  return (
    <>
      <div aria-live="polite" role="status" className="sr-only">{t[room.phase]}</div>
      <PageShell className={room.phase !== "lobby" && room.role !== "none" ? "max-w-6xl" : "max-w-3xl"}>
        {banner}
        {body}
      </PageShell>
    </>
  )
}
