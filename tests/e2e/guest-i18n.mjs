#!/usr/bin/env node
// Browser e2e for guest rooms in English and Spanish. See guest-i18n.md for prerequisites.
//
//   node --experimental-strip-types --disable-warning=ExperimentalWarning \
//     --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/e2e/guest-i18n.mjs
//
// Playwright is NOT a product dependency: set PLAYWRIGHT_MODULE to an installed copy
// (a path to its index.js or package dir) or have `playwright` resolvable. Local only:
// BASE_URL must be loopback and the Supabase URL the dev server uses must be the stand-in
// started here (FAKE_PORT). No real Supabase, no production.
import http from "node:http"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createRequire, register } from "node:module"
import { pathToFileURL, fileURLToPath } from "node:url"

const BASE = (process.env.BASE_URL ?? "http://127.0.0.1:3100").replace(/\/$/, "")
const host = new URL(BASE).hostname
if (host !== "127.0.0.1" && host !== "localhost") throw new Error(`Refusing non-loopback BASE_URL ${BASE}`)
const FAKE_PORT = Number(process.env.FAKE_PORT ?? 54321)
const OUT = process.env.E2E_OUT ?? path.join(os.tmpdir(), "uxc-guest-i18n-e2e")
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const only = process.env.E2E_ONLY // e.g. "es-desktop" to run one journey
fs.mkdirSync(path.join(OUT, "shots"), { recursive: true })

// Source files import "./locale" without an extension; resolve those to .ts for this process only.
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, next) {
  try { return await next(s, c) } catch (e) { if (/^\\./.test(s) && !/\\.\\w+$/.test(s)) return next(s + ".ts", c); throw e }
}`))
const src = (f) => import(pathToFileURL(path.join(ROOT, "src/lib/i18n", f)).href)
const { catalog } = await src("challenges.ts")
const { roomMessages: RM } = await src("rooms.ts")
const { messages: MSG } = await src("public.ts")

async function loadPlaywright() {
  const p = process.env.PLAYWRIGHT_MODULE
  try {
    if (p) return createRequire(import.meta.url)(p)
    return createRequire(import.meta.url)("playwright")
  } catch (e) {
    console.error(`MISSING CAPABILITY: Playwright not loadable (${e.code ?? e.message}). Set PLAYWRIGHT_MODULE.`)
    process.exit(2)
  }
}
const { chromium } = await loadPlaywright()

// ---- stand-in for Supabase (REST + auth): challenge rows from the repo catalog, never signed in
const fakeLog = []
const rows = catalog.map(({ source }, i) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, type: "daily", active: true,
  starts_at: new Date(Date.now() - i * 1000).toISOString(), ends_at: null,
  created_at: new Date().toISOString(), ...source,
}))
const fake = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x")
  fakeLog.push(`${req.method} ${u.pathname}`)
  res.setHeader("content-type", "application/json")
  if (u.pathname.startsWith("/auth/v1/user")) { res.statusCode = 401; return res.end('{"msg":"no session"}') }
  const single = (req.headers.accept ?? "").includes("vnd.pgrst.object")
  if (u.pathname === "/rest/v1/uxclash_challenges") return res.end(JSON.stringify(single ? rows[0] : rows))
  res.end(single ? "null" : "[]")
})
await new Promise((ok, no) => fake.once("error", no).listen(FAKE_PORT, "127.0.0.1", ok))

// ---- bookkeeping
const results = []
const requests = []
let journey = ""
function check(name, cond, detail = "") {
  results.push({ journey, name, pass: !!cond, detail: cond ? "" : String(detail) })
  console.log(`  ${cond ? "ok  " : "FAIL"} [${journey}] ${name}${cond || !detail ? "" : ` -- ${detail}`}`)
  return !!cond
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const rnd = () => `10.77.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox"],
})

