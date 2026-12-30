"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { localeCookie, resolveLocale } from "@/lib/i18n/locale"
import { useLocale, useMessages } from "@/lib/i18n/provider"

export function LanguageSelector() {
  const router = useRouter()
  const locale = useLocale()
  const t = useMessages()
  const [pending, startTransition] = useTransition()

  return (
    <select
      className="bg-background border-input h-9 rounded-lg border px-2 text-sm focus-visible:ring-2 focus-visible:ring-accent"
      aria-label={t.language}
      aria-busy={pending}
      value={locale}
      onChange={(event) => {
        const next = resolveLocale(event.currentTarget.value)
        document.cookie = localeCookie(next, location.protocol)
        startTransition(() => router.refresh())
      }}
    >
      <option lang="en" value="en">English</option>
      <option lang="es" value="es">Español</option>
    </select>
  )
}
