import { htmlTooComplex, sanitizeCss, sanitizeHtml } from "@/lib/sanitize"
import { newCode, newToken, normalizeCode, safeEqualHex, sha256Hex } from "./crypto"
import { isRoomErrorCode, RoomError } from "./errors"
import { normalizeNickname } from "./nickname"
import type { Challenge, Phase, Room, RoomStore, Seat, SubmissionRow } from "./types"

export const MAX_CONTENT = 40_000
export const LIMITS = {
  create: { limit: 5, window: 60 },
  // Keyed on room code + IP: a whole class (40 seats) can sit behind one school NAT.
  join: { limit: 120, window: 60 },
  submit: { limit: 6, window: 60 },
  vote: { limit: 60, window: 60 },
} as const

export type Role = "host" | "seat" | "none"
export interface Access {
  role: Role
  seat: Seat | null
}
export interface Creds {
  host: string | null
  seat: string | null
}

const str = (v: unknown, max: number, field: string, required = true): string => {
  if (v === undefined || v === null || v === "") {
    if (required) throw new RoomError("invalid_input", field)
    return ""
  }
  if (typeof v !== "string" || v.length > max) throw new RoomError("invalid_input", field)
  if (required && v.trim() === "") throw new RoomError("invalid_input", field)
  return v
}

const int = (v: unknown, min: number, max: number, dflt: number, field: string): number => {
  if (v === undefined || v === null) return dflt
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new RoomError("invalid_input", field)
  return v
}

/** Reject pathological markup BEFORE the (quadratic) server-side sanitiser runs. */
const cleanHtml = (html: string, field: string): string => {
  if (htmlTooComplex(html)) throw new RoomError("invalid_input", field)
  return sanitizeHtml(html)
}

export function parseChallenge(raw: unknown): Challenge {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new RoomError("invalid_input", "challenge")
  const c = raw as Record<string, unknown>
  const slug = str(c.source_slug, 120, "challenge.source_slug", false)
  return {
    title: str(c.title, 120, "challenge.title"),
    scenario: str(c.scenario, 2000, "challenge.scenario"),
    objective: str(c.objective, 1000, "challenge.objective"),
    constraints: str(c.constraints, 1000, "challenge.constraints", false),
    viewport: str(c.viewport, 40, "challenge.viewport"),
    template_html: cleanHtml(str(c.template_html, MAX_CONTENT, "challenge.template_html", false), "challenge.template_html"),
    template_css: sanitizeCss(str(c.template_css, MAX_CONTENT, "challenge.template_css", false)),
    ...(slug ? { source_slug: slug } : {}),
  }
}

export async function rateLimit(store: RoomStore, bucket: keyof typeof LIMITS, key: string) {
  const { limit, window } = LIMITS[bucket]
  if (!(await store.hit(bucket, sha256Hex(`${bucket}:${key}`), limit, window))) throw new RoomError("rate_limited")
}

function mapStoreError<T extends { ok: boolean }>(res: T): Extract<T, { ok: true }> {
  if (res.ok) return res as Extract<T, { ok: true }>
  const code = (res as unknown as { error?: unknown }).error
  throw new RoomError(isRoomErrorCode(code) ? code : "server_error")
}

export async function loadRoom(store: RoomStore, rawCode: string): Promise<Room> {
  const code = normalizeCode(rawCode)
  if (!code) throw new RoomError("room_not_found")
  const room = await store.getRoom(code)
  if (!room) throw new RoomError("room_not_found")
  if (Date.parse(room.expires_at) <= Date.now()) throw new RoomError("room_expired")
  return room
}

export async function resolveAccess(store: RoomStore, room: Room, creds: Creds): Promise<Access> {
  if (creds.host && safeEqualHex(sha256Hex(creds.host), room.host_hash)) return { role: "host", seat: null }
  if (creds.seat) {
    const seat = await store.getSeatByToken(room.code, sha256Hex(creds.seat))
    if (seat) return { role: "seat", seat }
  }
  return { role: "none", seat: null }
}

export function requireHost(a: Access) {
  if (a.role !== "host") throw new RoomError("not_host")
}
export function requireSeat(a: Access): Seat {
  if (a.role === "seat" && a.seat) return a.seat
  throw new RoomError("no_seat")
}

/* ------------------------------ commands ------------------------------ */

export async function createRoom(store: RoomStore, ip: string, body: Record<string, unknown>) {
  await rateLimit(store, "create", ip)
  const challenge = parseChallenge(body.challenge)
  const duration_seconds = int(body.duration_seconds, 300, 3600, 1800, "duration_seconds")
  const voting_seconds = int(body.voting_seconds, 60, 1800, 600, "voting_seconds")
  const token = newToken()
  const host_hash = sha256Hex(token)
  for (let i = 0; i < 6; i++) {
    const code = newCode()
    if (await store.createRoom({ code, host_hash, challenge, duration_seconds, voting_seconds })) {
      return { code, token }
    }
  }
  throw new RoomError("server_error")
}

