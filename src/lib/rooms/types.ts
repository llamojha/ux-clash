export type Phase = "lobby" | "open" | "voting" | "closed"

export interface Challenge {
  title: string
  scenario: string
  objective: string
  constraints: string
  viewport: string
  template_html: string
  template_css: string
  source_slug?: string
}

export interface Room {
  code: string
  host_hash: string
  challenge: Challenge
  duration_seconds: number
  voting_seconds: number
  phase: Phase
  locked: boolean
  max_seats: number
  starts_at: string | null
  submit_until: string | null
  voting_until: string | null
  expires_at: string
  created_at: string
}

export type NewRoom = Pick<
  Room,
  "code" | "host_hash" | "challenge" | "duration_seconds" | "voting_seconds"
>

export interface Seat {
  id: string
  room_code: string
  nickname: string
  created_at: string
}

export interface SubmissionRow {
  id: string
  seat_id: string
  created_at: string
  updated_at: string
  html?: string
  css?: string
}

export interface VoteRow {
  submission_id: string
  seat_id: string
}

export type StoreResult<T = object> = ({ ok: true } & T) | { ok: false; error: string }

/** Storage port. Rules (phase, deadlines, seat limit, vote rules) live in the store so they are atomic. */
export interface RoomStore {
  /** Returns false if the code already exists. */
  createRoom(room: NewRoom): Promise<boolean>
  /** Applies the voting auto-close before returning. */
  getRoom(code: string): Promise<Room | null>
  setLocked(code: string, locked: boolean): Promise<void>
  getSeatByToken(code: string, tokenHash: string): Promise<Seat | null>
  listSeats(code: string): Promise<Seat[]>
  join(code: string, nickname: string, key: string, tokenHash: string): Promise<StoreResult<{ seat_id: string }>>
  setPhase(code: string, from: Phase, to: Phase): Promise<StoreResult>
  submit(code: string, seatId: string, html: string, css: string): Promise<StoreResult<{ updated_at: string }>>
  vote(code: string, seatId: string, submissionId: string): Promise<StoreResult<{ voted: boolean; votes: number }>>
  listSubmissions(code: string, withContent: boolean): Promise<SubmissionRow[]>
  getSubmission(code: string, seatId: string): Promise<SubmissionRow | null>
  listVotes(code: string): Promise<VoteRow[]>
  /** Records a hit; true while within the limit. */
  hit(bucket: string, keyHash: string, limit: number, windowSeconds: number): Promise<boolean>
}
