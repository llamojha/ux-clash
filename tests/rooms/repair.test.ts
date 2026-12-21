import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { Browser, challenge, ip, newRoom, type Handler } from "./helpers"
import { POST as create } from "@/app/api/rooms/route"
import { POST as join } from "@/app/api/rooms/[code]/join/route"
import { POST as submit } from "@/app/api/rooms/[code]/submit/route"
import { POST as start } from "@/app/api/rooms/[code]/start/route"
import { buildSrcdoc } from "@/lib/srcdoc"
import { sanitizeCss } from "@/lib/sanitize"

const H = (f: unknown) => f as Handler

describe("repair M1: join limit behind one NAT", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T10:00:00Z")) })
  afterEach(() => { vi.useRealTimers() })

  it("40 students from one IP all join within a minute", async () => {
    const host = new Browser(ip()); const code = await newRoom(host)
    const statuses: number[] = []
    for (let i = 0; i < 40; i++) statuses.push((await new Browser("8.8.8.8").call(H(join), code, "POST", { nickname: `n${i}` })).res.status)
    expect(statuses.filter((s) => s === 201)).toHaveLength(40)
  })

  it("the join budget is per room + IP: a flood on one room does not block another room", async () => {
    const h1 = new Browser(ip()); const c1 = await newRoom(h1)
    const h2 = new Browser(ip()); const c2 = await newRoom(h2)
    let last = 0
    for (let i = 0; i < 125; i++) last = (await new Browser("7.7.7.7").call(H(join), c1, "POST", { nickname: `x${i}` })).res.status
    expect([409, 429]).toContain(last) // room is full (409) or limited (429), never unbounded
    expect((await new Browser("7.7.7.7").call(H(join), c2, "POST", { nickname: "ok" })).res.status).toBe(201)
  })

  it("create stays 5/min per IP", async () => {
    const c = new Browser("9.9.9.1")
    for (let i = 0; i < 5; i++) expect((await c.call(H(create), "-", "POST", { challenge })).res.status).toBe(201)
    expect((await c.call(H(create), "-", "POST", { challenge })).res.status).toBe(429)
  })
})

describe("repair M2: CSS cannot break out of <style>; per-call nonce", () => {
  const payloads = [
    "a{}</style><script nonce=uxc-tw>alert(1)</script><style>",
    "a{}</STYLE><script>alert(1)</script>",
    "a{}</style\n><script>alert(1)</script>",
    "a{}</style\t/><script>alert(1)</script>",
    "a{}</style ><img src=x onerror=alert(1)>",
    "a{}</sty\\6c e><script>x</script>", // CSS escape: still not an end tag for the HTML tokenizer, must not matter
    "a{}<!--</style><script>x</script>-->",
  ]
  for (const css of payloads) {
    it(`no markup survives: ${JSON.stringify(css).slice(0, 50)}`, () => {
      const doc = buildSrcdoc("<p>x</p>", css)
      const afterStyle = doc.slice(doc.indexOf("<style>") + 7, doc.indexOf("</style>"))
      expect(afterStyle).not.toMatch(/<[a-z!\/?]/i) // nothing inside <style> can open a tag
      expect(doc.match(/<\/style/gi)).toHaveLength(1) // only our own closing tag
      expect(doc.match(/<script/gi)).toHaveLength(1) // only the Tailwind loader
      expect(doc).not.toMatch(/<img/i)
    })
  }
  it("legit CSS (media range syntax, strings) is kept", () => {
    expect(sanitizeCss("@media (width < 600px){a{content:\"a<b\"}}")).toContain("(width < 600px)")
  })
  it("the nonce is random per call and CSP + script tag agree", () => {
    const a = buildSrcdoc("", ""); const b = buildSrcdoc("", "")
    const n = (d: string) => d.match(/<script nonce="([^"]+)"/)![1]
    expect(n(a)).not.toBe(n(b))
    expect(n(a)).not.toBe("uxc-tw")
    expect(n(a).length).toBeGreaterThanOrEqual(16)
    expect(a).toContain(`script-src 'nonce-${n(a)}'`)
  })
  it("a normal (non-room) submission still renders: Tailwind loader + styles + body", () => {
    const d = buildSrcdoc('<div class="p-4">hola</div>', "body{margin:0}")
    expect(d).toContain('src="/tailwind/tailwindcss-browser-4.3.5.js"')
    expect(d).toContain("<style>body{margin:0}</style>")
    expect(d).toContain('<div class="p-4">hola</div>')
  })
})

describe("repair M3: HTML complexity cap before sanitising", () => {
  it("13,000 <b> is rejected fast on submit and on create", async () => {
    const host = new Browser(ip()); const code = await newRoom(host)
    const s = new Browser(ip()); await s.call(H(join), code, "POST", { nickname: "A" })
    await host.call(H(start), code, "POST", {})
    const bomb = "<b>".repeat(13_000)
    let t = performance.now()
    const r = await s.call(H(submit), code, "POST", { html: bomb, css: "" })
    expect(r.res.status).toBe(400); expect(r.json.error).toBe("invalid_input"); expect(r.json.field).toBe("html")
    expect(performance.now() - t).toBeLessThan(1000)
    t = performance.now()
    const c = await new Browser(ip()).call(H(create), "-", "POST", { challenge: { ...challenge, template_html: bomb } })
    expect(c.res.status).toBe(400)
    expect(performance.now() - t).toBeLessThan(1000)
  })
  it("deep nesting is rejected, ordinary pages pass", async () => {
    const host = new Browser(ip()); const code = await newRoom(host)
    const s = new Browser(ip()); await s.call(H(join), code, "POST", { nickname: "A" })
    await host.call(H(start), code, "POST", {})
    const deep = "<div>".repeat(60) + "x" + "</div>".repeat(60)
    expect((await s.call(H(submit), code, "POST", { html: deep, css: "" })).res.status).toBe(400)
    const page = '<main class="p-8"><h1>Hola</h1>' + '<div class="card"><p>texto</p><img src="data:,x" alt=""></div>'.repeat(100) + "</main>"
    expect((await s.call(H(submit), code, "POST", { html: page, css: "a{}" })).res.status).toBe(200)
  })
})

describe("repair lows: S1 rejected calls are not recorded; S4 host votes hidden before voting", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-23T10:00:00Z")) })
  afterEach(() => { vi.useRealTimers() })

  it("a flood of rejected calls does not extend the window", async () => {
    const c = new Browser("6.6.6.6")
    for (let i = 0; i < 5; i++) expect((await c.call(H(create), "-", "POST", { challenge })).res.status).toBe(201)
    vi.setSystemTime(new Date(Date.now() + 30_000))
    for (let i = 0; i < 20; i++) expect((await c.call(H(create), "-", "POST", { challenge })).res.status).toBe(429)
    vi.setSystemTime(new Date(Date.now() + 31_000)) // 61 s after the five accepted calls
    expect((await c.call(H(create), "-", "POST", { challenge })).res.status).toBe(201)
  })

  it("host poll view has votes: null (not 0) while the room is open", async () => {
    const { GET: getRoom } = await import("@/app/api/rooms/[code]/route")
    const host = new Browser(ip()); const code = await newRoom(host)
    const s = new Browser(ip()); await s.call(H(join), code, "POST", { nickname: "A" })
    await host.call(H(start), code, "POST", {})
    await s.call(H(submit), code, "POST", { html: "<p>x</p>", css: "" })
    const v = await host.call(H(getRoom), code, "GET")
    expect(v.json.submissions).toHaveLength(1)
    expect(v.json.submissions[0].votes).toBeNull()
  })
})
