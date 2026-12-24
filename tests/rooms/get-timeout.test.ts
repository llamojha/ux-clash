import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { roomsApi } from "@/components/rooms/rooms-api"

beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const hung = () => vi.fn((_: string, init?: RequestInit) => new Promise<Response>((_res, rej) => {
  init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))
}))

it("aborts a hung room GET after 15 s and reports a network error", async () => {
  const fetcher = hung()
  vi.stubGlobal("fetch", fetcher)
  let settled = ""
  const p = roomsApi.get("ABC234").catch(e => { settled = e.kind })
  await vi.advanceTimersByTimeAsync(14_900)
  expect(settled).toBe("")
  await vi.advanceTimersByTimeAsync(200)
  await p
  expect(settled).toBe("network")
  expect(fetcher).toHaveBeenCalledTimes(1)
})

it("does not abort a GET that answers in time and leaves no pending timer", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ error: "room_not_found" }, { status: 404 }))
  await expect(roomsApi.get("ABC234")).rejects.toMatchObject({ kind: "not_found" })
  expect(vi.getTimerCount()).toBe(0)
})

it("keeps mutations free of the read timeout", async () => {
  const fetcher = hung()
  vi.stubGlobal("fetch", fetcher)
  void roomsApi.vote("ABC234", "id").catch(() => {})
  await vi.advanceTimersByTimeAsync(60_000)
  expect(fetcher.mock.calls[0][1]?.signal).toBeUndefined()
})