export async function joinRoom(store: RoomStore, room: Room, access: Access, ip: string, body: Record<string, unknown>) {
  if (access.role === "seat") return { token: null as string | null } // already seated: idempotent
  if (access.role === "host") throw new RoomError("invalid_input", "role")
  const { nickname, key } = normalizeNickname(body.nickname)
  await rateLimit(store, "join", `${room.code}:${ip}`)
  const token = newToken()
  mapStoreError(await store.join(room.code, nickname, key, sha256Hex(token)))
  return { token }
}

export async function setPhase(store: RoomStore, room: Room, from: Phase, to: Phase) {
  mapStoreError(await store.setPhase(room.code, from, to))
}

export async function submitDesign(store: RoomStore, room: Room, seat: Seat, body: Record<string, unknown>) {
  const html = str(body.html, MAX_CONTENT, "html", false)
  const css = str(body.css, MAX_CONTENT, "css", false)
  await rateLimit(store, "submit", seat.id)
  const res = mapStoreError(await store.submit(room.code, seat.id, cleanHtml(html, "html"), sanitizeCss(css)))
  return { updated_at: res.updated_at }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function castVote(store: RoomStore, room: Room, seat: Seat, body: Record<string, unknown>) {
  const id = body.submission_id
  if (typeof id !== "string" || !UUID_RE.test(id)) throw new RoomError("invalid_input", "submission_id")
  await rateLimit(store, "vote", seat.id)
  const res = mapStoreError(await store.vote(room.code, seat.id, id.toLowerCase()))
  return { voted: res.voted }
}

/* -------------------------------- views -------------------------------- */

export interface SubmissionView {
  id: string
  nickname: string
  updated_at: string
  mine: boolean
  voted: boolean
  votes: number | null
  rank: number | null
  html?: string
  css?: string
}

async function buildSubmissions(
  store: RoomStore, room: Room, access: Access, seats: Seat[], withContent: boolean,
): Promise<{ list: SubmissionView[]; raw: SubmissionRow[] }> {
  const { role, seat } = access
  const visible =
    (role === "host" && room.phase !== "lobby") ||
    (role === "seat" && (room.phase === "voting" || room.phase === "closed"))
  if (!visible) return { list: [], raw: [] }
  const raw = await store.listSubmissions(room.code, withContent)
  const needVotes = room.phase === "voting" || room.phase === "closed"
  const votes = needVotes ? await store.listVotes(room.code) : []
  const counts = new Map<string, number>()
  for (const v of votes) counts.set(v.submission_id, (counts.get(v.submission_id) ?? 0) + 1)
  const mineVoted = new Set(votes.filter((v) => seat && v.seat_id === seat.id).map((v) => v.submission_id))
  const nick = new Map(seats.map((s) => [s.id, s.nickname]))
  // Host sees live counts from voting on; before that the field is null (no counts exist yet, not 0).
  const showVotes = (role === "host" && needVotes) || room.phase === "closed"
  const ranked = [...raw].sort(
    (a, b) =>
      (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || Date.parse(a.created_at) - Date.parse(b.created_at),
  )
  const rank = new Map(ranked.map((s, i) => [s.id, i + 1]))
  const list = raw.map((s) => ({
    id: s.id,
    nickname: nick.get(s.seat_id) ?? "?",
    updated_at: s.updated_at,
    mine: !!seat && s.seat_id === seat.id,
    voted: mineVoted.has(s.id),
    votes: showVotes ? (counts.get(s.id) ?? 0) : null,
    rank: room.phase === "closed" ? (rank.get(s.id) ?? null) : null,
    ...(withContent ? { html: s.html ?? "", css: s.css ?? "" } : {}),
  }))
  if (room.phase === "closed") list.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
  return { list, raw }
}

export async function buildView(store: RoomStore, room: Room, access: Access) {
  const seats = await store.listSeats(room.code)
  const { list, raw } = await buildSubmissions(store, room, access, seats, false)
  const submitted = new Set(raw.map((s) => s.seat_id))
  let my_submission: { html: string; css: string; updated_at: string } | null = null
  if (access.role === "seat" && access.seat) {
    const s = await store.getSubmission(room.code, access.seat.id)
    if (s) my_submission = { html: s.html ?? "", css: s.css ?? "", updated_at: s.updated_at }
  }
  return {
    code: room.code,
    now: new Date().toISOString(),
    phase: room.phase,
    role: access.role,
    locked: room.locked,
    max_seats: room.max_seats,
    duration_seconds: room.duration_seconds,
    voting_seconds: room.voting_seconds,
    starts_at: room.starts_at,
    submit_until: room.submit_until,
    voting_until: room.voting_until,
    expires_at: room.expires_at,
    challenge: room.challenge,
    me: access.seat ? { seat_id: access.seat.id, nickname: access.seat.nickname } : null,
    seats: seats.map((s) => ({
      id: s.id,
      nickname: s.nickname,
      submitted: access.role === "host" ? submitted.has(s.id) : false,
    })),
    seat_count: seats.length,
    my_submission,
    submissions: list,
  }
}

export async function buildGallery(store: RoomStore, room: Room, access: Access) {
  if (access.role === "none") throw new RoomError("no_seat")
  const seats = await store.listSeats(room.code)
  const { list } = await buildSubmissions(store, room, access, seats, true)
  return { phase: room.phase, submissions: list }
}
