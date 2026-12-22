import { RoomError, type RoomErrorKind, type RoomSubmission, type RoomView } from "./types"

const BY_CODE: Record<string, RoomErrorKind> = {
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
  not_host: "forbidden",
  no_seat: "forbidden",
  bad_origin: "forbidden",
  own_submission: "own_submission",
  no_submission: "not_found",
  too_large: "too_large",
  invalid_input: "invalid",
  bad_json: "invalid",
  bad_content_type: "invalid",
}

function kindFor(status: number, body: unknown): RoomErrorKind {
  const e = (body as { error?: unknown } | null)?.error
  if (typeof e === "string" && BY_CODE[e]) return BY_CODE[e]
  if (status === 404) return "not_found"
  if (status === 410) return "expired"
  if (status === 429) return "rate_limited"
  return "unknown"
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      ...init,
      cache: "no-store",
      credentials: "same-origin",
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    })
  } catch {
    throw new RoomError("network")
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new RoomError(kindFor(res.status, body), (body as { message?: string } | null)?.message)
  return body as T
}

const post = <T>(path: string, data: unknown = {}) =>
  call<T>(path, { method: "POST", body: JSON.stringify(data) })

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
  get: (code: string) => call<RoomView>(`/api/rooms/${code}`),
  gallery: (code: string) => call<{ phase: string; submissions: RoomSubmission[] }>(`/api/rooms/${code}/gallery`),
  create: (data: { challenge: NewRoomChallenge; duration_seconds: number; voting_seconds: number }) =>
    post<{ ok: true; code: string; view: RoomView }>("/api/rooms", data),
  join: (code: string, nickname: string) => post<{ ok: true; view: RoomView }>(`/api/rooms/${code}/join`, { nickname }),
  start: (code: string) => post<{ ok: true; view: RoomView }>(`/api/rooms/${code}/start`),
  setPhase: (code: string, to: "voting" | "closed") => post<{ ok: true; view: RoomView }>(`/api/rooms/${code}/phase`, { to }),
  lock: (code: string, locked: boolean) => post<{ ok: true; view: RoomView }>(`/api/rooms/${code}/lock`, { locked }),
  submit: (code: string, data: { html: string; css: string }) => post<{ ok: true; updated_at: string }>(`/api/rooms/${code}/submit`, data),
  vote: (code: string, submission_id: string) => post<{ ok: true; voted: boolean }>(`/api/rooms/${code}/vote`, { submission_id }),
}
