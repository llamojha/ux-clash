import { afterEach, describe, expect, it, vi } from "vitest"
import { RoomError } from "@/lib/rooms/errors"
import { getStore } from "@/lib/rooms/store"

describe("getStore", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    delete (globalThis as Record<string, unknown>).__uxcRoomsMemory
  })

  it("refuses the in-memory store in production, even when asked for it", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "")
    vi.stubEnv("UXC_ROOMS_STORE", "memory")
    expect(() => getStore()).toThrow(RoomError)
    vi.stubEnv("UXC_ROOMS_STORE", "")
    expect(() => getStore()).toThrow(RoomError)
  })

  it("uses the in-memory store outside production when no service credentials exist", () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "")
    expect(getStore()).toBe(getStore())
  })
})
