import { BODY_SMALL, json } from "@/lib/rooms/http"
import { handleRoom, type RouteParams } from "@/lib/rooms/route"
import { castVote, requireSeat } from "@/lib/rooms/service"

export const dynamic = "force-dynamic"

export function POST(request: Request, ctx: RouteParams) {
  return handleRoom(request, ctx, {
    maxBytes: BODY_SMALL,
    run: async ({ store, room, access, body }) => {
      const seat = requireSeat(access)
      const { voted } = await castVote(store, room, seat, body)
      return json(200, { ok: true, voted })
    },
  })
}
