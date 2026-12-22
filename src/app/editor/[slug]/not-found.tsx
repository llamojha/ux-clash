import { getMessages } from "@/lib/i18n/server"
import Link from "next/link"
import { PageShell } from "@/components/page-shell"

export default async function NotFound() {
  const t = await getMessages()
  return (
    <PageShell className="max-w-lg text-center">
      <h1 className="text-2xl font-bold">{t.missingChallenge}</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {t.unavailable}
      </p>
      <Link
        href="/challenges"
        className="text-accent mt-4 inline-block text-sm hover:underline"
      >
        {t.backChallenges}
      </Link>
    </PageShell>
  )
}
