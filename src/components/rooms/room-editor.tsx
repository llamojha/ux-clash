"use client"

import { EditorArena } from "@/components/editor-arena"
import type { Database } from "@/lib/database.types"
import type { RoomView } from "./types"

type Challenge = Database["public"]["Tables"]["uxclash_challenges"]["Row"]

// "desktop" | "mobile" | "both" or a size like "390x844".
function viewportOf(v: string): Challenge["viewport"] {
  if (v === "mobile" || v === "desktop" || v === "both") return v
  const w = Number(v.split("x")[0])
  return Number.isFinite(w) && w > 0 && w < 600 ? "mobile" : "desktop"
}

/** The editor for a seated player while the room is open. Deadline = server submit_until. */
export function RoomEditor({ room, skewMs, blocked }: { room: RoomView; skewMs: number; blocked?: boolean }) {
  const c = room.challenge
  const endsAt = room.submit_until ? new Date(Date.parse(room.submit_until) - skewMs).toISOString() : null
  const challenge: Challenge = {
    id: room.code,
    slug: `room-${room.code}`,
    title: c.title,
    scenario: c.scenario,
    objective: c.objective,
    constraints: c.constraints || null,
    viewport: viewportOf(c.viewport),
    type: "daily",
    template_html: c.template_html,
    template_css: c.template_css,
    active: true,
    starts_at: room.starts_at,
    ends_at: endsAt,
    created_at: room.starts_at ?? room.now,
  }
  const initial = room.my_submission ? { html: room.my_submission.html, css: room.my_submission.css } : null
  return <EditorArena challenge={challenge} room={{ code: room.code, initial, snapshot: c, blocked }} />
}
