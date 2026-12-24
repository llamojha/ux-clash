"use client"

import { useLocale } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"
import type { RoomError } from "./types"

export function RoomAlert({ error, creating, code }: { error: RoomError | null; creating?: boolean; code?: string }) {
  const locale = useLocale()
  const t = roomMessages[locale]
  const uncertain = creating && error && ["server", "network", "malformed", "unknown"].includes(error.kind)
  return (
    <div role="alert" className="text-destructive text-sm">
      {error && <>
        {uncertain && error.kind !== "server" && t.errors[error.kind] + " "}
        {uncertain ? t.uncertain : t.errors[error.kind]}
        {error.retryAfter && ` ${t.wait} ${error.retryAfter} ${error.retryAfter === 1 ? t.second : t.seconds}.`}
        {error.kind === "bad_origin" && (
          <a className="ml-2 underline" href="https://ux-clash.amllamojha.com/">{t.official}</a>
        )}
        {error.kind === "no_seat" && code && (
          <a className="ml-2 underline" href={`/clase/${code}`}>{t.rejoin}</a>
        )}
      </>}
    </div>
  )
}
