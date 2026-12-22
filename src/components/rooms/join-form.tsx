"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { roomsApi } from "./rooms-api"
import { ERROR_COPY, errorKind, type RoomErrorKind } from "./types"

export function JoinForm({ code, onJoined }: { code: string; onJoined: () => Promise<void> }) {
  const [nickname, setNickname] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<RoomErrorKind | null>(null)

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
      setError(errorKind(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4" aria-busy={busy}>
      <h1 className="text-2xl font-bold tracking-tight">Únete a la clase</h1>
      <p className="text-muted-foreground text-sm">
        Código de la clase: <span className="text-foreground font-mono font-semibold tracking-widest">{code}</span>
      </p>
      <div className="space-y-1.5">
        <label htmlFor="nickname" className="text-sm font-semibold">Tu apodo</label>
        <Input
          id="nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={32}
          autoComplete="off"
          autoFocus
          aria-invalid={error === "nickname_taken" || error === "nickname_invalid"}
          aria-describedby="nick-err"
          className="h-10"
        />
      </div>
      <div id="nick-err" role="alert" className="text-destructive min-h-5 text-sm">
        {error ? ERROR_COPY[error] : null}
      </div>
      <Button type="submit" size="lg" disabled={busy || !nickname.trim()}>
        {busy ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  )
}
