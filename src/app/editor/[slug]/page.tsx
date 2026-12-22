import { getLocale, getMessages } from "@/lib/i18n/server"
import { cache } from "react"
import { localizeChallenge } from "@/lib/i18n/challenges"
import { notFound } from "next/navigation"
import { EditorArena } from "@/components/editor-arena"
import { createClient } from "@/lib/supabase/server"
import type { Database } from "@/lib/database.types"

type Challenge = Database["public"]["Tables"]["uxclash_challenges"]["Row"]

export const dynamic = "force-dynamic"

const getChallenge = cache(async (slug: string) => {
  const supabase = await createClient()
  const { data } = await supabase
    .from("uxclash_challenges")
    .select("*")
    .eq("slug", slug)
    .single()

  const challenge = data as Challenge | null
  if (!challenge) notFound()

  return challenge
})

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const challenge = await getChallenge((await params).slug)
  const copy = localizeChallenge(challenge, await getLocale())
  return { title: `${(await getMessages()).edit} — ${copy.title}`, description: copy.scenario }
}

export default async function EditorPage({ params }: Props) {
  const challenge = await getChallenge((await params).slug)
  return <EditorArena challenge={challenge} />
}
