import { describe, expect, it } from "vitest"
import { CODE_RE, newCode, newToken, normalizeCode, safeEqualHex, sha256Hex } from "@/lib/rooms/crypto"
import { RoomError } from "@/lib/rooms/errors"
import { checkSameOrigin, clientIp, getCookie, readJsonBody } from "@/lib/rooms/http"
import { MemoryStore } from "@/lib/rooms/memory-store"
import { normalizeNickname } from "@/lib/rooms/nickname"

describe("code + token", () => {
  it("codes use only the 32-char alphabet, are 6 long and vary", () => {
    const seen = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const c = newCode()
      expect(c).toMatch(CODE_RE)
      seen.add(c)
    }
    expect(seen.size).toBeGreaterThan(490)
  })
  it("normalizeCode upper-cases and rejects bad formats", () => {
    expect(normalizeCode(" abc234 ")).toBe("ABC234")
    for (const bad of ["ABC23", "ABC2345", "ABC0O1", "ab c23", ""]) expect(normalizeCode(bad)).toBeNull()
  })
  it("tokens are 256-bit, hashes are 64 hex chars and differ, safeEqualHex compares exactly", () => {
    expect(newToken()).toMatch(/^[\w-]{43}$/)
    expect(newToken()).not.toBe(newToken())
    expect(sha256Hex("a")).toMatch(/^[0-9a-f]{64}$/)
    expect(sha256Hex("a")).not.toBe(sha256Hex("b"))
    expect(safeEqualHex("ab", "ab")).toBe(true)
    expect(safeEqualHex("ab", "abc")).toBe(false)
    expect(safeEqualHex("ab", "ac")).toBe(false)
  })
})

describe("nickname", () => {
  it("NFKC + case-insensitive key", () => {
    expect(normalizeNickname("ＡＮＡ").key).toBe("ana")
    expect(normalizeNickname("Ana").key).toBe(normalizeNickname("aNa").key)
    expect(normalizeNickname("  a   b  ").nickname).toBe("a b")
  })
  it("counts code points, not UTF-16 units; rejects 0 and 33", () => {
    const smile = String.fromCodePoint(0x1f600)
    expect(normalizeNickname(smile.repeat(32)).nickname).toHaveLength(64)
    expect(() => normalizeNickname(smile.repeat(33))).toThrow(RoomError)
    expect(() => normalizeNickname("")).toThrow(RoomError)
    expect(() => normalizeNickname("​\u0007")).toThrow(RoomError)
    expect(() => normalizeNickname(undefined)).toThrow(RoomError)
  })
})

describe("http helpers", () => {
  const req = (h: Record<string, string>, body?: BodyInit) =>
    new Request("https://x.test/api/rooms", { method: "POST", headers: h, body })
  it("same-origin: Origin host must equal Host (or forwarded host)", () => {
    expect(() => checkSameOrigin(req({ host: "x.test", origin: "https://x.test" }))).not.toThrow()
    expect(() => checkSameOrigin(req({ host: "x.test", origin: "https://y.test" }))).toThrow(RoomError)
    expect(() => checkSameOrigin(req({ host: "x.test" }))).toThrow(RoomError)
    expect(() => checkSameOrigin(req({ host: "x.test", origin: "null" }))).toThrow(RoomError)
    expect(() => checkSameOrigin(req({ host: "inner", "x-forwarded-host": "x.test", origin: "https://x.test" }))).not.toThrow()
  })
  it("body cap is enforced while streaming", async () => {
    const big = "x".repeat(2000)
    await expect(readJsonBody(req({ "content-type": "application/json" }, JSON.stringify({ a: big })), 1000)).rejects.toMatchObject({ code: "too_large" })
    expect(await readJsonBody(req({ "content-type": "application/json; charset=utf-8" }, '{"a":1}'), 1000)).toEqual({ a: 1 })
    await expect(readJsonBody(req({ "content-type": "text/plain" }, "{}"), 1000)).rejects.toMatchObject({ code: "bad_content_type" })
    await expect(readJsonBody(req({ "content-type": "application/json", "content-length": "5000" }, "{}"), 1000)).rejects.toMatchObject({ code: "too_large" })
  })
  it("cookie lookup matches the exact name", () => {
    const r = req({ cookie: "a=1; uxc-room-seat-ABC234=tok; uxc-room-seat-ABC2345=other" })
    expect(getCookie(r, "uxc-room-seat-ABC234")).toBe("tok")
    expect(getCookie(r, "missing")).toBeNull()
  })
  it("client ip: first forwarded hop", () => {
    expect(clientIp(req({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe("1.2.3.4")
    expect(clientIp(req({}))).toBe("unknown")
  })
})

describe("memory store", () => {
  it("hit() windows", async () => {
    let t = 0
    const s = new MemoryStore(() => t)
    expect(await s.hit("b", "k", 1, 10)).toBe(true)
    expect(await s.hit("b", "k", 1, 10)).toBe(false)
    t = 11_000
    expect(await s.hit("b", "k", 1, 10)).toBe(true)
  })
})
