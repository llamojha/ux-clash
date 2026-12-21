import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Browser, challenge, ip, newRoom, type Handler } from "./helpers"
import { POST as create } from "@/app/api/rooms/route"
import { GET as getRoom } from "@/app/api/rooms/[code]/route"
import { POST as join } from "@/app/api/rooms/[code]/join/route"
import { POST as lock } from "@/app/api/rooms/[code]/lock/route"

describe("rooms API: create, join, view (memory store)", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T10:00:00Z")) })
  afterEach(() => { vi.useRealTimers() })
  it("create: sets hardened host cookie, sanitises template, validates input", async () => {
    const t = new Browser(ip())
    const r = await t.call(create as unknown as Handler, "-", "POST", { challenge })
    expect(r.res.status).toBe(201)
    expect(r.json.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(r.json.view.role).toBe("host")
    expect(r.json.view.challenge.template_html).not.toMatch(/script|onclick/)
    expect(r.json.view.challenge.template_css).not.toMatch(/@import/)
    const c = r.setCookie[0]
    expect(c).toMatch(new RegExp(`^uxc-room-host-${r.json.code}=[\\w-]{43};`))
    expect(c).toMatch(/HttpOnly/); expect(c).toMatch(/SameSite=Lax/); expect(c).toMatch(/Path=\/api\/rooms/)
    expect(r.res.headers.get("cache-control")).toBe("no-store")
    expect(r.res.headers.get("vary")).toBe("Cookie")
    expect(JSON.stringify(r.json)).not.toMatch(/host_hash|token_hash/)
    const bad = await t.call(create as unknown as Handler, "-", "POST", { challenge: { ...challenge, title: "" } })
    expect(bad.res.status).toBe(400); expect(bad.json.error).toBe("invalid_input"); expect(bad.json.field).toBe("challenge.title")
    const bad2 = await t.call(create as unknown as Handler, "-", "POST", { challenge, duration_seconds: 5 })
    expect(bad2.json.field).toBe("duration_seconds")
  })

  it("rejects cross-origin, missing origin, wrong content type, oversize, bad json", async () => {
    const b = new Browser(ip())
    const h = create as unknown as Handler
    expect((await b.call(h, "-", "POST", { challenge }, { origin: "https://evil.test" })).json.error).toBe("bad_origin")
    expect((await b.call(h, "-", "POST", { challenge }, { origin: "" })).json.error).toBe("bad_origin")
    expect((await b.call(h, "-", "POST", { challenge }, { "content-type": "text/plain" })).res.status).toBe(415)
    expect((await b.call(h, "-", "POST", "{nope")).json.error).toBe("bad_json")
    expect((await b.call(h, "-", "POST", "[]")).json.error).toBe("bad_json")
    const big = await b.call(h, "-", "POST", { challenge: { ...challenge, scenario: "x".repeat(110_000) } })
    expect(big.res.status).toBe(413)
    const code = await newRoom(b)
    // small-body routes cap at 8 kB
    const s = new Browser(ip())
    expect((await s.call(join as unknown as Handler, code, "POST", { nickname: "a".repeat(9000) })).res.status).toBe(413)
  })

  it("flag off -> 404 on every route", async () => {
    process.env.UXC_ROOMS_ENABLED = "false"
    try {
      const b = new Browser(ip())
      expect((await b.call(create as unknown as Handler, "-", "POST", { challenge })).json.error).toBe("rooms_disabled")
      expect((await b.call(getRoom as unknown as Handler, "ABC234", "GET")).res.status).toBe(404)
    } finally { process.env.UXC_ROOMS_ENABLED = "true" }
  })

  it("code handling: lower-case accepted, bad format and unknown -> 404", async () => {
    const t = new Browser(ip())
    const code = await newRoom(t)
    expect((await t.call(getRoom as unknown as Handler, code.toLowerCase(), "GET")).json.role).toBe("host")
    expect((await t.call(getRoom as unknown as Handler, "AB0O1I", "GET")).json.error).toBe("room_not_found")
    expect((await t.call(getRoom as unknown as Handler, "ZZZZZZ", "GET")).json.error).toBe("room_not_found")
  })

  it("join: nickname rules, uniqueness (case/NFKC), idempotent seat, host cookie ignored, 40 cap, lock", async () => {
    const t = new Browser(ip())
    const code = await newRoom(t)
    const j = join as unknown as Handler
    const a = new Browser(ip())
    const r = await a.call(j, code, "POST", { nickname: "  Ana  " })
    expect(r.res.status).toBe(201); expect(r.json.view.role).toBe("seat"); expect(r.json.view.me.nickname).toBe("Ana")
    expect(r.setCookie[0]).toMatch(new RegExp(`^uxc-room-seat-${code}=`)); expect(r.setCookie[0]).toMatch(/HttpOnly/)
    const again = await a.call(j, code, "POST", { nickname: "Otro" })
    expect(again.res.status).toBe(200); expect(again.json.view.me.nickname).toBe("Ana"); expect(again.setCookie).toHaveLength(0)
    const dup = await new Browser(ip()).call(j, code, "POST", { nickname: "ＡＮＡ" }) // fullwidth -> NFKC "ANA"
    expect(dup.res.status).toBe(409); expect(dup.json.error).toBe("nickname_taken")
    for (const bad of ["", "   ", "x".repeat(33), "\u0000​", 5, null]) {
      const e = await new Browser(ip()).call(j, code, "POST", { nickname: bad })
      expect(e.json.error).toBe("nickname_invalid")
    }
    // control chars are stripped, not stored
    const ctl = await new Browser(ip()).call(j, code, "POST", { nickname: "Be\u0007a" })
    expect(ctl.json.view.me.nickname).toBe("Be a")
    // teacher testing in the same browser gets a seat
    const hostAsSeat = await t.call(j, code, "POST", { nickname: "Profe" })
    expect(hostAsSeat.res.status).toBe(201)
    // lock
    expect((await new Browser(ip()).call(lock as unknown as Handler, code, "POST", { locked: true })).json.error).toBe("not_host")
    expect((await t.call(lock as unknown as Handler, code, "POST", { locked: true })).json.view.locked).toBe(true)
    expect((await new Browser(ip()).call(j, code, "POST", { nickname: "Tarde" })).json.error).toBe("room_locked")
    await t.call(lock as unknown as Handler, code, "POST", { locked: false })
    // fill to 40 (Ana, Be a, Profe already seated = 3)
    for (let i = 0; i < 37; i++) expect((await new Browser(ip()).call(j, code, "POST", { nickname: `s${i}` })).res.status).toBe(201)
    expect((await new Browser(ip()).call(j, code, "POST", { nickname: "extra" })).json.error).toBe("room_full")
  })

  it("a seat of room A is not a seat of room B (cookies are per room)", async () => {
    const t = new Browser(ip()), a = new Browser(ip())
    const c1 = await newRoom(t), c2 = await newRoom(t)
    await a.call(join as unknown as Handler, c1, "POST", { nickname: "Ana" })
    expect((await a.call(getRoom as unknown as Handler, c2, "GET")).json.role).toBe("none")
    // host of room 1 is not host of room 2 even carrying both cookies
    const other = new Browser(ip()); const c3 = await newRoom(other)
    t.jar.set(`uxc-room-host-${c3}`, t.jar.get(`uxc-room-host-${c1}`)!)
    expect((await t.call(getRoom as unknown as Handler, c3, "GET")).json.role).toBe("none")
  })

  it("rate limits: create 5/min per IP; window slides", async () => {
    const c = new Browser("9.9.9.9")
    for (let i = 0; i < 5; i++) expect((await c.call(create as unknown as Handler, "-", "POST", { challenge })).res.status).toBe(201)
    const lim = await c.call(create as unknown as Handler, "-", "POST", { challenge })
    expect(lim.res.status).toBe(429); expect(lim.json.error).toBe("rate_limited"); expect(lim.res.headers.get("retry-after")).toBeTruthy()
    vi.setSystemTime(new Date(Date.now() + 61_000))
    expect((await c.call(create as unknown as Handler, "-", "POST", { challenge })).res.status).toBe(201)
  })

  it("join limit is per room + IP (120/min), see repair.test.ts for the NAT case", async () => {
    const t = new Browser(ip()); const code = await newRoom(t)
    const nat = "8.8.8.8"; let last = 0
    for (let i = 0; i < 121; i++) last = (await new Browser(nat).call(join as unknown as Handler, code, "POST", { nickname: `n${i}` })).res.status
    expect(last).toBe(429) // 41st+ join gets room_full (409) first only if the limit is not reached; 429 wins at 121
  })
})
