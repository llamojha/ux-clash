import type { Metadata } from "next"
import { PageShell } from "@/components/page-shell"
import { HostForm, type HostChallenge } from "@/components/rooms/host-form"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Crear clase", robots: { index: false } }

export default async function NewClassPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("uxclash_challenges")
    .select("slug, title, scenario, objective, constraints, viewport, template_html, template_css")
    .eq("active", true)
    .order("starts_at", { ascending: false, nullsFirst: false })

  return (
    <PageShell className="max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight">Crear clase</h1>
      <p className="text-muted-foreground mt-1 mb-6 text-sm">
        Elige un reto y comparte el código con tus alumnos. Todos diseñan lo mismo, a la vez.
      </p>
      <HostForm challenges={(data ?? []) as HostChallenge[]} />
    </PageShell>
  )
}
