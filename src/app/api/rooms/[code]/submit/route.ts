import { BODY_LARGE, json } from "@/lib/rooms/http"
import { handleRoom, type RouteParams } from "@/lib/rooms/route"
import { requireSeat, submitDesign } from "@/lib/rooms/service"

export const dynamic = "force-dynamic"

export function POST(request: Request, ctx: RouteParams) {
  return handleRoom(request, ctx, {
    maxBytes: BODY_LARGE,
    run: async ({ store, room, access, body }) => {
      const seat = requireSeat(access)
      const { updated_at } = await submitDesign(store, room, seat, body)
      return json(200, { ok: true, updated_at })
    },
  })
}
