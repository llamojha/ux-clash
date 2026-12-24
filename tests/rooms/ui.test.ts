// @vitest-environment jsdom
import { act, createElement } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { HostPanel } from "@/components/rooms/host-panel"
import { roomsApi } from "@/components/rooms/rooms-api"
import { RoomError, type RoomView } from "@/components/rooms/types"
import { useGallery } from "@/components/rooms/use-gallery"
import { useRoom } from "@/components/rooms/use-room"

const room: RoomView = {
  code: "ABC123", phase: "voting", role: "seat", now: new Date().toISOString(),
  locked: false, max_seats: 40, duration_seconds: 600, voting_seconds: 120,
  starts_at: null, submit_until: null, voting_until: null, expires_at: "2030-01-01T00:00:00Z",
  challenge: {
    title: "Test", scenario: "", objective: "", constraints: null, viewport: "desktop",
    template_html: "", template_css: "",
  },
  me: { seat_id: "1", nickname: "Ana" }, seats: [], seat_count: 0, my_submission: null, submissions: [],
}

let container: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  vi.useFakeTimers()
  container = document.createElement("div")
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms) })
}

it("offers close only in phases accepted by the phase endpoint", () => {
  for (const phase of ["lobby", "open", "voting", "closed"] as const) {
    act(() => root.render(createElement(HostPanel, {
      room: { ...room, phase, role: "host" }, skewMs: 0, refresh: async () => true,
    })))
    expect(container.textContent?.includes("Cerrar clase"), phase).toBe(phase === "open" || phase === "voting")
    if (phase === "lobby") expect(container.textContent).toContain("Empezar")
  }
})

function Poll() {
  const { room: current, error } = useRoom(room.code)
  return [current?.code, error?.kind].join("/")
}

it.each(["expired", "not_found", "disabled"] as const)("drops cached room and stops on %s", async (kind) => {
  const get = vi.spyOn(roomsApi, "get").mockResolvedValueOnce(room)
    .mockRejectedValueOnce(new RoomError("network")).mockRejectedValue(new RoomError(kind))
  await act(async () => root.render(createElement(Poll)))
  expect(container.textContent).toBe("ABC123/")
  await advance(3000)
  expect(container.textContent).toBe("ABC123/network")
  await advance(3000)
  expect(container.textContent).toBe("/" + kind)
  await advance(30000)
  expect(get).toHaveBeenCalledTimes(3)
})

function Gallery() {
  const { items, error } = useGallery({ ...room }, true)
  return error?.kind ?? (items ? "loaded" : "loading")
}

it("recovers a student's gallery with unchanged metadata and stops after success", async () => {
  const gallery = vi.spyOn(roomsApi, "gallery").mockRejectedValueOnce(new RoomError("network"))
    .mockResolvedValue({ phase: "voting", submissions: [] })
  await act(async () => root.render(createElement(Gallery)))
  expect(container.textContent).toBe("network")
  await act(async () => root.render(createElement(Gallery)))
  expect(gallery).toHaveBeenCalledTimes(1)
  await advance(3000)
  expect(container.textContent).toBe("loaded")
  await advance(60000)
  expect(gallery).toHaveBeenCalledTimes(2)
})

it("bounds repeated gallery failures", async () => {
  const gallery = vi.spyOn(roomsApi, "gallery").mockRejectedValue(new RoomError("unknown"))
  await act(async () => root.render(createElement(Gallery)))
  await advance(60000)
  expect(gallery).toHaveBeenCalledTimes(4)
})

it("backs off for ten seconds when rate limited", async () => {
  const gallery = vi.spyOn(roomsApi, "gallery").mockRejectedValue(new RoomError("rate_limited"))
  await act(async () => root.render(createElement(Gallery)))
  await advance(9999)
  expect(gallery).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(gallery).toHaveBeenCalledTimes(2)
})

it("cancels a pending retry on unmount", async () => {
  const gallery = vi.spyOn(roomsApi, "gallery").mockRejectedValue(new RoomError("network"))
  await act(async () => root.render(createElement(Gallery)))
  act(() => root.render(null))
  await advance(60000)
  expect(gallery).toHaveBeenCalledTimes(1)
})

it("does not retry forbidden galleries", async () => {
  const gallery = vi.spyOn(roomsApi, "gallery").mockRejectedValue(new RoomError("forbidden"))
  await act(async () => root.render(createElement(Gallery)))
  await advance(60000)
  expect(gallery).toHaveBeenCalledTimes(1)
})

it("honors Retry-After and bounds repeated room failures", async () => {
  const get = vi.spyOn(roomsApi, "get").mockRejectedValue(new RoomError("rate_limited", 429, "rate_limited", undefined, 30))
  await act(async () => root.render(createElement(Poll)))
  await advance(29999)
  expect(get).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(get).toHaveBeenCalledTimes(2)
  await advance(180000)
  expect(get).toHaveBeenCalledTimes(4)
})

it("stops automatic polling on a malformed room", async () => {
  const get = vi.spyOn(roomsApi, "get").mockRejectedValue(new RoomError("malformed", 200))
  await act(async () => root.render(createElement(Poll)))
  await advance(60000)
  expect(container.textContent).toBe("/malformed")
  expect(get).toHaveBeenCalledTimes(1)
})

it("does not let a visible tab bypass Retry-After", async () => {
  const get = vi.spyOn(roomsApi, "get").mockRejectedValue(new RoomError("rate_limited", 429, "rate_limited", undefined, 30))
  await act(async () => root.render(createElement(Poll)))
  expect(get).toHaveBeenCalledTimes(1)
  await advance(1000)
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
  expect(get).toHaveBeenCalledTimes(1)
  await advance(29000)
  expect(get).toHaveBeenCalledTimes(2)
  await advance(1000)
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
  expect(get).toHaveBeenCalledTimes(2)
})
