"use client"

import { useEffect, useRef, useState } from "react"
import { RefreshCw, ThumbsUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RankBadge, isPodium } from "@/components/rank-badge"
import { SubmissionPreview } from "@/components/submission-preview"
import { CountdownTimer } from "@/components/countdown-timer"
import { cn } from "@/lib/utils"
import { roomsApi } from "./rooms-api"
import { useGallery } from "./use-gallery"
import { useLocale } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"
import { RoomAlert } from "./room-alert"
import { roomError, type RoomError, type RoomSubmission, type RoomSubmissionMeta, type RoomView } from "./types"

type Merged = RoomSubmission & { votes: number | null }

function viewportOf(v: string) {
  if (v === "mobile" || v === "desktop") return v
  const w = Number(v.split("x")[0])
  return w > 0 && w < 600 ? "mobile" : "desktop"
}

function Card({ s, viewport, rank, vote, className, showVotes }: { s: Merged; viewport: string; rank?: number; className?: string; showVotes?: boolean; vote?: { busy: boolean; onVote: () => void; open: boolean } }) {
  const t = roomMessages[useLocale()]
  return (
    <li className={cn("border-border overflow-hidden rounded-lg border", rank && isPodium(rank) && "border-accent/40", className)}>
      <SubmissionPreview html={s.html} css={s.css} viewport={viewport} />
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="flex min-w-0 items-center gap-2">
          {rank ? <RankBadge rank={rank} /> : null}
          <span className="truncate text-sm font-medium">{s.nickname}</span>
          {s.mine && <span className="bg-muted rounded px-1.5 py-0.5 text-xs">{t.mine}</span>}
        </div>
        {showVotes && s.votes != null && (
          <span className="text-muted-foreground shrink-0 text-xs">{s.votes} {s.votes === 1 ? t.vote : t.votes}</span>
        )}
        {vote && !s.mine && (
          <Button
            size="sm"
            variant={s.voted ? "default" : "outline"}
            aria-pressed={s.voted}
            disabled={vote.busy || !vote.open}
            onClick={vote.onVote}
            aria-label={`${s.voted ? t.remove : t.for} ${s.nickname}`}
          >
            <ThumbsUp /> {s.voted ? t.voted : t.cast}
          </Button>
        )}
      </div>
    </li>
  )
}

/** Gallery for voting (seats), live results (host) and the final ranking (closed). */
export function RoomGallery({
  room, skewMs, refresh, blocked,
}: { room: RoomView; skewMs: number; refresh: () => Promise<boolean>; blocked?: boolean }) {
  const t = roomMessages[useLocale()]
  const [voteError, setVoteError] = useState<RoomError | null>(null)
  const isSeat = room.role === "seat"
  const { items, error, reload } = useGallery(room, room.phase !== "lobby" && (room.role === "host" || room.phase === "voting" || room.phase === "closed"))
  const [override, setOverride] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [live, setLive] = useState<{ voted: boolean; nickname: string } | null>(null)
  // Confirmed votes whose follow-up read failed: kept until a newer poll arrives.
  const held = useRef(new Set<string>())
  useEffect(() => {
    if (!held.current.size) return
    const ids = [...held.current]
    held.current.clear()
    setOverride((o) => Object.fromEntries(Object.entries(o).filter(([id]) => !ids.includes(id))))
  }, [room])
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (room.phase !== "voting") return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [room.phase])
  const deadline = Date.parse(room.voting_until ?? "") - skewMs
  const votingOpen = room.phase === "voting" && deadline > now

  const meta = new Map<string, RoomSubmissionMeta>(room.submissions.map((m) => [m.id, m]))
  const merged: Merged[] = (items ?? []).map((g) => {
    const m = meta.get(g.id)
    return { ...g, ...(m ?? {}), voted: override[g.id] ?? m?.voted ?? g.voted, votes: m ? m.votes : g.votes }
  })
  const closed = room.phase === "closed"
  const list = closed ? [...merged].sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9)) : merged
  const vp = viewportOf(room.challenge.viewport)

  async function onVote(s: Merged) {
    if (busy || blocked || !votingOpen || deadline <= Date.now()) return
    setVoteError(null)
    setBusy(s.id)
    setOverride((o) => ({ ...o, [s.id]: !s.voted }))
    let keep = false
    try {
      const r = await roomsApi.vote(room.code, s.id)
      setOverride((o) => ({ ...o, [s.id]: r.voted }))
      setLive({ voted: r.voted, nickname: s.nickname })
      keep = true
      if (await refresh()) keep = false
      else held.current.add(s.id)
    } catch (e) {
      setVoteError(roomError(e))
    } finally {
      if (!keep) setOverride((o) => {
        const { [s.id]: _drop, ...rest } = o
        void _drop
        return rest
      })
      setBusy(null)
    }
  }

  const heading = closed ? t.rank : isSeat ? t.pick : t.received
  const top = closed ? list.filter((s) => s.rank != null && s.rank <= 3) : []
  // Podium: stacked 1-2-3 on mobile, 2nd | 1st | 3rd side by side from md up.
  const podiumOrder = ["md:order-2", "md:order-1", "md:order-3"]

  return (
    <section aria-labelledby="gal-h" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="gal-h" className="text-lg font-bold tracking-tight">{heading}</h2>
        {isSeat && room.phase === "voting" && room.voting_until && (
          <CountdownTimer key={room.voting_until} endsAt={new Date(Date.parse(room.voting_until) - skewMs).toISOString()} />
        )}
        {!closed && !votingOpen && room.phase === "voting" && <span className="text-destructive text-sm">{t.over}</span>}
        {room.role === "host" && !closed && (
          <Button size="sm" variant="ghost" className="ml-auto" onClick={reload}><RefreshCw /> {t.refresh}</Button>
        )}
      </div>
      {isSeat && room.phase === "voting" && (
        <p className="text-muted-foreground text-sm">{t.rules}</p>
      )}
      <div role="status" aria-live="polite" className="sr-only">{live && `${live.voted ? t.added : t.removed} ${live.nickname}`}</div>
      <RoomAlert error={voteError ?? error} code={room.code} />
      {(error || voteError) && (isSeat || closed) && <Button onClick={() => { setVoteError(null); reload() }}>{t.refresh}</Button>}
      {items === null && !error && <p role="status" className="text-muted-foreground text-sm">{t.loadingDesigns}</p>}
      {items !== null && list.length === 0 && (
        <p className="text-muted-foreground text-sm">{closed ? t.noDesigns : t.notYet}</p>
      )}

      {top.length > 0 && (
        <ol aria-label={t.podium} className="grid items-end gap-4 md:grid-cols-3">
          {top.map((s, i) => (
            <Card key={s.id} s={s} viewport={vp} showVotes rank={s.rank ?? undefined} className={top.length === 3 ? podiumOrder[i] : undefined} />
          ))}
        </ol>
      )}

      <ul aria-label={heading} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(closed ? list.filter((s) => !top.includes(s)) : list).map((s) => (
          <Card
            key={s.id}
            s={s}
            viewport={vp}
            showVotes={closed || (!isSeat && room.phase === "voting")}
            rank={closed ? s.rank ?? undefined : undefined}
            vote={isSeat && room.phase === "voting" ? { busy: busy === s.id, onVote: () => onVote(s), open: votingOpen && !blocked } : undefined}
          />
        ))}
      </ul>
    </section>
  )
}