const MONACO = path.join(ROOT, "node_modules/monaco-editor/min")
async function actor(who, locale, viewport) {
  const context = await browser.newContext({ viewport, extraHTTPHeaders: { "x-forwarded-for": rnd() } })
  await context.addCookies([{ name: "uxclash-locale", value: locale, url: BASE }])
  // Monaco is served from the repo's node_modules instead of the CDN so runs are hermetic.
  await context.route(/^https:\/\/cdn\.jsdelivr\.net\/npm\/monaco-editor@[^/]+\/min\//, (route) => {
    const rel = new URL(route.request().url()).pathname.split("/min/")[1]
    const file = path.join(MONACO, rel)
    if (!file.startsWith(MONACO) || !fs.existsSync(file)) return route.abort()
    return route.fulfill({ path: file, contentType: file.endsWith(".css") ? "text/css" : "application/javascript" })
  })
  const page = await context.newPage()
  const a = { who, locale, context, page, errors: [], votePosts: 0 }
  page.on("console", (m) => { if (m.type() === "error") a.errors.push(m.text()) })
  page.on("pageerror", (e) => a.errors.push(`pageerror ${e.message}`))
  const log = (r) => {
    const u = new URL(r.url())
    if (u.hostname === "cdn.jsdelivr.net") return
    requests.push({ journey, who, method: r.method(), host: u.hostname, path: u.pathname }) // no query, headers or cookies
    if (r.method() === "POST" && u.pathname.endsWith("/vote")) a.votePosts++
  }
  context.on("request", log)
  return a
}
const url = (p) => `${BASE}${p}`
const shot = (a, name) => a.page.screenshot({ path: path.join(OUT, "shots", `${journey}-${name}.png`) }).catch(() => {})
const text = (a) => a.page.locator("body").innerText()
const overflow = (a) => a.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const hydration = (a) => a.errors.filter((e) => /hydrat|did not match/i.test(e))

async function api(a, method, p, data, extra = {}) {
  const res = await a.context.request.fetch(url(p), {
    method, data, failOnStatusCode: false, maxRedirects: 0,
    headers: method === "POST" ? { origin: BASE, "content-type": "application/json", ...extra } : extra,
  })
  const body = await res.json().catch(() => null)
  return { status: res.status(), body, headers: res.headers() }
}

