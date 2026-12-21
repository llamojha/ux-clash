import { Crown, Medal } from "lucide-react"
import { cn } from "@/lib/utils"

const PODIUM = [
  { label: "Primer puesto", text: "text-amber-700 dark:text-amber-400", ring: "border-amber-400/60 bg-amber-400/10", Icon: Crown },
  { label: "Segundo puesto", text: "text-slate-600 dark:text-slate-300", ring: "border-slate-300/60 bg-slate-300/10", Icon: Medal },
  { label: "Tercer puesto", text: "text-orange-700 dark:text-orange-400", ring: "border-orange-400/60 bg-orange-400/10", Icon: Medal },
] as const

/** Podium styling for ranks 1-3, plain "#n" afterwards. */
export function RankBadge({ rank, className }: { rank: number; className?: string }) {
  const p = PODIUM[rank - 1]
  if (!p) {
    return (
      <span className={cn("text-muted-foreground font-mono text-sm font-bold", className)}>
        #{rank}
      </span>
    )
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-sm font-bold",
        p.ring,
        p.text,
        className,
      )}
    >
      <p.Icon className="size-3.5" aria-hidden="true" />
      <span aria-hidden="true">#{rank}</span>
      <span className="sr-only">{p.label}</span>
    </span>
  )
}

export function isPodium(rank: number) {
  return rank >= 1 && rank <= 3
}
