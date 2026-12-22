import { RoomError, ROOM_ERRORS } from "./errors"

export const BODY_SMALL = 8 * 1024
export const BODY_LARGE = 100 * 1024
export const COOKIE_MAX_AGE = 86400

export function roomsEnabled(): boolean {
  return process.env.UXC_ROOMS_ENABLED === "true"
}

const BASE_HEADERS = { "Cache-Control": "no-store", Vary: "Cookie" }

export function json(status: number, body: unknown, extra: Record<string, string | string[]> = {}): Response {
  const headers = new Headers(BASE_HEADERS)
  for (const [k, v] of Object.entries(extra)) {
    for (const item of Array.isArray(v) ? v : [v]) headers.append(k, item)
  }
  return Response.json(body, { status, headers })
}

export function errorResponse(e: unknown): Response {
  if (e instanceof RoomError) {
    const extra: Record<string, string> = e.code === "rate_limited" ? { "Retry-After": "30" } : {}
    return json(
      e.status,
      { error: e.code, message: e.text, ...(e.field ? { field: e.field } : {}) },
      extra,
    )
  }
  console.error("rooms: unexpected error", e instanceof Error ? e.message : "unknown")
  return json(500, { error: "server_error", message: ROOM_ERRORS.server_error[1] })
}

/** State-changing requests: same-origin only (Origin host must equal Host). */
export function checkSameOrigin(request: Request): void {
  const origin = request.headers.get("origin")
  if (!origin) throw new RoomError("bad_origin")
  let host: string
  try {
    host = new URL(origin).host
  } catch {
    throw new RoomError("bad_origin")
  }
  const allowed = [request.headers.get("host"), request.headers.get("x-forwarded-host")]
  if (!allowed.includes(host)) throw new RoomError("bad_origin")
}

/** Reads a JSON object body with a hard byte cap (streams, so a huge body is never buffered whole). */
export async function readJsonBody(request: Request, maxBytes: number): Promise<Record<string, unknown>> {
  const type = request.headers.get("content-type") ?? ""
  if (!/^application\/json\s*(;|$)/i.test(type)) throw new RoomError("bad_content_type")
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > maxBytes) throw new RoomError("too_large")
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel().catch(() => {})
        throw new RoomError("too_large")
      }
      chunks.push(value)
    }
  }
  const text = Buffer.concat(chunks).toString("utf8")
  let parsed: unknown
  try {
    parsed = text === "" ? {} : JSON.parse(text)
  } catch {
    throw new RoomError("bad_json")
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) throw new RoomError("bad_json")
  return parsed as Record<string, unknown>
}

export function getCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie")
  if (!header) return null
  for (const part of header.split(";")) {
    const i = part.indexOf("=")
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim() || null
  }
  return null
}

export const hostCookieName = (code: string) => `uxc-room-host-${code}`
export const seatCookieName = (code: string) => `uxc-room-seat-${code}`

export function buildCookie(name: string, token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : ""
  return `${name}=${token}; Path=/api/rooms; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`
}

/** Client IP as set by the platform proxy (first X-Forwarded-For hop). */
export function clientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for")
  return (xff ? xff.split(",")[0].trim() : request.headers.get("x-real-ip")) || "unknown"
}
