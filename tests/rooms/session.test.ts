/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Browser, ip, newRoom, type Handler } from "./helpers"
import { GET as getRoom } from "@/app/api/rooms/[code]/route"
import { POST as join } from "@/app/api/rooms/[code]/join/route"
import { POST as start } from "@/app/api/rooms/[code]/start/route"
import { POST as phase } from "@/app/api/rooms/[code]/phase/route"
import { POST as submit } from "@/app/api/rooms/[code]/submit/route"
import { POST as vote } from "@/app/api/rooms/[code]/vote/route"
import { GET as gallery } from "@/app/api/rooms/[code]/gallery/route"

describe("rooms API: submit, vote, phases (memory store)", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T10:00:00Z")) })
  afterEach(() => { vi.useRealTimers() })
  it("view visibility: roles, hidden submissions, hashes never leak", async () => {
    const t = new Browser(ip()), a = new Browser(ip()), b = new Browser(ip()), nobody = new Browser(ip())
    const code = await newRoom(t)
    await a.call(join as unknown as Handler, code, "POST", { nickname: "Ana" })
    await b.call(join as unknown as Handler, code, "POST", { nickname: "Bea" })
    const g = getRoom as unknown as Handler
    expect((await nobody.call(g, code, "GET")).json.role).toBe("none")
    expect((await a.call(submit as unknown as Handler, code, "POST", { html: "x", css: "y" })).json.error).toBe("bad_phase") // lobby
    expect((await a.call(start as unknown as Handler, code, "POST")).json.error).toBe("not_host")
    expect((await nobody.call(start as unknown as Handler, code, "POST")).json.error).toBe("not_host")
    const st = await t.call(start as unknown as Handler, code, "POST")
    expect(st.json.view.phase).toBe("open")
    expect(Date.parse(st.json.view.submit_until) - Date.parse(st.json.view.starts_at)).toBe(1800_000)
    expect((await t.call(start as unknown as Handler, code, "POST")).json.error).toBe("bad_phase")
    const sub = await a.call(submit as unknown as Handler, code, "POST", { html: "<p>A</p><script>1</script>", css: "@import url(x.css); p{}" })
    expect(sub.json.ok).toBe(true)
    const va = (await a.call(g, code, "GET")).json
    expect(va.my_submission.html).toBe("<p>A</p>"); expect(va.submissions).toEqual([])
    expect(va.my_submission.css).toBe(" p{}")
    const vb = (await b.call(g, code, "GET")).json
    expect(vb.my_submission).toBeNull(); expect(vb.submissions).toEqual([])
    expect(vb.seats.every((s: any) => s.submitted === false)).toBe(true)
    const vh = (await t.call(g, code, "GET")).json
    expect(vh.seats.find((s: any) => s.nickname === "Ana").submitted).toBe(true)
    expect(vh.submissions).toHaveLength(1); expect(vh.submissions[0].html).toBeUndefined()
    expect((await nobody.call(gallery as unknown as Handler, code, "GET")).json.error).toBe("no_seat")
    expect((await b.call(gallery as unknown as Handler, code, "GET")).json.submissions).toEqual([]) // not yet
    expect(JSON.stringify([va, vb, vh])).not.toMatch(/hash|token/i)
  })

  it("full class: deadline, voting rules, ranking, auto-close", async () => {
    const t = new Browser(ip()), a = new Browser(ip()), b = new Browser(ip()), c = new Browser(ip())
    const code = await newRoom(t, { duration_seconds: 300, voting_seconds: 60 })
    for (const [br, n] of [[a, "Ana"], [b, "Bea"], [c, "Cai"]] as const) await br.call(join as unknown as Handler, code, "POST", { nickname: n })
    await t.call(start as unknown as Handler, code, "POST")
    for (const br of [a, b, c]) expect((await br.call(submit as unknown as Handler, code, "POST", { html: "<p>x</p>", css: "" })).json.ok).toBe(true)
    // resubmit overwrites
    await a.call(submit as unknown as Handler, code, "POST", { html: "<p>v2</p>", css: "" })
    expect((await t.call(getRoom as unknown as Handler, code, "GET")).json.submissions).toHaveLength(3)
    expect((await t.call(vote as unknown as Handler, code, "POST", {})).json.error).toBe("no_seat") // host cannot vote
    // deadline by server time
    vi.setSystemTime(new Date("2026-12-23T10:05:01Z"))
    const late = await a.call(submit as unknown as Handler, code, "POST", { html: "late", css: "" })
    expect(late.res.status).toBe(409); expect(late.json.error).toBe("time_up")
    expect((await a.call(getRoom as unknown as Handler, code, "GET")).json.my_submission.html).toBe("<p>v2</p>")
    // voting
    expect((await a.call(phase as unknown as Handler, code, "POST", { to: "voting" })).json.error).toBe("not_host")
    expect((await t.call(phase as unknown as Handler, code, "POST", { to: "lobby" })).json.error).toBe("invalid_input")
    const pv = await t.call(phase as unknown as Handler, code, "POST", { to: "voting" })
    expect(pv.json.view.phase).toBe("voting")
    const gal = (await a.call(gallery as unknown as Handler, code, "GET")).json
    expect(gal.submissions).toHaveLength(3)
    expect(gal.submissions.every((s: any) => s.votes === null && s.rank === null)).toBe(true)
    const mine = gal.submissions.find((s: any) => s.mine)
    const bea = gal.submissions.find((s: any) => s.nickname === "Bea")
    const cai = gal.submissions.find((s: any) => s.nickname === "Cai")
    const V = vote as unknown as Handler
    expect((await a.call(V, code, "POST", { submission_id: mine.id })).json.error).toBe("own_submission")
    expect((await a.call(V, code, "POST", { submission_id: "nope" })).json.error).toBe("invalid_input")
    expect((await a.call(V, code, "POST", { submission_id: "00000000-0000-4000-8000-000000000000" })).json.error).toBe("no_submission")
    expect((await a.call(V, code, "POST", { submission_id: bea.id })).json.voted).toBe(true)
    expect((await c.call(V, code, "POST", { submission_id: bea.id })).json.voted).toBe(true)
    expect((await b.call(V, code, "POST", { submission_id: cai.id })).json.voted).toBe(true)
    expect((await b.call(V, code, "POST", { submission_id: cai.id })).json.voted).toBe(false) // toggle
    expect((await b.call(V, code, "POST", { submission_id: cai.id })).json.voted).toBe(true)
    expect((await b.call(submit as unknown as Handler, code, "POST", { html: "z", css: "" })).json.error).toBe("bad_phase")
    expect((await new Browser(ip()).call(join as unknown as Handler, code, "POST", { nickname: "Tarde" })).json.error).toBe("bad_phase")
    const hostView = (await t.call(getRoom as unknown as Handler, code, "GET")).json
    expect(hostView.submissions.find((s: any) => s.nickname === "Bea").votes).toBe(2)
    const aView = (await a.call(getRoom as unknown as Handler, code, "GET")).json
    expect(aView.submissions.find((s: any) => s.nickname === "Bea")).toMatchObject({ voted: true, votes: null })
    // auto close after voting_until; ranking visible
    vi.setSystemTime(new Date("2026-12-23T10:06:05Z"))
    expect((await c.call(V, code, "POST", { submission_id: cai.id })).json.error).toBe("bad_phase")
    const closed = (await a.call(getRoom as unknown as Handler, code, "GET")).json
    expect(closed.phase).toBe("closed")
    expect(closed.submissions.map((s: any) => [s.nickname, s.votes, s.rank])).toEqual([["Bea", 2, 1], ["Cai", 1, 2], ["Ana", 0, 3]])
    // expiry
    vi.setSystemTime(new Date("2026-12-24T10:00:01Z"))
    const exp = await a.call(getRoom as unknown as Handler, code, "GET")
    expect(exp.res.status).toBe(410); expect(exp.json.error).toBe("room_expired")
  })

  it("skipping voting: open -> closed by host; host cannot jump lobby -> closed", async () => {
    const t = new Browser(ip())
    const code = await newRoom(t)
    expect((await t.call(phase as unknown as Handler, code, "POST", { to: "closed" })).json.error).toBe("bad_phase")
    await t.call(start as unknown as Handler, code, "POST")
    expect((await t.call(phase as unknown as Handler, code, "POST", { to: "closed" })).json.view.phase).toBe("closed")
  })

  it("rate limits: submit 6/min per seat (not per IP); window slides", async () => {
    // submit per seat (not per IP: classroom NAT)
    const t = new Browser(ip()); const code = await newRoom(t)
    const nat = "7.7.7.7"
    const s1 = new Browser(nat), s2 = new Browser(nat)
    await s1.call(join as unknown as Handler, code, "POST", { nickname: "A" }); await s2.call(join as unknown as Handler, code, "POST", { nickname: "B" })
    await t.call(start as unknown as Handler, code, "POST")
    for (let i = 0; i < 6; i++) expect((await s1.call(submit as unknown as Handler, code, "POST", { html: "x", css: "" })).res.status).toBe(200)
    expect((await s1.call(submit as unknown as Handler, code, "POST", { html: "x", css: "" })).json.error).toBe("rate_limited")
    expect((await s2.call(submit as unknown as Handler, code, "POST", { html: "x", css: "" })).res.status).toBe(200)
  })

  it("submit caps: >40k html or css -> invalid_input, non-string rejected", async () => {
    const t = new Browser(ip()), a = new Browser(ip()); const code = await newRoom(t)
    await a.call(join as unknown as Handler, code, "POST", { nickname: "Ana" }); await t.call(start as unknown as Handler, code, "POST")
    const S = submit as unknown as Handler
    expect((await a.call(S, code, "POST", { html: "x".repeat(40_001), css: "" })).json.field).toBe("html")
    expect((await a.call(S, code, "POST", { html: "", css: "x".repeat(40_001) })).json.field).toBe("css")
    expect((await a.call(S, code, "POST", { html: 5 })).json.error).toBe("invalid_input")
    expect((await a.call(S, code, "POST", { html: "x".repeat(40_000), css: "y".repeat(40_000) })).json.ok).toBe(true)
  })
})
