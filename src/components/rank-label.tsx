"use client"

import { useMessages } from "@/lib/i18n/provider"

export function RankLabel({ rank }: { rank: number }) {
  const t = useMessages()
  return [t.gold, t.silver, t.bronze][rank - 1]
}
