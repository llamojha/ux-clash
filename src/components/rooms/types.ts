// Client-side view of a room. This is the ONLY place that mirrors the server
// response shape (see rooms-api.ts for the matching requests).

export type RoomPhase = "lobby" | "open" | "voting" | "closed"
export type RoomRole = "host" | "seat" | "none"

export interface RoomChallenge {
  source_slug?: string
  title: string
  scenario: string
  objective: string
  constraints: string | null
  /** Free string as stored on the challenge: "desktop", "mobile", "both" or e.g. "390x844". */
  viewport: string
  template_html: string
  template_css: string
}

export interface RoomSeat {
  id: string
  nickname: string
  /** Real only for the host; always false for everyone else. */
  submitted: boolean
}

/** Metadata only; html/css come from GET /gallery. */
export interface RoomSubmissionMeta {
  id: string
  nickname: string
  updated_at: string
  mine: boolean
  voted: boolean
  /** null until the room is closed (seats); always numeric for the host. */
  votes: number | null
  rank: number | null
}

export interface RoomSubmission extends RoomSubmissionMeta {
  html: string
  css: string
}

export interface RoomView {
  code: string
  /** Server clock when the view was built (ISO). */
  now: string
  phase: RoomPhase
  role: RoomRole
  locked: boolean
  max_seats: number
  duration_seconds: number
  voting_seconds: number
  starts_at: string | null
  submit_until: string | null
  voting_until: string | null
  expires_at: string
  challenge: RoomChallenge
  me: { seat_id: string; nickname: string } | null
  seats: RoomSeat[]
  seat_count: number
  my_submission: { html: string; css: string; updated_at: string } | null
  submissions: RoomSubmissionMeta[]
}

export type RoomErrorKind =
  | "disabled"
  | "not_found"
  | "expired"
  | "full"
  | "locked"
  | "nickname_taken"
  | "nickname_invalid"
  | "rate_limited"
  | "bad_phase"
  | "time_up"
  | "forbidden"
  | "own_submission"
  | "too_large"
  | "invalid"
  | "network"
  | "not_host"
  | "no_seat"
  | "bad_origin"
  | "no_submission"
  | "server"
  | "malformed"
  | "unknown"

export class RoomError extends Error {
  constructor(
    readonly kind: RoomErrorKind,
    readonly status?: number,
    readonly code?: import("@/lib/rooms/errors").RoomErrorCode,
    readonly field?: string,
    readonly retryAfter?: number,
  ) {
    super(kind)
  }
}

export const roomError = (e: unknown) => e instanceof RoomError ? e : new RoomError("unknown")
