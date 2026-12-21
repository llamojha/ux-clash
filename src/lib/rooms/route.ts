import { RoomError } from "./errors"
import {
  checkSameOrigin, clientIp, errorResponse, getCookie, hostCookieName, json, readJsonBody, roomsEnabled,
  seatCookieName,
} from "./http"
import { loadRoom, resolveAccess, type Access, type Creds } from "./service"
import { getStore } from "./store"
import type { Room, RoomStore } from "./types"

export interface RoomCtx {
  request: Request
  store: RoomStore
  room: Room
  access: Access
  creds: Creds
  body: Record<string, unknown>
  ip: string
}
export type RouteParams = { params: Promise<{ code: string }> }

export interface RoomRouteOpts {
  /** POST: enforces same-origin + JSON body with this byte cap. GET: omit. */
  maxBytes?: number
  /** Ignore the host cookie (join: a teacher testing in the same browser gets a seat). */
  ignoreHost?: boolean
  /** Returns a Response (use json()). */
  run: (ctx: RoomCtx) => Promise<Response>
}

/** Shared pipeline for every /api/rooms/[code]/* handler. Never throws: all errors become JSON. */
export async function handleRoom(request: Request, { params }: RouteParams, opts: RoomRouteOpts): Promise<Response> {
  try {
    if (!roomsEnabled()) throw new RoomError("rooms_disabled")
    let body: Record<string, unknown> = {}
    if (opts.maxBytes !== undefined) {
      checkSameOrigin(request)
      body = await readJsonBody(request, opts.maxBytes)
    }
    const { code } = await params
    const store = getStore()
    const room = await loadRoom(store, code)
    const creds: Creds = {
      host: opts.ignoreHost ? null : getCookie(request, hostCookieName(room.code)),
      seat: getCookie(request, seatCookieName(room.code)),
    }
    const access = await resolveAccess(store, room, creds)
    return await opts.run({ request, store, room, access, creds, body, ip: clientIp(request) })
  } catch (e) {
    return errorResponse(e)
  }
}

export { json }
