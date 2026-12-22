"use client"

import { useSyncExternalStore } from "react"
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/locale"
import { messages } from "@/lib/i18n/public"

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const locale = useSyncExternalStore(
    () => () => {},
    () => resolveLocale(document.cookie.split("; ").find((c) => c.startsWith(LOCALE_COOKIE + "="))?.split("=")[1]),
    () => "es" as const,
  )
  const t = messages[locale]
  return (
    <html lang={locale}>
      <body style={{ background: "#1a1a2e", color: "#f5f5f5", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700 }}>{t.error}</h1>
          <p style={{ marginTop: "0.5rem", fontSize: "0.875rem", opacity: 0.6 }}>
            {t.unexpected}
          </p>
          <button
            onClick={reset}
            style={{ marginTop: "1.5rem", background: "#f5f5f5", color: "#1a1a2e", border: "none", borderRadius: "0.5rem", padding: "0.5rem 1rem", fontSize: "0.875rem", fontWeight: 500, cursor: "pointer" }}
          >
            {t.retry}
          </button>
        </div>
      </body>
    </html>
  )
}
