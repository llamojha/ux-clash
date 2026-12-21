import { json } from "@/lib/rooms/http"
import { handleRoom, type RouteParams } from "@/lib/rooms/route"
import { buildGallery } from "@/lib/rooms/service"

export const dynamic = "force-dynamic"

export function GET(request: Request, ctx: RouteParams) {
  return handleRoom(request, ctx, {
    run: async ({ store, room, access }) => json(200, await buildGallery(store, room, access)),
  })
}
