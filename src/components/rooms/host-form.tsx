"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { roomsApi } from "./rooms-api"
import { ERROR_COPY, errorKind, type RoomErrorKind } from "./types"

export interface HostChallenge {
  slug: string
  title: string
  scenario: string
  objective: string
  constraints: string | null
  viewport: "mobile" | "desktop" | "both"
  template_html: string | null
  template_css: string | null
}

const VIEW: Record<HostChallenge["viewport"], string> = { mobile: "Móvil", desktop: "Escritorio", both: "Ambos" }
const selectCls =
  "border-input bg-background focus-visible:ring-ring/50 focus-visible:border-ring h-9 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3 dark:bg-input/30"

export function HostForm({ challenges }: { challenges: HostChallenge[] }) {
  const router = useRouter()
  const [slug, setSlug] = useState(challenges[0]?.slug ?? "")
  const [minutes, setMinutes] = useState(30)
  const [votingMinutes, setVotingMinutes] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<RoomErrorKind | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const c = challenges.find((x) => x.slug === slug)
    if (busy || !c) return
    setBusy(true)
    setError(null)
    try {
      const { code } = await roomsApi.create({
        challenge: {
          title: c.title,
          scenario: c.scenario,
          objective: c.objective,
          constraints: c.constraints ?? "",
          viewport: c.viewport,
          template_html: c.template_html ?? "",
          template_css: c.template_css ?? "",
          source_slug: c.slug,
        },
        duration_seconds: minutes * 60,
        voting_seconds: votingMinutes * 60,
      })
      router.push(`/clase/${code}`)
    } catch (err) {
      setError(errorKind(err))
      setBusy(false)
    }
  }

  if (!challenges.length) {
    return <p className="text-muted-foreground text-sm">No hay retos disponibles para crear una clase.</p>
  }

  return (
    <form onSubmit={submit} className="space-y-6" aria-busy={busy}>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Reto de la clase</legend>
        <div className="grid gap-2">
          {challenges.map((c) => (
            <label
              key={c.slug}
              className="border-border has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:ring-ring flex cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:ring-2"
            >
              <input
                type="radio"
                name="challenge"
                value={c.slug}
                checked={slug === c.slug}
                onChange={() => setSlug(c.slug)}
                className="accent-[var(--accent)] mt-1"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">
                  {c.title} <span className="text-muted-foreground text-xs font-normal">· {VIEW[c.viewport]}</span>
                </span>
                <span className="text-muted-foreground line-clamp-2 text-xs">{c.scenario}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="dur" className="text-sm font-semibold">Duración del diseño</label>
          <select id="dur" className={selectCls} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[15, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutos</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="vot" className="text-sm font-semibold">Duración de la votación</label>
          <select id="vot" className={selectCls} value={votingMinutes} onChange={(e) => setVotingMinutes(Number(e.target.value))}>
            {[5, 10, 15].map((m) => <option key={m} value={m}>{m} minutos</option>)}
          </select>
        </div>
      </div>

      <p className="text-muted-foreground text-xs">Hasta 40 alumnos. Sin cuentas: entran con un código y un apodo. La clase caduca a las 24 horas.</p>

      <div role="alert" className="min-h-5 text-sm text-destructive">{error ? ERROR_COPY[error] : null}</div>

      <Button type="submit" size="lg" disabled={busy}>{busy ? "Creando…" : "Crear clase"}</Button>
    </form>
  )
}
