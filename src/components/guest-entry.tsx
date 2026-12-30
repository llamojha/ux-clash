"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useMessages } from "@/lib/i18n/provider"
import { guestCode } from "@/lib/i18n/public"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function GuestEntry() {
  const t = useMessages()
  const router = useRouter()
  const [invalid, setInvalid] = useState(false)
  return (
    <section className="bg-card mx-auto mt-8 max-w-xl rounded-xl border p-5">
      <h2 className="font-semibold">{t.guest}</h2>
      <form className="mt-4 flex flex-wrap items-center justify-center gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const input = event.currentTarget.elements.namedItem("room") as HTMLInputElement
          const code = guestCode(input.value, location.origin)
          if (code) router.push(`/clase/${code}`)
          else {
            setInvalid(true)
            input.focus()
          }
        }}
      >
        <Link href="/clase/new" className="text-accent rounded font-medium underline underline-offset-4 focus-visible:ring-2">{t.create}</Link>
        <Input name="room" className="min-w-48 flex-1" aria-label={t.room} placeholder={t.room}
          aria-invalid={invalid} aria-describedby={invalid ? "room-error" : undefined}
          onChange={() => setInvalid(false)} />
        <Button type="submit">{t.join}</Button>
      </form>
      {invalid && <p role="alert" id="room-error" className="text-destructive mt-2 text-sm">{t.invalid}</p>}
    </section>
  )
}
