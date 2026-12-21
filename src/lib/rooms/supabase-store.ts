import type { SupabaseClient } from "@supabase/supabase-js"
import type {
  NewRoom, Phase, Room, RoomStore, Seat, StoreResult, SubmissionRow, VoteRow,
} from "./types"

const PAGE = 1000 // PostgREST default max-rows

function must<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`supabase: ${res.error.message}`)
  return res.data
}

/** Rules are enforced atomically by the SQL functions; this class only maps calls. */
export class SupabaseStore implements RoomStore {
  constructor(private db: SupabaseClient) {}

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    return must(await this.db.rpc(fn, args)) as T
  }

  async createRoom(n: NewRoom) {
    const { error } = await this.db.from("uxclash_rooms").insert(n)
    if (!error) return true
    if (error.code === "23505") return false
    throw new Error(`supabase: ${error.message}`)
  }

  async getRoom(code: string) {
    const read = async () =>
      must(await this.db.from("uxclash_rooms").select("*").eq("code", code).maybeSingle()) as Room | null
    let r = await read()
    if (r && r.phase === "voting" && r.voting_until && Date.parse(r.voting_until) <= Date.now()) {
      await this.rpc("uxclash_room_reconcile", { p_code: code })
      r = await read()
    }
    return r
  }

  async setLocked(code: string, locked: boolean) {
    must(await this.db.from("uxclash_rooms").update({ locked }).eq("code", code))
  }

  async getSeatByToken(code: string, tokenHash: string) {
    return must(
      await this.db
        .from("uxclash_room_seats")
        .select("id, room_code, nickname, created_at")
        .eq("room_code", code)
        .eq("token_hash", tokenHash)
        .maybeSingle(),
    ) as Seat | null
  }

  async listSeats(code: string) {
    return must(
      await this.db
        .from("uxclash_room_seats")
        .select("id, room_code, nickname, created_at")
        .eq("room_code", code)
        .order("created_at", { ascending: true })
        .limit(PAGE),
    ) as Seat[]
  }

  join(code: string, nickname: string, key: string, tokenHash: string) {
    return this.rpc<StoreResult<{ seat_id: string }>>("uxclash_room_join", {
      p_code: code, p_nickname: nickname, p_nickname_key: key, p_token_hash: tokenHash,
    })
  }

  setPhase(code: string, from: Phase, to: Phase) {
    return this.rpc<StoreResult>("uxclash_room_set_phase", { p_code: code, p_from: from, p_to: to })
  }

  submit(code: string, seatId: string, html: string, css: string) {
    return this.rpc<StoreResult<{ updated_at: string }>>("uxclash_room_submit", {
      p_code: code, p_seat_id: seatId, p_html: html, p_css: css,
    })
  }

  vote(code: string, seatId: string, submissionId: string) {
    return this.rpc<StoreResult<{ voted: boolean; votes: number }>>("uxclash_room_vote", {
      p_code: code, p_seat_id: seatId, p_submission_id: submissionId,
    })
  }

  async listSubmissions(code: string, withContent: boolean) {
    const cols = withContent ? "id, seat_id, created_at, updated_at, html, css" : "id, seat_id, created_at, updated_at"
    return must(
      await this.db.from("uxclash_room_submissions").select(cols).eq("room_code", code)
        .order("created_at", { ascending: true }).limit(PAGE),
    ) as unknown as SubmissionRow[]
  }

  async getSubmission(code: string, seatId: string) {
    return must(
      await this.db.from("uxclash_room_submissions").select("id, seat_id, created_at, updated_at, html, css")
        .eq("room_code", code).eq("seat_id", seatId).maybeSingle(),
    ) as SubmissionRow | null
  }

  async listVotes(code: string) {
    const out: VoteRow[] = []
    for (let from = 0; ; from += PAGE) {
      const page = must(
        await this.db.from("uxclash_room_votes").select("submission_id, seat_id")
          .eq("room_code", code).order("created_at", { ascending: true }).range(from, from + PAGE - 1),
      ) as VoteRow[]
      out.push(...page)
      if (page.length < PAGE) return out
    }
  }

  async hit(bucket: string, keyHash: string, limit: number, windowSeconds: number) {
    return this.rpc<boolean>("uxclash_room_hit", {
      p_bucket: bucket, p_key_hash: keyHash, p_limit: limit, p_window_seconds: windowSeconds,
    })
  }
}
