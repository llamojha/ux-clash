"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { roomsApi } from "./rooms-api"
import { useLocale } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"
import { RoomAlert } from "./room-alert"
import { roomError, type RoomError } from "./types"

export function JoinForm({ code, onJoined }: { code: string; onJoined: () => Promise<unknown> }) {
  const t = roomMessages[useLocale()]
  const [nickname, setNickname] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<RoomError | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const name = nickname.trim()
    if (!name || busy) return
    setBusy(true)
    setError(null)
    try {
      await roomsApi.join(code, name)
      await onJoined()
    } catch (err) {
      const failure = roomError(err)
      setError(failure)
      if (failure.kind.startsWith("nickname") || failure.field === "nickname") document.getElementById("nickname")?.focus()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4" aria-busy={busy}>
      <h1 className="text-2xl font-bold tracking-tight">{t.join}</h1>
      <p className="text-muted-foreground text-sm">
        {t.roomCode}: <span className="text-foreground font-mono font-semibold tracking-widest">{code}</span>
      </p>
      <div className="space-y-1.5">
        <label htmlFor="nickname" className="text-sm font-semibold">{t.nickname}</label>
        <Input
          id="nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={32}
          autoComplete="off"
          autoFocus
          aria-invalid={error?.kind.startsWith("nickname") || error?.field === "nickname"}
          aria-describedby="nick-err"
          className="h-10"
        />
      </div>
      <div id="nick-err" className="text-destructive min-h-5 text-sm">
        <RoomAlert error={error} />
      </div>
      <Button type="submit" size="lg" disabled={busy || !nickname.trim()}>
        {busy ? t.joining : t.enter}
      </Button>
    </form>
  )
}