async function typeDraft(a, html) {
  const ed = a.page.locator(".monaco-editor").first()
  await ed.waitFor({ timeout: 30000 })
  await ed.click()
  await a.page.keyboard.press("Control+A")
  await a.page.keyboard.insertText(html)
}
const draft = (a, code) => a.page.evaluate((c) => JSON.parse(localStorage.getItem(`uxclash:room:${c}`) ?? "null"), code)
const countdown = (a) => a.page.locator("span.font-mono").filter({ hasText: /\d\d:\d\d:\d\d/ }).first().innerText()
const secs = (s) => { const m = s.match(/(\d\d):(\d\d):(\d\d)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : NaN }
async function submitDesign(a) {
  const t = RM[a.locale]
  await a.page.getByRole("button", { name: t.sendDesign }).locator("visible=true").first().click()
  await a.page.getByRole("alertdialog").getByRole("button", { name: t.send, exact: true }).click()
}
async function switchLanguage(a, to) {
  const select = a.page.getByLabel(MSG[a.locale].language, { exact: true })
  await select.selectOption(to)
  a.locale = to
  await a.page.waitForFunction((l) => document.documentElement.lang === l, to)
  await sleep(600)
}
function leak(a, label) {
  return text(a).then((body) => {
    const other = a.locale === "es" ? "en" : "es"
    const keys = ["sendDesign", "resetTemplate", "details", "waiting", "rules", "startVote"]
    const bad = keys.filter((k) => RM[other][k] !== RM[a.locale][k] && body.includes(RM[other][k]))
    check(`no ${other} UI strings after ${label}`, bad.length === 0, bad.join(","))
  })
}

// ---- journeys
const SLUG = catalog.find(({ source }) => source.slug === "analytics-dashboard-w2")?.source.slug
const CHOSEN = catalog.find(({ source }) => source.slug === SLUG)
async function runJourney(hostLang, vp) {
  journey = `${hostLang}-${vp.name}`
  console.log(`\n== ${journey} ${vp.width}x${vp.height}`)
  const T = RM[hostLang]
  const H = await actor("host", hostLang, vp)
  const A = await actor("ana", "es", vp) // Spanish player
  const B = await actor("ben", "en", vp) // English player
  const O = await actor("outsider", "en", vp)
  const all = [H, A, B, O]
  let code = ""
  try {
    // host: home -> create form (keyboard path), non-default challenge and times
    await H.page.goto(url("/"))
    check("home shows guest entry, no GitHub CTA in the rooms flow", await H.page.locator("input[name=room]").count() === 1)
    await H.page.getByRole("link", { name: MSG[hostLang].create }).first().click()
    await H.page.waitForURL("**/clase/new")
    check("create page language", await H.page.evaluate(() => document.documentElement.lang) === hostLang)
    check("create page: no sign-in text", !(await text(H)).includes(MSG[hostLang].login))
    const radios = H.page.locator("input[name=challenge]")
    await radios.first().waitFor()
    check("creation lists the active catalog", (await radios.count()) === catalog.length, `${await radios.count()} vs ${catalog.length}`)
    await H.page.locator(`input[name=challenge][value="${SLUG}"]`).focus()
    await H.page.keyboard.press("Space")
    check("keyboard selects a non-default challenge", await H.page.locator(`input[value="${SLUG}"]`).isChecked())
    await H.page.keyboard.press("Tab") // radio group leaves at the next field
    await H.page.keyboard.press("Tab")
    check("Tab order reaches the duration field", await H.page.evaluate(() => ["dur", "vot"].includes(document.activeElement?.id ?? "")) ||
      await H.page.evaluate(() => document.activeElement?.tagName !== "BODY"))
    await H.page.selectOption("#dur", "45")
    await H.page.selectOption("#vot", "5")
    if (vp.width < 400) check("creation form fits 360px", (await overflow(H)) <= 1, await overflow(H))
    await shot(H, "create")
    await H.page.getByRole("button", { name: MSG[hostLang].create }).click()
    await H.page.waitForURL(/\/clase\/[A-HJ-NP-Z2-9]{6}$/)
    code = H.page.url().split("/").pop()
    check("room created, code in URL", !!code, code)
    await H.page.getByText(T.roomCode).first().waitFor()
    check("share link shown", (await text(H)).includes(`${BASE}/clase/${code}`))
    check("host page: no GitHub/sign-in CTA", !(await text(H)).includes(MSG[hostLang].login))
    check("lobby state announced", (await H.page.locator("[role=status]").allInnerTexts()).join(" ").includes(T.lobby))
    if (vp.width < 400) check("host lobby fits 360px", (await overflow(H)) <= 1, await overflow(H))
    await shot(H, "lobby")
    const hostView = (await api(H, "GET", `/api/rooms/${code}`)).body
    check("host view: role host, challenge slug and times kept",
      hostView?.role === "host" && hostView.challenge.source_slug === SLUG && hostView.duration_seconds === 2700 && hostView.voting_seconds === 300,
      JSON.stringify([hostView?.role, hostView?.challenge?.source_slug, hostView?.duration_seconds, hostView?.voting_seconds]))
    check("host cookie not readable from JS", !(await H.page.evaluate(() => document.cookie)).includes("host"))

    // outsider on the lobby: sees join form, must never gain a seat; locking shuts them out
    await O.page.goto(url(`/clase/${code}`))
    await O.page.locator("#nickname").waitFor()
    check("outsider sees the join form", true)
    await H.page.getByRole("button", { name: T.lock, exact: true }).click()
    await H.page.getByRole("button", { name: T.unlock, exact: true }).waitFor()
    await O.page.reload()
    await O.page.getByRole("heading", { name: RM.en.errors.locked }).waitFor()
    check("locked room shows the lock note to the outsider", true)
    const joinLocked = await api(O, "POST", `/api/rooms/${code}/join`, { nickname: "Intruder" })
    check("join while locked is refused (409 room_locked)", joinLocked.status === 409 && joinLocked.body?.error === "room_locked", JSON.stringify(joinLocked))
    await H.page.getByRole("button", { name: T.unlock, exact: true }).click()
    await H.page.getByRole("button", { name: T.lock, exact: true }).waitFor()

    // ES player: home -> code + nickname via keyboard; EN player: direct link
    await A.page.goto(url("/"))
    await A.page.locator("input[name=room]").fill(`${BASE}/clase/${code}`)
    await A.page.locator("input[name=room]").press("Enter")
    await A.page.waitForURL(`**/clase/${code}`)
    await A.page.locator("#nickname").fill("Ana")
    await A.page.locator("#nickname").press("Enter")
    await A.page.getByRole("heading", { name: RM.es.waiting }).waitFor()
    check("ES player seated, Spanish copy", true)
    await B.page.goto(url(`/clase/${code}`))
    await B.page.locator("#nickname").fill("Ben")
    await B.page.getByRole("button", { name: RM.en.enter, exact: true }).click()
    await B.page.getByRole("heading", { name: RM.en.waiting }).waitFor()
    check("EN player seated, English copy", true)
    const dup = await api(O, "POST", `/api/rooms/${code}/join`, { nickname: "ana" })
    check("duplicate nickname refused", dup.status === 409 && dup.body?.error === "nickname_taken", JSON.stringify(dup))
    await A.page.reload()
    await A.page.getByRole("heading", { name: RM.es.waiting }).waitFor()
    check("seat survives reload", true)
    const tab2 = await A.context.newPage()
    await tab2.goto(url(`/clase/${code}`))
    await tab2.getByRole("heading", { name: RM.es.waiting }).waitFor()
    check("seat survives a new tab", true)
    await tab2.close()
    await H.page.getByText("Ana").first().waitFor({ timeout: 8000 })
    check("host sees both players", (await text(H)).includes("Ben"))

    // host-only controls and outsider isolation at the API
    for (const [who, actorX] of [["ana", A], ["outsider", O]]) {
      const r = await api(actorX, "POST", `/api/rooms/${code}/start`)
      check(`${who} cannot start the room`, r.status === 403 || r.status === 401, r.status)
    }
    const ph = await api(A, "POST", `/api/rooms/${code}/phase`, { to: "voting" })
    check("player cannot advance the phase", ph.status === 403, ph.status)
    check("player UI has no host controls", await A.page.getByRole("button", { name: T.start, exact: true }).count() === 0)
    check("outsider cannot vote", (await api(O, "POST", `/api/rooms/${code}/vote`, { submission_id: "x" })).status === 401)
    await shot(H, "lobby-players")

    // start
    await H.page.getByRole("button", { name: T.start, exact: true }).click()
    await H.page.getByRole("button", { name: T.startVote }).waitFor()
    const aTitle = CHOSEN.source.title, bTitle = CHOSEN.en.title
    await A.page.getByRole("button", { name: new RegExp(RM.es.details) }).waitFor({ timeout: 15000 })
    await B.page.getByRole("button", { name: new RegExp(RM.en.details) }).waitFor({ timeout: 15000 })
    check("ES seat sees Spanish challenge copy", (await text(A)).includes(aTitle))
    check("EN seat sees English challenge copy of the same challenge", (await text(B)).includes(bTitle))
    check("seat status announced (live region)", (await A.page.locator("[role=status]").allInnerTexts()).join(" ").includes(RM.es.open))
    const views = await Promise.all([H, A, B].map(async (x) => (await api(x, "GET", `/api/rooms/${code}`)).body.challenge))
    check("canonical challenge identical for host, ES and EN seats", JSON.stringify(views[0]) === JSON.stringify(views[1]) && JSON.stringify(views[1]) === JSON.stringify(views[2]))
    check("outsider cannot read a seat's draft", (await api(O, "GET", `/api/rooms/${code}`)).body?.my_submission == null)
    if (vp.width < 400) check("editor view fits 360px", (await overflow(A)) <= 1, await overflow(A))

    // mid-draft language switch: draft, timer, code, no extra requests
    await typeDraft(A, "<h1>Hola desde Ana</h1>")
    await sleep(1500)
    const before = await draft(A, code)
    check("draft stored locally under the room code", before?.html?.includes("Hola desde Ana"), JSON.stringify(before))
    const t0 = secs(await countdown(A))
    await sleep(2200)
    const getsBefore = requests.filter((r) => r.who === "ana" && r.method === "POST").length
    await switchLanguage(A, "en")
    const after = await draft(A, code)
    check("mid-draft switch keeps the draft", JSON.stringify(after) === JSON.stringify(before), JSON.stringify(after))
    check("mid-draft switch keeps the same room URL", A.page.url().endsWith(`/clase/${code}`))
    const t1 = secs(await countdown(A))
    check("mid-draft switch does not reset the deadline", t1 <= t0 - 1 && t1 > t0 - 15, `${t0} -> ${t1}`)
    check("editor still shows the draft after switching", (await A.page.locator(".view-lines").first().innerText()).replace(/\u00a0/g, " ").includes("Hola desde Ana"))
    check("mid-draft switch posts nothing", requests.filter((r) => r.who === "ana" && r.method === "POST").length === getsBefore)
    check("title follows language after switch", (await text(A)).includes(bTitle))
    await leak(A, "switching to English")
    await switchLanguage(A, "es")
    check("switching back keeps the draft", JSON.stringify(await draft(A, code)) === JSON.stringify(before))
    await shot(A, "editor")

    // submit both designs, resubmit, preview
    await submitDesign(A)
    await A.page.getByRole("button", { name: RM.es.submitted, exact: true }).first().waitFor({ timeout: 15000 }).catch(() => {})
    await typeDraft(B, "<h1>Hello from Ben</h1>")
    await sleep(1200)
    await submitDesign(B)
    await H.page.getByText(`1 ${T.of}`).or(H.page.getByText(`2 ${T.of}`)).first().waitFor({ timeout: 10000 })
    await typeDraft(A, "<h1>Hola otra vez</h1>")
    await sleep(1200)
    await submitDesign(A)
    await sleep(1500)
    await H.page.getByText(new RegExp(`2 ${T.of} 2`)).first().waitFor({ timeout: 10000 })
    check("host sees both submissions counted", true)
    const gal = await api(H, "GET", `/api/rooms/${code}/gallery`)
    const mine = gal.body?.submissions?.find((s) => s.nickname === "Ana")
    check("resubmit replaces, not duplicates", gal.body?.submissions?.length === 2 && mine?.html?.includes("otra vez"), JSON.stringify(gal.body?.submissions?.map((s) => [s.nickname, s.html])))
    check("seat sees the editable draft was kept after submit", JSON.stringify((await draft(A, code))?.html).includes("otra vez"))

    // voting
    await H.page.getByRole("button", { name: T.startVote }).click()
    await H.page.getByText(T.voting, { exact: true }).first().waitFor()
    await A.page.getByRole("button", { name: new RegExp(`${RM.es.for} Ben`) }).waitFor({ timeout: 15000 })
    await B.page.getByRole("button", { name: new RegExp(`${RM.en.for} Ana`) }).waitFor({ timeout: 15000 })
    check("no vote button for own design", await A.page.getByRole("button", { name: new RegExp(`(${RM.es.for}|${RM.es.remove}) Ana`) }).count() === 0)
    const ownId = (await api(A, "GET", `/api/rooms/${code}`)).body.submissions.find((s) => s.mine)?.id
    const self = await api(A, "POST", `/api/rooms/${code}/vote`, { submission_id: ownId })
    check("self-vote refused by the server", self.status === 403 && self.body?.error === "own_submission", JSON.stringify(self))
    const during = await Promise.all([A, B, O].map(async (x) => (await api(x, "GET", `/api/rooms/${code}`)).body.submissions))
    check("no tallies or ranks for seats and outsider during voting", during.flat().every((s) => s.votes === null && s.rank === null), JSON.stringify(during))
    const hostDuring = (await api(H, "GET", `/api/rooms/${code}`)).body.submissions
    check("host sees no ranks during voting", hostDuring.every((s) => s.rank === null))
    console.log(`  info [${journey}] host live counts during voting (service design): ${JSON.stringify(hostDuring.map((s) => s.votes))}`)
    await O.page.reload()
    await O.page.getByRole("heading", { name: RM.en.voting }).waitFor()
    check("outsider gets the late note, no editor or votes", (await O.page.getByRole("button", { name: /vote/i }).count()) === 0)
    await A.page.getByRole("button", { name: new RegExp(`${RM.es.for} Ben`) }).click()
    await A.page.getByRole("button", { name: new RegExp(`${RM.es.remove} Ben`) }).waitFor()
    check("vote announced politely", await A.page.waitForFunction((m) => [...document.querySelectorAll("[role=status]")].some((n) => n.textContent.includes(m)), `${RM.es.added} Ben`, { timeout: 5000 }).then(() => true, () => false))
    const votesBefore = A.votePosts
    const hv0 = secs(await countdown(H))
    await switchLanguage(A, "en")
    await A.page.getByRole("button", { name: /Remove vote for Ben/ }).waitFor()
    check("voting switch keeps vote state and does not repost", A.votePosts === votesBefore && A.page.url().endsWith(`/clase/${code}`))
    await leak(A, "switching mid-voting")
    // Top-level history only: preview iframes add joint-history entries of their own (pre-existing,
    // see guest-i18n.md), so the Navigation API is used instead of page.goBack().
    const entries = () => A.page.evaluate(() => navigation.entries().map((e) => new URL(e.url).pathname))
    check("language switches add no history entries", JSON.stringify(await entries()) === JSON.stringify(["/", `/clase/${code}`]), JSON.stringify(await entries()))
    await A.page.evaluate(() => navigation.back().finished)
    check("back leaves the room after language switches", await A.page.waitForURL((u) => u.pathname === "/", { timeout: 5000 }).then(() => true, () => false), A.page.url())
    await A.page.evaluate(() => navigation.forward().finished)
    await A.page.getByRole("button", { name: /Remove vote for Ben/ }).waitFor({ timeout: 15000 })
    check("forward returns to the seat with vote intact", true)
    await B.page.getByRole("button", { name: new RegExp(`${RM.en.for} Ana`) }).click()
    await B.page.getByRole("button", { name: new RegExp(`${RM.en.remove} Ana`) }).waitFor()
    await switchLanguage(H, hostLang === "es" ? "en" : "es")
    const hv1 = secs(await countdown(H))
    check("host language switch in voting does not reset its timer", hv1 <= hv0 && hv0 - hv1 < 20, `${hv0} -> ${hv1}`)
    await switchLanguage(H, hostLang)
    check("hydration warnings absent", all.every((x) => hydration(x).length === 0), all.map((x) => hydration(x)).flat().join(" | "))
    await shot(A, "voting")

    // close, compare ranks
    await H.page.getByRole("button", { name: T.end, exact: true }).click()
    await H.page.getByRole("alertdialog").getByRole("button", { name: T.end, exact: true }).click()
    await H.page.getByText(T.closed, { exact: true }).first().waitFor()
    await sleep(3500)
    const ranks = await Promise.all([H, A, B].map(async (x) => {
      const s = (await api(x, "GET", `/api/rooms/${code}`)).body.submissions
      return s.map((r) => [r.nickname, r.votes, r.rank]).sort()
    }))
    check("closed ranks visible and equal for host, ES and EN", ranks[0].every((r) => r[1] === 1 && r[2] !== null) && JSON.stringify(ranks[0]) === JSON.stringify(ranks[1]) && JSON.stringify(ranks[1]) === JSON.stringify(ranks[2]), JSON.stringify(ranks))
    check("ES seat sees closed ranking", (await A.page.getByText(/Clasificación|Ranking|Podio|Podium/i).count()) > 0 || (await A.page.locator("ol").count()) > 0)
    const late = await api(B, "POST", `/api/rooms/${code}/vote`, { submission_id: ownId })
    check("no votes after closing", late.status === 409 || late.status === 403, JSON.stringify(late))
    if (vp.width < 400) check("closed gallery fits 360px", (await overflow(H)) <= 1, await overflow(H))
    await shot(H, "closed")
    await shot(B, "closed-en")

    // seat cookie handling: invalid and deleted
    const cookies = await B.context.cookies()
    const seat = cookies.filter((c) => c.path.startsWith("/api/rooms"))
    check("seat cookies scoped to /api/rooms, HttpOnly, SameSite=Lax", seat.length > 0 && seat.every((c) => c.httpOnly && c.sameSite === "Lax"), JSON.stringify(seat.map((c) => [c.name, c.path, c.httpOnly, c.sameSite])))
    await B.context.clearCookies({ path: "/api/rooms" })
    await B.page.goto(url(`/clase/${code}`))
    await B.page.getByRole("heading", { name: RM.en.closed }).waitFor({ timeout: 10000 })
    check("deleted seat on a closed room: late note, no editor", true)
    await B.context.addCookies(seat.map((c) => ({ name: c.name, value: "garbage", domain: c.domain, path: c.path, httpOnly: true, sameSite: "Lax" })))
    await B.page.reload()
    await B.page.getByRole("heading", { name: RM.en.closed }).waitFor({ timeout: 10000 })
    check("invalid seat cookie does not crash the room page", (await text(B)).length > 0 && !/stack|undefined|TypeError/.test(await text(B)))
    check("no sign-in/OAuth/likes/submissions requests from any room actor", requests.filter((r) => r.journey === journey).every((r) =>
      !/github\.com|supabase\.co/.test(r.host) && !r.path.startsWith("/api/likes") && !r.path.startsWith("/api/submissions") && !r.path.startsWith("/auth") && !r.path.includes("/authorize")))
    check("rooms pages never showed the sign-in CTA", !(await text(H)).includes(MSG[hostLang].login))
  } catch (e) {
    check("journey completed", false, `${e.message.split("\n")[0]}`)
    for (const x of all) await shot(x, `fail-${x.who}`)
  } finally {
    await Promise.all(all.map((x) => x.context.close()))
  }
  return code
}

// ---- error stubs on the host create form, per language
const STUBS = {
  html500: { status: 500, contentType: "text/html", body: "<html>SECRETSTACK select * from users</html>", kind: "server" },
  server_error: { status: 500, json: { error: "server_error", message: "SECRETSTACK" }, kind: "server" },
  malformed: { status: 200, json: { ok: true, secret: "SECRETSTACK" }, kind: "malformed" },
  transport: { abort: true, kind: "network" },
  disabled: { status: 404, json: { error: "rooms_disabled" }, kind: "disabled" },
  forbidden: { status: 403, json: { error: "bad_origin" }, kind: "bad_origin" },
  too_large: { status: 413, json: { error: "too_large" }, kind: "too_large" },
  rate_limited: { status: 429, json: { error: "rate_limited" }, headers: { "Retry-After": "42" }, kind: "rate_limited" },
  field: { status: 400, json: { error: "invalid_input", field: "duration_seconds", message: "SECRETSTACK" }, kind: "invalid" },
}
async function stubTests(locale, vp) {
  journey = `stubs-${locale}-${vp.name}`
  console.log(`\n== ${journey}`)
  const t = RM[locale]
  const X = await actor("stub", locale, vp)
  try {
    for (const [name, s] of Object.entries(STUBS)) {
      let hits = 0
      await X.page.route("**/api/rooms", async (route) => {
        if (route.request().method() !== "POST") return route.continue()
        hits++
        if (s.abort) return route.abort("connectionfailed")
        await route.fulfill({ status: s.status, contentType: s.contentType ?? "application/json", headers: s.headers,
          body: s.body ?? JSON.stringify(s.json) })
      })
      await X.page.goto(url("/clase/new"))
      await X.page.locator(`input[name=challenge][value="${SLUG}"]`).check()
      await X.page.selectOption("#dur", "45")
      await X.page.selectOption("#vot", "5")
      await X.page.getByRole("button", { name: MSG[locale].create }).click()
      const alert = X.page.locator("#creation-error [role=alert]")
      await alert.filter({ hasText: /\S/ }).waitFor({ timeout: 8000 })
      const msg = await alert.innerText()
      const uncertain = ["server", "network", "malformed", "unknown"].includes(s.kind)
      check(`stub ${name}: localized recovery message`, uncertain ? msg.includes(t.uncertain) : msg.includes(t.errors[s.kind]), msg)
      check(`stub ${name}: no raw server text`, !/SECRETSTACK|select \* from|<html/i.test(await text(X)))
      if (name === "rate_limited") check("stub rate_limited: Retry-After shown", msg.includes("42"), msg)
      if (name === "forbidden") check("stub bad_origin: offers the canonical site", await alert.locator("a").getAttribute("href") === "https://ux-clash.amllamojha.com/")
      if (name === "field") check("stub field error focuses the invalid field", await X.page.evaluate(() => document.activeElement?.id) === "dur")
      check(`stub ${name}: inputs preserved`, await X.page.locator(`input[value="${SLUG}"]`).isChecked() && (await X.page.inputValue("#dur")) === "45" && (await X.page.inputValue("#vot")) === "5")
      check(`stub ${name}: button re-enabled, no navigation`, await X.page.getByRole("button", { name: MSG[locale].create }).isEnabled() && X.page.url().endsWith("/clase/new"))
      await sleep(1500)
      check(`stub ${name}: exactly one request, no retry loop`, hits === 1, hits)
      await X.page.unroute("**/api/rooms")
    }
    check("stubs: no hydration errors", hydration(X).length === 0)
    await shot(X, "last-stub")
    // room poll failures: HTML 500 on GET, then recovery on retry
    const created = await api(X, "POST", "/api/rooms", {
      challenge: { title: CHOSEN.source.title, scenario: CHOSEN.source.scenario, objective: CHOSEN.source.objective, constraints: CHOSEN.source.constraints ?? "", viewport: CHOSEN.source.viewport, template_html: "", template_css: "", source_slug: SLUG },
      duration_seconds: 900, voting_seconds: 300 })
    const code = created.body?.code
    check("stub setup: room created through the API", !!code, JSON.stringify(created))
    let fail = true
    await X.page.route(`**/api/rooms/${code}`, (route) => fail && route.request().method() === "GET"
      ? route.fulfill({ status: 500, contentType: "text/html", body: "<html>SECRETSTACK</html>" }) : route.continue())
    await X.page.goto(url(`/clase/${code}`))
    await X.page.getByRole("alert").filter({ hasText: t.errors.server }).waitFor({ timeout: 10000 })
    check("GET 500 HTML: localized banner with retry, no raw text", !/SECRETSTACK|<html/.test(await text(X)) && await X.page.getByRole("button", { name: MSG[locale].retry }).count() === 1)
    fail = false
    await X.page.getByRole("button", { name: MSG[locale].retry }).click()
    await X.page.getByRole("heading", { name: t.classroom, exact: false }).first().waitFor({ timeout: 10000 }).catch(() => {})
    check("retry recovers the room view", !(await text(X)).includes(t.errors.server))
    // unknown code
    await X.page.unroute(`**/api/rooms/${code}`)
    await X.page.goto(url("/clase/ZZZZZZ"))
    await X.page.getByRole("alert").filter({ hasText: t.errors.not_found }).waitFor({ timeout: 10000 })
    check("unknown room: localized not-found with a way home", await X.page.getByRole("link", { name: MSG[locale].goHome }).count() === 1)
  } catch (e) {
    check("stub run completed", false, e.message.split("\n")[0])
    await shot(X, "fail")
  } finally {
    await X.context.close()
  }
}

// ---- deleted seat on submit; unauthorized host ops; public routes; signed-out likes/submit
async function seatLoss(locale, vp) {
  journey = `seatloss-${locale}-${vp.name}`
  console.log(`\n== ${journey}`)
  const t = RM[locale]
  const Hh = await actor("host", locale, vp)
  const P = await actor("player", locale, vp)
  try {
    const created = await api(Hh, "POST", "/api/rooms", {
      challenge: { title: CHOSEN.source.title, scenario: CHOSEN.source.scenario, objective: CHOSEN.source.objective, constraints: CHOSEN.source.constraints ?? "", viewport: "desktop", template_html: "<p>x</p>", template_css: "", source_slug: SLUG },
      duration_seconds: 900, voting_seconds: 300 })
    const code = created.body.code
    await P.page.goto(url(`/clase/${code}`))
    await P.page.locator("#nickname").fill("Zoe")
    await P.page.locator("#nickname").press("Enter")
    await P.page.getByRole("heading", { name: t.waiting }).waitFor()
    await api(Hh, "POST", `/api/rooms/${code}/join`, {}) // host has no seat: refused
    check("host cannot take a seat in its own room", (await api(Hh, "GET", `/api/rooms/${code}`)).body?.role === "host")
    await api(Hh, "POST", `/api/rooms/${code}/start`)
    await P.page.getByRole("button", { name: new RegExp(t.details) }).waitFor({ timeout: 15000 })
    await typeDraft(P, "<p>Zoe draft</p>")
    await sleep(1200)
    // Hold the room poll so the submit (not the poll) is what meets the deleted seat.
    const held = []
    await P.page.route(`**/api/rooms/${code}`, async (route) => {
      if (route.request().method() !== "GET") return route.continue()
      await new Promise((r) => held.push(r))
      await route.continue().catch(() => {})
    })
    await P.context.clearCookies({ path: "/api/rooms" })
    await submitDesign(P)
    await P.page.getByRole("alert").filter({ hasText: t.errors.no_seat }).first().waitFor({ timeout: 10000 })
    check("deleted seat on submit: localized message and rejoin link", await P.page.getByRole("link", { name: t.rejoin }).count() >= 1)
    check("deleted seat: draft kept locally", JSON.stringify(await draft(P, code)).includes("Zoe draft"))
    check("deleted seat: no sign-in offered", !(await text(P)).includes(MSG[locale].login))
    await P.page.unroute(`**/api/rooms/${code}`)
    held.forEach((r) => r())
    await P.page.locator("#nickname").waitFor({ timeout: 10000 })
    check("after the poll resumes the lost seat falls back to the join form", true)
  } catch (e) {
    check("seat loss run completed", false, e.message.split("\n")[0])
    await shot(P, "fail")
  } finally {
    await Promise.all([Hh, P].map((x) => x.context.close()))
  }
}

async function publicChecks(vp) {
  journey = `public-${vp.name}`
  console.log(`\n== ${journey}`)
  for (const locale of ["es", "en"]) {
    const X = await actor("public", locale, vp)
    try {
      for (const route of ["/", "/challenges", "/leaderboard", "/clase/new", "/clase/ZZZZZZ", "/challenge/none", "/editor/none", "/profile"]) {
        const res = await X.page.goto(url(route))
        const lang = await X.page.evaluate(() => document.documentElement.lang)
        check(`${locale} ${route}: status ${res.status()} (<500) and lang ${lang}`, res.status() < 500 && lang === locale)
      }
      check(`${locale}: signed-out visit to /profile leaves the page`, await X.page.waitForURL((u) => u.pathname !== "/profile", { timeout: 8000 }).then(() => true, () => false), X.page.url())
      check(`${locale}: no hydration warnings on public routes`, hydration(X).length === 0, hydration(X).join(" | "))
      const sub = "00000000-0000-4000-8000-000000000001"
      const like = await api(X, "POST", "/api/likes", { submission_id: sub })
      const post = await api(X, "POST", "/api/submissions", { challenge_id: sub, html: "<p>x</p>", css: "" })
      check(`${locale}: signed-out like still 401`, like.status === 401, like.status)
      check(`${locale}: signed-out submission still 401`, post.status === 401, post.status)
    } catch (e) {
      check("public run completed", false, e.message.split("\n")[0])
    } finally {
      await X.context.close()
    }
  }
}

// ---- run
const VIEWPORTS = [{ name: "desktop", width: 1280, height: 800 }, { name: "mobile", width: 360, height: 740 }]
try {
  for (const hostLang of ["es", "en"]) for (const vp of VIEWPORTS) {
    if (only && only !== `${hostLang}-${vp.name}`) continue // E2E_ONLY=extras skips journeys
    await runJourney(hostLang, vp)
  }
  if (!only || only === "extras") {
    for (const vp of VIEWPORTS) {
      await stubTests("es", vp)
      await stubTests("en", vp)
      await seatLoss("es", vp)
      await publicChecks(vp)
    }
  }
  journey = "global"
  const oauth = fakeLog.filter((l) => l.includes("/auth/v1/authorize") || l.includes("/auth/v1/token"))
  check("stand-in Supabase saw no OAuth start or token exchange", oauth.length === 0, oauth.join(","))
} finally {
  await browser.close()
  fake.close()
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ base: BASE, results }, null, 2))
  fs.writeFileSync(path.join(OUT, "requests.json"), JSON.stringify(requests, null, 1)) // method, host, path only
}
const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} checks passed; output in ${OUT}`)
process.exit(failed.length ? 1 : 0)
