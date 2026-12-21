import { getServiceClient } from "@/lib/supabase/service"
import { RoomError } from "./errors"
import { MemoryStore } from "./memory-store"
import { SupabaseStore } from "./supabase-store"
import type { RoomStore } from "./types"

const g = globalThis as unknown as { __uxcRoomsMemory?: MemoryStore; __uxcRoomsSupabase?: SupabaseStore }

/**
 * Supabase (service role) when configured. The in-memory store is allowed ONLY outside production
 * (local dev / tests) and is lost on restart. In production a missing key is a hard error.
 */
export function getStore(): RoomStore {
  const forceMemory = process.env.UXC_ROOMS_STORE === "memory"
  if (process.env.NODE_ENV !== "production" && forceMemory) return (g.__uxcRoomsMemory ??= new MemoryStore())
  if (g.__uxcRoomsSupabase) return g.__uxcRoomsSupabase
  const client = getServiceClient()
  if (client) return (g.__uxcRoomsSupabase = new SupabaseStore(client))
  if (process.env.NODE_ENV !== "production") return (g.__uxcRoomsMemory ??= new MemoryStore())
  console.error("rooms: Supabase service credentials missing in production")
  throw new RoomError("server_error")
}
