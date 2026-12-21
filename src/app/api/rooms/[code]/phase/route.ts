import { RoomError } from "@/lib/rooms/errors"
import { BODY_SMALL, json } from "@/lib/rooms/http"
import { handleRoom, type RouteParams } from "@/lib/rooms/route"
import { buildView, requireHost, setPhase } from "@/lib/rooms/service"

export const dynamic = "force-dynamic"

export function POST(request: Request, ctx: RouteParams) {
  return handleRoom(request, ctx, {
    maxBytes: BODY_SMALL,
    run: async ({ store, room, access, body }) => {
      requireHost(access)
      const to = body.to
      if (to !== "voting" && to !== "closed") throw new RoomError("invalid_input", "to")
      await setPhase(store, room, room.phase, to)
      const fresh = (await store.getRoom(room.code)) ?? room
      return json(200, { ok: true, view: await buildView(store, fresh, access) })
    },
  })
}
