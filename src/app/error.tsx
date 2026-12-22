"use client"

import { useMessages } from "@/lib/i18n/provider"
import { useEffect } from "react"
import { PageShell } from "@/components/page-shell"
import { Button } from "@/components/ui/button"

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  const t = useMessages()
  useEffect(() => { console.error(error) }, [error])

  return (
    <PageShell className="flex flex-col items-center justify-center py-24 text-center">
      <h1 className="text-2xl font-bold">{t.error}</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {t.errorDetail}
      </p>
      <Button onClick={reset} className="mt-6" size="sm">
        {t.retry}
      </Button>
    </PageShell>
  )
}
