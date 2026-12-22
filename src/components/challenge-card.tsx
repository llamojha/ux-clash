import { localizeChallenge } from "@/lib/i18n/challenges"
import { getLocale, getMessages } from "@/lib/i18n/server"
import Link from "next/link"
import { ArrowRight, Monitor, MonitorSmartphone, Smartphone } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { CountdownTimer } from "@/components/countdown-timer"
import type { Database } from "@/lib/database.types"

type Challenge = Database["public"]["Tables"]["uxclash_challenges"]["Row"]

export async function ChallengeCard({ challenge }: { challenge: Challenge }) {
  const t = await getMessages()
  const copy = localizeChallenge(challenge, await getLocale())
  const TYPE_LABEL: Record<string, string> = {
    daily: t.daily,
    weekly: t.weekly,
  }

  const VIEWPORT: Record<string, { label: string; Icon: typeof Monitor }> = {
    mobile: { label: t.mobile, Icon: Smartphone },
    desktop: { label: t.desktop, Icon: Monitor },
    both: { label: t.both, Icon: MonitorSmartphone },
  }

  const vp = VIEWPORT[challenge.viewport] ?? VIEWPORT.both
  return (
    <Link
      href={`/challenge/${challenge.slug}`}
      className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <article className="border-border bg-card group-hover:border-accent/60 flex h-full flex-col gap-4 rounded-xl border p-5 transition-all group-hover:shadow-[0_0_20px_rgba(74,222,128,0.12)] group-hover:-translate-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {TYPE_LABEL[challenge.type] ?? challenge.type}
          </Badge>
          <Badge variant="secondary" className="gap-1 text-xs">
            <vp.Icon className="size-3" aria-hidden="true" />
            {vp.label}
          </Badge>
          {challenge.ends_at && (
            <span className="ml-auto">
              <CountdownTimer endsAt={challenge.ends_at} />
            </span>
          )}
        </div>
        <div className="space-y-1.5">
          <h3 className="text-lg leading-snug font-semibold tracking-tight">
            {copy.title}{copy.original && ` (${t.original})`}
          </h3>
          <p className="text-muted-foreground line-clamp-3 text-sm leading-relaxed">
            {copy.scenario}
          </p>
        </div>
        <span className="text-accent mt-auto inline-flex items-center gap-1 pt-1 text-sm font-semibold">
          {t.openCard}
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </article>
    </Link>
  )
}
