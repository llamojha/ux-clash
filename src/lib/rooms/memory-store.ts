import { randomUUID } from "node:crypto"
import type {
  NewRoom, Phase, Room, RoomStore, Seat, StoreResult, SubmissionRow, VoteRow,
} from "./types"

interface Sub extends SubmissionRow {
  room_code: string
  html: string
  css: string
}
interface SeatRec extends Seat {
  key: string
  token_hash: string
}

/** Local dev / tests only. Mirrors the SQL functions in supabase/migrations/202612220001_uxclash_rooms.sql. */
export class MemoryStore implements RoomStore {
  private rooms = new Map<string, Room>()
  private seats: SeatRec[] = []
  private subs: Sub[] = []
  private votes: (VoteRow & { room_code: string })[] = []
  private hits: { bucket: string; key: string; at: number }[] = []

  constructor(private now: () => number = () => Date.now()) {}

  private iso(ms = this.now()) {
    return new Date(ms).toISOString()
  }

  private reconcile(r: Room) {
    if (r.phase === "voting" && r.voting_until && Date.parse(r.voting_until) <= this.now()) r.phase = "closed"
  }

  async createRoom(n: NewRoom) {
    if (this.rooms.has(n.code)) return false
    const t = this.now()
    this.rooms.set(n.code, {
      ...n, phase: "lobby", locked: false, max_seats: 40, starts_at: null, submit_until: null,
      voting_until: null, expires_at: this.iso(t + 24 * 3600_000), created_at: this.iso(t),
    })
    return true
  }

  async getRoom(code: string) {
    const r = this.rooms.get(code)
    if (!r) return null
    this.reconcile(r)
    return structuredClone(r)
  }

  async setLocked(code: string, locked: boolean) {
    const r = this.rooms.get(code)
    if (r) r.locked = locked
  }

  async getSeatByToken(code: string, tokenHash: string) {
    const s = this.seats.find((x) => x.room_code === code && x.token_hash === tokenHash)
    return s ? this.pub(s) : null
  }

  private pub(s: SeatRec): Seat {
    return { id: s.id, room_code: s.room_code, nickname: s.nickname, created_at: s.created_at }
  }

  async listSeats(code: string) {
    return this.seats.filter((s) => s.room_code === code).map((s) => this.pub(s))
  }

  /** Common guard: returns the room or an error result. */
  private live(code: string): Room | { ok: false; error: string } {
    const r = this.rooms.get(code)
    if (!r) return { ok: false, error: "room_not_found" }
    if (Date.parse(r.expires_at) <= this.now()) return { ok: false, error: "room_expired" }
    this.reconcile(r)
    return r
  }

  async join(code: string, nickname: string, key: string, tokenHash: string): Promise<StoreResult<{ seat_id: string }>> {
    const r = this.live(code)
    if ("ok" in r) return r
    if (r.phase !== "lobby" && r.phase !== "open") return { ok: false, error: "bad_phase" }
    if (r.locked) return { ok: false, error: "room_locked" }
    const inRoom = this.seats.filter((s) => s.room_code === code)
    if (inRoom.length >= r.max_seats) return { ok: false, error: "room_full" }
    if (inRoom.some((s) => s.key === key) || this.seats.some((s) => s.token_hash === tokenHash)) {
      return { ok: false, error: "nickname_taken" }
    }
    const id = randomUUID()
    this.seats.push({ id, room_code: code, nickname, key, token_hash: tokenHash, created_at: this.iso() })
    return { ok: true, seat_id: id }
  }

  async setPhase(code: string, from: Phase, to: Phase): Promise<StoreResult> {
    const r = this.live(code)
    if ("ok" in r) return r
    if (r.phase !== from) return { ok: false, error: "bad_phase" }
    const t = this.now()
    if (from === "lobby" && to === "open") {
      r.phase = "open"
      r.starts_at = this.iso(t)
      r.submit_until = this.iso(t + r.duration_seconds * 1000)
    } else if (from === "open" && to === "voting") {
      r.phase = "voting"
      r.voting_until = this.iso(t + r.voting_seconds * 1000)
    } else if ((from === "open" || from === "voting") && to === "closed") {
      r.phase = "closed"
    } else return { ok: false, error: "bad_phase" }
    return { ok: true }
  }

  async submit(code: string, seatId: string, html: string, css: string): Promise<StoreResult<{ updated_at: string }>> {
    const r = this.live(code)
    if ("ok" in r) return r
    if (r.phase !== "open") return { ok: false, error: "bad_phase" }
    if (r.submit_until && Date.parse(r.submit_until) <= this.now()) return { ok: false, error: "time_up" }
    if (!this.seats.some((s) => s.id === seatId && s.room_code === code)) return { ok: false, error: "no_seat" }
    const ts = this.iso()
    const cur = this.subs.find((s) => s.room_code === code && s.seat_id === seatId)
    if (cur) Object.assign(cur, { html, css, updated_at: ts })
    else this.subs.push({ id: randomUUID(), room_code: code, seat_id: seatId, html, css, created_at: ts, updated_at: ts })
    return { ok: true, updated_at: ts }
  }

  async vote(code: string, seatId: string, submissionId: string): Promise<StoreResult<{ voted: boolean; votes: number }>> {
    const r = this.live(code)
    if ("ok" in r) return r
    if (r.phase !== "voting") return { ok: false, error: "bad_phase" }
    if (!this.seats.some((s) => s.id === seatId && s.room_code === code)) return { ok: false, error: "no_seat" }
    const sub = this.subs.find((s) => s.id === submissionId && s.room_code === code)
    if (!sub) return { ok: false, error: "no_submission" }
    if (sub.seat_id === seatId) return { ok: false, error: "own_submission" }
    const i = this.votes.findIndex((v) => v.submission_id === submissionId && v.seat_id === seatId)
    if (i >= 0) this.votes.splice(i, 1)
    else this.votes.push({ room_code: code, submission_id: submissionId, seat_id: seatId })
    return { ok: true, voted: i < 0, votes: this.votes.filter((v) => v.submission_id === submissionId).length }
  }

  async listSubmissions(code: string, withContent: boolean) {
    return this.subs
      .filter((s) => s.room_code === code)
      .map(({ id, seat_id, created_at, updated_at, html, css }) =>
        withContent ? { id, seat_id, created_at, updated_at, html, css } : { id, seat_id, created_at, updated_at },
      )
  }

  async getSubmission(code: string, seatId: string) {
    const s = this.subs.find((x) => x.room_code === code && x.seat_id === seatId)
    return s ? { id: s.id, seat_id: s.seat_id, created_at: s.created_at, updated_at: s.updated_at, html: s.html, css: s.css } : null
  }

  async listVotes(code: string) {
    return this.votes
      .filter((v) => v.room_code === code)
      .map(({ submission_id, seat_id }) => ({ submission_id, seat_id }))
  }

  async hit(bucket: string, key: string, limit: number, windowSeconds: number) {
    const t = this.now()
    this.hits = this.hits.filter((h) => !(h.bucket === bucket && h.key === key && h.at < t - windowSeconds * 1000))
    // Mirrors the SQL function: over the limit -> refuse WITHOUT recording the hit.
    if (this.hits.filter((h) => h.bucket === bucket && h.key === key).length >= limit) return false
    this.hits.push({ bucket, key, at: t })
    return true
  }
}
