#!/usr/bin/env node
// HTTP check of the rooms API with separate cookie jars (one per "browser").
// Usage: BASE_URL=http://127.0.0.1:3000 node scripts/verify-rooms.mjs
// Server must run with UXC_ROOMS_ENABLED=true. Time-based rules are covered by tests/rooms.
const BASE = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "")
const ORIGIN = new URL(BASE).origin
let failures = 0
const ok = (cond, msg) => {
  if (!cond) failures++
  console.log(`  ${cond ? "ok  " : "FAIL"} ${msg}`)
}

class Browser {
  constructor(label) {
    this.label = label
    this.jar = new Map()
  }
  async req(method, path, body, headers = {}) {
    const post = method === "POST"
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: {
        "x-forwarded-for": this.label,
        cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(post ? { origin: ORIGIN, "content-type": "application/json" } : {}),
        ...headers,
      },
      body: post ? JSON.stringify(body ?? {}) : undefined,
    })
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";")
      const i = kv.indexOf("=")
      this.jar.set(kv.slice(0, i), kv.slice(i + 1))
    }
    const json = await res.json().catch(() => null)
    return { status: res.status, json, headers: res.headers }
  }
}

const run = Date.now() % 250
const mk = () => new Browser(`10.9.${run}.${1 + Math.floor(Math.random() * 200)}`)
const [teacher, ana, bea, cai, stranger] = [mk(), mk(), mk(), mk(), mk()]
const challenge = {
  title: "Verificacion",
  scenario: "Disena una pagina.",
  objective: "Que se entienda.",
  constraints: "",
  viewport: "desktop",
  template_html: "<h1>Hola</h1>",
  template_css: "h1{color:#111}",
}

console.log(`verify-rooms against ${BASE}`)
const created = await teacher.req("POST", "/api/rooms", { challenge, duration_seconds: 300, voting_seconds: 60 })
const code = created.json?.code
ok(created.status === 201 && /^[A-HJ-NP-Z2-9]{6}$/.test(code ?? ""), "create room -> 201 + code")
if (!code) process.exit(1)
const R = (p = "") => `/api/rooms/${code}${p}`
ok(created.headers.get("cache-control") === "no-store", "no-store")
ok((created.headers.get("vary") ?? "").toLowerCase().includes("cookie"), "Vary: Cookie")
const sc = created.headers.getSetCookie().join("\n")
ok(/HttpOnly/.test(sc) && /SameSite=Lax/i.test(sc) && /Path=\/api\/rooms/.test(sc), "host cookie attributes")

const cross = await stranger.req("POST", "/api/rooms", { challenge }, { origin: "https://other.invalid" })
ok(cross.json?.error === "bad_origin", "cross-origin refused")
ok((await stranger.req("POST", "/api/rooms", {}, { "content-type": "text/plain" })).status === 415, "non-JSON refused")
ok((await stranger.req("GET", "/api/rooms/ZZZZZZ")).status === 404, "unknown room -> 404")

const crew = [
  [ana, "Ana"],
  [bea, "Bea"],
  [cai, "Cai"],
]
for (const [b, n] of crew) {
  const j = await b.req("POST", R("/join"), { nickname: n })
  ok(j.status === 201 && j.json?.view?.role === "seat", `${n} joins`)
}
ok((await stranger.req("POST", R("/join"), { nickname: "ANA" })).json?.error === "nickname_taken", "duplicate nickname refused")
ok((await ana.req("POST", R("/join"), { nickname: "Otro" })).status === 200, "re-join idempotent")
ok((await ana.req("POST", R("/start"), {})).json?.error === "not_host", "seat cannot start")
ok((await ana.req("POST", R("/submit"), { html: "x", css: "" })).json?.error === "bad_phase", "no submit in lobby")
ok((await teacher.req("POST", R("/start"), {})).json?.view?.phase === "open", "host starts")

for (const [b, n] of crew) {
  const s = await b.req("POST", R("/submit"), { html: `<p>${n}</p><b onclick="x()">k</b>`, css: "p{color:red}" })
  ok(s.status === 200 && s.json?.ok, `${n} submits`)
}
ok((await stranger.req("POST", R("/submit"), { html: "x", css: "" })).status === 401, "no cookie cannot submit")
const own = (await ana.req("GET", R())).json
ok(!/onclick/.test(own?.my_submission?.html ?? "onclick"), "html sanitised on write")
ok(own?.submissions?.length === 0, "others hidden during open")
const hv = (await teacher.req("GET", R())).json
ok(hv?.role === "host" && hv?.submissions?.length === 3, "host sees 3 submissions")
ok(!/hash/i.test(JSON.stringify(hv)), "no credential hashes in view")
ok((await ana.req("GET", R("/gallery"))).json?.submissions?.length === 0, "gallery empty for seats before voting")

ok((await teacher.req("POST", R("/phase"), { to: "voting" })).json?.view?.phase === "voting", "host opens voting")
const subs = (await ana.req("GET", R("/gallery"))).json?.submissions ?? []
ok(subs.length === 3 && subs.every((s) => typeof s.html === "string"), "gallery has 3 designs")
const by = Object.fromEntries(subs.map((s) => [s.nickname, s]))
const V = (b, who) => b.req("POST", R("/vote"), { submission_id: by[who].id })
ok((await V(ana, "Ana")).json?.error === "own_submission", "cannot vote own design")
ok((await V(ana, "Bea")).json?.voted === true, "Ana votes Bea")
ok((await V(cai, "Bea")).json?.voted === true, "Cai votes Bea")
ok((await V(bea, "Cai")).json?.voted === true, "Bea votes Cai")
ok((await V(bea, "Cai")).json?.voted === false, "vote toggles off")
ok((await V(stranger, "Bea")).status === 401, "no cookie cannot vote")
ok((await V(teacher, "Bea")).status === 401, "host cannot vote")
ok((await teacher.req("GET", R())).json?.submissions?.find((s) => s.nickname === "Bea")?.votes === 2, "host sees counts")
ok((await ana.req("GET", R())).json?.submissions?.every((s) => s.votes === null), "seats see no counts before close")

ok((await teacher.req("POST", R("/phase"), { to: "closed" })).json?.view?.phase === "closed", "host closes")
const fin = (await ana.req("GET", R())).json?.submissions ?? []
ok(fin[0]?.nickname === "Bea" && fin[0]?.rank === 1 && fin[0]?.votes === 2, "ranking: Bea first")
ok((await V(ana, "Bea")).json?.error === "bad_phase", "no votes after close")

console.log(failures ? `\n${failures} check(s) FAILED` : "\nALL CHECKS PASSED")
process.exit(failures ? 1 : 0)
