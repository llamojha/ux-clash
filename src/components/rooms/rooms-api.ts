import { isRoomErrorCode, type RoomErrorCode } from "@/lib/rooms/errors"
import { RoomError, type RoomErrorKind, type RoomSubmission, type RoomView } from "./types"

const BY_CODE: Record<RoomErrorCode, RoomErrorKind> = {
  rooms_disabled: "disabled",
  room_not_found: "not_found",
  room_expired: "expired",
  room_full: "full",
  room_locked: "locked",
  nickname_taken: "nickname_taken",
  nickname_invalid: "nickname_invalid",
  rate_limited: "rate_limited",
  bad_phase: "bad_phase",
  time_up: "time_up",
  not_host: "not_host",
  no_seat: "no_seat",
  bad_origin: "bad_origin",
  own_submission: "own_submission",
  no_submission: "no_submission",
  server_error: "server",
  too_large: "too_large",
  invalid_input: "invalid",
  bad_json: "invalid",
  bad_content_type: "invalid",
}

const fields = new Set([
  "challenge", "challenge.title", "challenge.scenario", "challenge.objective",
  "challenge.constraints", "challenge.viewport", "challenge.template_html", "challenge.template_css",
  "challenge.source_slug", "duration_seconds", "voting_seconds", "nickname", "role",
  "to", "locked", "html", "css", "submission_id",
])

function failure(res: Response, body: unknown) {
  const { status } = res
  const data = record(body) ? body : {}
  const code = isRoomErrorCode(data.error) ? data.error : undefined
  const field = typeof data.field === "string" && fields.has(data.field) ? data.field : undefined
  const retry = res.headers.get("Retry-After")
  const seconds = retry && /^\d+$/.test(retry) ? Number(retry)
    : retry ? Math.ceil((Date.parse(retry) - Date.now()) / 1000) : 0
  const fallback: Record<number, RoomErrorKind> = {
    400: "invalid", 401: "no_seat", 403: "forbidden", 404: "not_found", 410: "expired",
    413: "too_large", 415: "invalid", 429: "rate_limited",
  }
  const kind = status >= 500 ? "server" : status === 429 ? "rate_limited"
    : code ? BY_CODE[code] : fallback[status] ?? "unknown"
  return new RoomError(kind, status, code, field, seconds > 0 && seconds <= 2147483 ? seconds : undefined)
}

const record = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v)
const date = (v: unknown) => typeof v === "string" && Number.isFinite(Date.parse(v))
const phase = (v: unknown) => v === "lobby" || v === "open" || v === "voting" || v === "closed"
const strings = (v: Record<string, unknown>, ...keys: string[]) => keys.every(k => typeof v[k] === "string")
const count = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0

function submissions(value: unknown, content: boolean) {
  return Array.isArray(value) && value.every(s => record(s) && strings(s, "id", "nickname") &&
    date(s.updated_at) && typeof s.mine === "boolean" && typeof s.voted === "boolean" &&
    (s.votes === null || count(s.votes)) && (s.rank === null || count(s.rank)) &&
    (!content || strings(s, "html", "css")))
}

// Both stores return timestamps with a zone. Date.parse alone accepts bare
// numbers and silently rolls impossible dates like February 30 into March.
function stamp(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) || !date(value)) return false
  const day = value.slice(0, 10)
  return new Date(day).toISOString().startsWith(day)
}
const deadline = (value: unknown, active: boolean) => value === null ? !active : stamp(value)

function view(v: unknown, code: string): v is RoomView {
  if (!record(v) || v.code !== code || !phase(v.phase)) return false
  const { challenge: c, me, my_submission: mine } = v
  return stamp(v.now) && date(v.expires_at) && typeof v.locked === "boolean" &&
    (v.starts_at === null || date(v.starts_at)) &&
    deadline(v.submit_until, v.phase === "open") && deadline(v.voting_until, v.phase === "voting") &&
    [v.duration_seconds, v.voting_seconds, v.max_seats, v.seat_count].every(count) &&
    record(c) && strings(c, "title", "scenario", "objective", "viewport", "template_html", "template_css") &&
    (c.constraints === null || typeof c.constraints === "string") &&
    (c.source_slug === undefined || typeof c.source_slug === "string") &&
    (v.role === "seat" ? record(me) && strings(me, "seat_id", "nickname")
      : (v.role === "host" || v.role === "none") && me === null) &&
    (mine === null || (v.role === "seat" && record(mine) && strings(mine, "html", "css") && date(mine.updated_at))) &&
    Array.isArray(v.seats) && v.seats.every(s => record(s) && strings(s, "id", "nickname") && typeof s.submitted === "boolean") &&
    submissions(v.submissions, false)
}

const READ_TIMEOUT_MS = 15_000

type Check =(body: Record<string, unknown>) => boolean

async function call<T>(path: string, valid: Check, data?: unknown): Promise<T> {
  let res: Response
  // Reads time out so a hung GET cannot pin the busy state or the poll chain.
  // Mutations are not aborted: a retry could repeat a write that already landed.
  const abort = data === undefined ? new AbortController() : undefined
  const timer = abort && setTimeout(() => abort.abort(), READ_TIMEOUT_MS)
  try {
    res = await fetch(path, {
      cache: "no-store",
      credentials: "same-origin",
      ...(abort ? { signal: abort.signal } : {
        method: "POST", body: JSON.stringify(data), headers: { "Content-Type": "application/json" },
      }),
    })
  } catch {
    clearTimeout(timer)
    throw new RoomError("network")
  }
  const body: unknown = await res.json().catch(() => null)
  clearTimeout(timer)
  if (!res.ok) throw failure(res, body)
  if (!record(body) || !valid(body)) throw new RoomError("malformed", res.status)
  return body as T
}

function action(code: string, path: string, data = {}) {
  return call<{ ok: true; view: RoomView }>(`/api/rooms/${code}/${path}`, b =>
    b.ok === true && view(b.view, code) && b.view.role === (path === "join" ? "seat" : "host"), data)
}

export interface NewRoomChallenge {
  title: string
  scenario: string
  objective: string
  constraints: string
  viewport: string
  template_html: string
  template_css: string
  source_slug?: string
}

export const roomsApi = {
  get: (code: string) => call<RoomView>(`/api/rooms/${encodeURIComponent(code)}`, b => view(b, code)),
  gallery: (code: string) => call<{ phase: string; submissions: RoomSubmission[] }>(
    `/api/rooms/${code}/gallery`, b => phase(b.phase) && submissions(b.submissions, true)),
  create: (data: { challenge: NewRoomChallenge; duration_seconds: number; voting_seconds: number }) =>
    call<{ ok: true; code: string; view: RoomView }>("/api/rooms", b =>
      b.ok === true && typeof b.code === "string" && /^[A-HJ-NP-Z2-9]{6}$/.test(b.code) &&
      view(b.view, b.code) && b.view.role === "host" && b.view.phase === "lobby", data),
  join: (code: string, nickname: string) => action(code, "join", { nickname }),
  start: (code: string) => action(code, "start"),
  setPhase: (code: string, to: "voting" | "closed") => action(code, "phase", { to }),
  lock: (code: string, locked: boolean) => action(code, "lock", { locked }),
  submit: (code: string, data: { html: string; css: string }) =>
    call<{ ok: true; updated_at: string }>(`/api/rooms/${code}/submit`, b => b.ok === true && date(b.updated_at), data),
  vote: (code: string, submission_id: string) =>
    call<{ ok: true; voted: boolean }>(`/api/rooms/${code}/vote`, b => b.ok === true && typeof b.voted === "boolean", { submission_id }),
}
