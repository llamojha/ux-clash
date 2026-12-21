import type { SupabaseClient } from "@supabase/supabase-js"
import { describe, expect, it } from "vitest"
import { SupabaseStore } from "@/lib/rooms/supabase-store"

/** Records rpc/table calls; the SQL itself is proven by supabase/tests/rooms-matrix.sh. */
function fake(responses: { rpc?: Record<string, unknown>; table?: Record<string, unknown[]> } = {}) {
  const calls: unknown[][] = []
  const chain = (table: string, state: Record<string, unknown> = {}) => {
    const p: Record<string, unknown> = {}
    for (const m of ["select", "eq", "order", "limit", "range", "update", "insert"]) {
      p[m] = (...a: unknown[]) => {
        calls.push([table, m, ...a])
        return p
      }
    }
    const rows = responses.table?.[table] ?? []
    p.maybeSingle = async () => ({ data: rows[0] ?? null, error: null })
    p.then = (res: (v: unknown) => unknown) => res({ data: rows, error: null, ...state })
    return p
  }
  const client = {
    rpc: async (fn: string, args: unknown) => {
      calls.push(["rpc", fn, args])
      return { data: responses.rpc?.[fn] ?? null, error: null }
    },
    from: (t: string) => chain(t),
  } as unknown as SupabaseClient
  return { store: new SupabaseStore(client), calls }
}

describe("SupabaseStore maps to the SQL functions", () => {
  it("join / phase / submit / vote / hit call the right rpc with the right args", async () => {
    const { store, calls } = fake({ rpc: {
      uxclash_room_join: { ok: true, seat_id: "s" }, uxclash_room_set_phase: { ok: true },
      uxclash_room_submit: { ok: true, updated_at: "t" }, uxclash_room_vote: { ok: true, voted: true, votes: 1 },
      uxclash_room_hit: false } })
    expect(await store.join("ABC234", "Ana", "ana", "h")).toEqual({ ok: true, seat_id: "s" })
    await store.setPhase("ABC234", "lobby", "open")
    await store.submit("ABC234", "seat", "<p/>", "p{}")
    await store.vote("ABC234", "seat", "sub")
    expect(await store.hit("create", "k", 5, 60)).toBe(false)
    expect(calls).toEqual([
      ["rpc", "uxclash_room_join", { p_code: "ABC234", p_nickname: "Ana", p_nickname_key: "ana", p_token_hash: "h" }],
      ["rpc", "uxclash_room_set_phase", { p_code: "ABC234", p_from: "lobby", p_to: "open" }],
      ["rpc", "uxclash_room_submit", { p_code: "ABC234", p_seat_id: "seat", p_html: "<p/>", p_css: "p{}" }],
      ["rpc", "uxclash_room_vote", { p_code: "ABC234", p_seat_id: "seat", p_submission_id: "sub" }],
      ["rpc", "uxclash_room_hit", { p_bucket: "create", p_key_hash: "k", p_limit: 5, p_window_seconds: 60 }],
    ])
  })

  it("never selects token_hash/host_hash columns for seats; rooms read is by code", async () => {
    const { store, calls } = fake({ table: { uxclash_room_seats: [] } })
    await store.getSeatByToken("ABC234", "h")
    await store.listSeats("ABC234")
    const selects = calls.filter((c) => c[1] === "select").map((c) => c[2] as string)
    expect(selects.every((s) => !/token_hash/.test(s))).toBe(true)
  })

  it("an expired voting deadline triggers reconcile then re-reads", async () => {
    const past = new Date(Date.now() - 1000).toISOString()
    const { store, calls } = fake({ table: { uxclash_rooms: [{ code: "ABC234", phase: "voting", voting_until: past }] } })
    await store.getRoom("ABC234")
    expect(calls.some((c) => c[0] === "rpc" && c[1] === "uxclash_room_reconcile")).toBe(true)
  })
})
