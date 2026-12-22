import { buildCookie, BODY_SMALL, json, seatCookieName } from "@/lib/rooms/http"
import { handleRoom, type RouteParams } from "@/lib/rooms/route"
import { buildView, joinRoom, resolveAccess } from "@/lib/rooms/service"

export const dynamic = "force-dynamic"

export function POST(request: Request, ctx: RouteParams) {
  return handleRoom(request, ctx, {
    maxBytes: BODY_SMALL,
    ignoreHost: true,
    run: async ({ store, room, access, body, ip }) => {
      const { token } = await joinRoom(store, room, access, ip, body)
      if (!token) return json(200, { ok: true, view: await buildView(store, room, access) })
      const seated = await resolveAccess(store, room, { host: null, seat: token })
      return json(201, { ok: true, view: await buildView(store, room, seated) }, {
        "Set-Cookie": buildCookie(seatCookieName(room.code), token),
      })
    },
  })
}
