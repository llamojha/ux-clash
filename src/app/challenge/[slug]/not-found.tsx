import { getMessages } from "@/lib/i18n/server"
import Link from "next/link"
import { PageShell } from "@/components/page-shell"

export default async function ChallengeNotFound() {
  const t = await getMessages()
  return (
    <PageShell className="text-center">
      <h1 className="text-2xl font-bold">{t.missingChallenge}</h1>
      <p className="text-muted-foreground mt-2">
        {t.unavailable}
      </p>
      <Link
        href="/challenges"
        className="border-border bg-background hover:bg-muted mt-6 inline-flex h-8 items-center justify-center rounded-lg border px-3 text-sm font-medium transition-all"
      >
        {t.allChallenges}
      </Link>
    </PageShell>
  )
}
