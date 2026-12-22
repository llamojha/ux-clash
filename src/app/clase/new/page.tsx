import { getLocale, getMessages } from "@/lib/i18n/server"
import { roomMessages } from "@/lib/i18n/rooms"
import type { Metadata } from "next"
import { PageShell } from "@/components/page-shell"
import { HostForm, type HostChallenge } from "@/components/rooms/host-form"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).create, robots: { index: false } }
}

async function loadChallenges(): Promise<HostChallenge[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("uxclash_challenges")
      .select("slug, title, scenario, objective, constraints, viewport, template_html, template_css")
      .eq("active", true)
      .order("starts_at", { ascending: false, nullsFirst: false })
    return error ? null : data
  } catch {
    return null
  }
}

export default async function NewClassPage() {
  const t = roomMessages[await getLocale()]
  const labels = await getMessages()
  const challenges = await loadChallenges()
  return (
    <PageShell className="max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight">{labels.create}</h1>
      <p className="text-muted-foreground mt-1 mb-6 text-sm">
        {t.intro}
      </p>
      {challenges === null ? (
        <form action="/clase/new">
          <p role="alert">{t.query}</p>
          <button type="submit" className="underline">{labels.retry}</button>
        </form>
      ) : <HostForm challenges={challenges} />}
    </PageShell>
  )
}
