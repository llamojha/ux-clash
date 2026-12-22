import { getMessages } from "@/lib/i18n/server"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageShell } from "@/components/page-shell"

export default async function NotFound() {
  const t = await getMessages()
  return (
    <PageShell className="py-24 text-center">
      <h1 className="text-2xl font-bold">{t.notFound}</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {t.missing}
      </p>
      <Link
        href="/"
        className="text-accent mt-6 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t.goHome}
      </Link>
    </PageShell>
  )
}
