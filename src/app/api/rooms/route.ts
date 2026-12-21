import { RoomError } from "@/lib/rooms/errors"
import {
  BODY_LARGE, buildCookie, checkSameOrigin, clientIp, errorResponse, hostCookieName, json, readJsonBody,
  roomsEnabled,
} from "@/lib/rooms/http"
import { buildView, createRoom, resolveAccess } from "@/lib/rooms/service"
import { getStore } from "@/lib/rooms/store"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    if (!roomsEnabled()) throw new RoomError("rooms_disabled")
    checkSameOrigin(request)
    const body = await readJsonBody(request, BODY_LARGE)
    const store = getStore()
    const { code, token } = await createRoom(store, clientIp(request), body)
    const room = await store.getRoom(code)
    if (!room) throw new RoomError("server_error")
    const access = await resolveAccess(store, room, { host: token, seat: null })
    const view = await buildView(store, room, access)
    return json(201, { ok: true, code, view }, { "Set-Cookie": buildCookie(hostCookieName(code), token) })
  } catch (e) {
    return errorResponse(e)
  }
}
