// Client-side view of a room. This is the ONLY place that mirrors the server
// response shape (see rooms-api.ts for the matching requests). Provisional until
// it is checked against the API contract of Builder A.

export type RoomPhase = "lobby" | "open" | "voting" | "closed"
export type RoomRole = "host" | "seat" | "none"

export interface RoomChallenge {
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
  | "unknown"

export class RoomError extends Error {
  kind: RoomErrorKind
  constructor(kind: RoomErrorKind, public serverMessage?: string) {
    super(kind)
    this.kind = kind
  }
}

export const ERROR_COPY: Record<RoomErrorKind, string> = {
  disabled: "Las clases no están disponibles.",
  not_found: "No existe una clase con ese código.",
  expired: "Esta clase ha caducado",
  full: "La clase está llena (40)",
  locked: "El profesor ha cerrado la entrada a la clase.",
  nickname_taken: "Ese apodo ya está en uso",
  nickname_invalid: "Elige un apodo de 1 a 32 caracteres.",
  rate_limited: "Hay demasiadas peticiones, espera un momento",
  bad_phase: "Esa acción no está disponible en esta fase.",
  time_up: "Se acabó el tiempo para enviar.",
  forbidden: "No tienes permiso para hacer eso.",
  own_submission: "No puedes votar tu propio diseño.",
  too_large: "El contenido es demasiado grande.",
  invalid: "Revisa los datos e inténtalo de nuevo.",
  network: "No se pudo conectar. Revisa tu conexión.",
  unknown: "Algo salió mal. Inténtalo de nuevo.",
}

export const errorKind = (e: unknown): RoomErrorKind => (e instanceof RoomError ? e.kind : "unknown")
