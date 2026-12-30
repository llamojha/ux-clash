"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { roomsApi } from "./rooms-api"
import { useLocale, useMessages } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"
import { localizeChallenge } from "@/lib/i18n/challenges"
import { RoomAlert } from "./room-alert"
import { roomError, type RoomError } from "./types"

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

const selectCls =
  "border-input bg-background focus-visible:ring-ring/50 focus-visible:border-ring h-9 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3 dark:bg-input/30"

export function HostForm({ challenges }: { challenges: HostChallenge[] }) {
  const locale = useLocale()
  const t = roomMessages[locale]
  const labels = useMessages()
  const router = useRouter()
  const [slug, setSlug] = useState(challenges[0]?.slug ?? "")
  const [minutes, setMinutes] = useState(30)
  const [votingMinutes, setVotingMinutes] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<RoomError | null>(null)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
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
      const failure = roomError(err)
      setError(failure)
      const target = failure.field === "duration_seconds" ? "#dur" : failure.field === "voting_seconds" ? "#vot"
        : failure.field?.startsWith("challenge") ? "input:checked" : null
      if (target) form.querySelector<HTMLElement>(target)?.focus()
      setBusy(false)
    }
  }

  if (!challenges.length) {
    return <p className="text-muted-foreground text-sm">{t.empty}</p>
  }

  return (
    <form onSubmit={submit} className="space-y-6" aria-busy={busy}>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">{t.choose}</legend>
        <div className="grid gap-2">
          {challenges.map((c) => {
            const copy = localizeChallenge(c, locale)
            return (
              <label
                key={c.slug}
                className="border-border has-[:checked]:border-accent has-[:checked]:bg-accent/10 has-[:focus-visible]:ring-ring flex cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:ring-2"
              >
                <input
                  type="radio"
                  name="challenge"
                  value={c.slug}
                  checked={slug === c.slug}
                  aria-describedby="creation-error"
                  onChange={() => setSlug(c.slug)}
                  className="accent-[var(--accent)] mt-1"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">
                    {copy.title} {copy.original && <small>({labels.original})</small>} <span className="text-muted-foreground text-xs font-normal">· {labels[c.viewport]}</span>
                  </span>
                  <span className="text-muted-foreground line-clamp-2 text-xs">{copy.scenario}</span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="dur" className="text-sm font-semibold">{t.design}</label>
          <select id="dur" aria-invalid={error?.field === "duration_seconds"} aria-describedby="creation-error" className={selectCls} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[15, 30, 45, 60].map((m) => <option key={m} value={m}>{m} {t.minutes}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="vot" className="text-sm font-semibold">{t.voteTime}</label>
          <select id="vot" aria-invalid={error?.field === "voting_seconds"} aria-describedby="creation-error" className={selectCls} value={votingMinutes} onChange={(e) => setVotingMinutes(Number(e.target.value))}>
            {[5, 10, 15].map((m) => <option key={m} value={m}>{m} {t.minutes}</option>)}
          </select>
        </div>
      </div>

      <p className="text-muted-foreground text-xs">{t.help}</p>

      <div id="creation-error"><RoomAlert error={error} creating /></div>

      <Button type="submit" size="lg" disabled={busy || !challenges.some(c => c.slug === slug)}>{busy ? t.creating : labels.create}</Button>
    </form>
  )
}
