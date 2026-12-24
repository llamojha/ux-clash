// @vitest-environment jsdom
import { act, createElement as h, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { HostForm, type HostChallenge } from "@/components/rooms/host-form"
import { RoomClient } from "@/components/rooms/room-client"
import { RoomEditor } from "@/components/rooms/room-editor"
import { EditorArena } from "@/components/editor-arena"
import { roomsApi } from "@/components/rooms/rooms-api"
import { RoomError, type RoomView } from "@/components/rooms/types"
import { catalog } from "@/lib/i18n/challenges"
import { LocaleProvider } from "@/lib/i18n/provider"
import { roomMessages } from "@/lib/i18n/rooms"
import { ROOM_ERRORS } from "@/lib/rooms/errors"
import { parseChallenge } from "@/lib/rooms/service"
import NewClassPage from "@/app/clase/new/page"
import { POST as like } from "@/app/api/likes/route"
import { POST as publish } from "@/app/api/submissions/route"

const { push, oauth, account, query } = vi.hoisted(() => ({
  push: vi.fn(), oauth: vi.fn(), account: vi.fn(), query: vi.fn(),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "en" }), getAll: () => [] }) }))
vi.mock("@/lib/supabase/client", () => ({ createClient: account }))
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({
  from: () => ({ select: () => ({ eq: () => ({ order: query }) }) }),
}) }))
vi.mock("@/components/submission-preview", () => ({ SubmissionPreview: () => null }))
vi.mock("@/components/preview-panel", () => ({ PreviewPanel: () => null }))
vi.mock("@/components/code-editor", () => ({
  CodeEditor: ({ defaultHtml, onChange }: { defaultHtml: string; onChange: (v: typeof draft) => void }) =>
    h("button", { id: "edit", onClick: () => onChange(draft) }, defaultHtml),
}))

const draft = { html: "<b>mine</b>", css: "b{color:red}" }
const revision = catalog.find(r => r.source.template_html)!
const source = revision.source as HostChallenge
const { slug, ...fields } = source
const challenge = parseChallenge({ ...fields, source_slug: slug })
const room: RoomView = {
  code: "ABC234", phase: "open", role: "seat", now: new Date().toISOString(),
  locked: false, max_seats: 40, duration_seconds: 600, voting_seconds: 120,
  starts_at: null, submit_until: null, voting_until: null, expires_at: "2030-01-01T00:00:00Z",
  challenge, me: { seat_id: "1", nickname: "Ana" }, seats: [], seat_count: 0,
  my_submission: null, submissions: [],
}
const host = { ...room, phase: "lobby", role: "host", me: null }
let el: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  vi.useFakeTimers()
  el = document.createElement("div")
  document.body.append(el)
  root = createRoot(el)
})
afterEach(() => {
  act(() => root.unmount())
  el.remove()
  localStorage.clear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

async function render(children: ReactNode, locale: "en" | "es" = "en") {
  await act(async () => root.render(h(LocaleProvider, { locale, children })))
}

it("distinguishes a failed catalog from an empty one", async () => {
  query.mockResolvedValueOnce({ error: { message: "private" } }).mockResolvedValueOnce({ data: [] })
  await render(await NewClassPage())
  expect(el.querySelector("[role=alert]")?.textContent).toBe(roomMessages.en.query)
  expect(el.textContent).not.toContain("private")
  await render(await NewClassPage())
  expect(el.textContent).toContain(roomMessages.en.empty)
})

it.each(["html", "json", "malformed", "network", "field", "rate", "origin", "size", "disabled"])(
  "keeps canonical inputs and translates a single failed creation (%s)", async mode => {
    const fetcher = vi.fn(async () => {
      if (mode === "network") throw Error("private")
      if (mode === "html") return new Response("<html>private</html>", { status: 500 })
      if (mode === "malformed") return Response.json({ ok: true, code: room.code, view: room })
      const [status, error] = ({
        field: [400, "invalid_input"], rate: [429, "rate_limited"], origin: [403, "bad_origin"],
        size: [413, "too_large"], disabled: [404, "rooms_disabled"],
      } as Record<string, [number, string]>)[mode] ?? [500, "server_error"]
      return Response.json({ error, message: "private", field: mode === "field" ? "voting_seconds" : "private" },
        { status, headers: mode === "rate" ? { "Retry-After": "42" } : {} })
    })
    vi.stubGlobal("fetch", fetcher)
    const form = h(HostForm, { challenges: [{ ...source, slug: "custom" }, source] })
    await render(form)
    expect(el.textContent).toContain(revision.en.title)
    expect(el.textContent).toContain("Original text")
    const radio = el.querySelectorAll("input")[1]
    act(() => radio.click())
    for (const [id, value] of [["dur", "45"], ["vot", "5"]]) {
      const select = el.querySelector<HTMLSelectElement>("#" + id)!
      select.value = value
      act(() => { select.dispatchEvent(new Event("change", { bubbles: true })) })
    }
    await act(async () => el.querySelector("button")!.click())
    const request = vi.mocked(fetch).mock.calls[0]
    expect(request[0]).toBe("/api/rooms")
    expect(JSON.parse(String(request[1]?.body))).toEqual({
      challenge: { ...fields, constraints: source.constraints ?? "", template_css: source.template_css ?? "", source_slug: slug },
      duration_seconds: 2700, voting_seconds: 300,
    })
    if (mode === "field") expect(document.activeElement?.id).toBe("vot")
    for (const locale of ["en", "es"] as const) {
      await render(form, locale)
      const t = roomMessages[locale]
      const expected = ({ field: t.errors.invalid, rate: t.errors.rate_limited, origin: t.errors.bad_origin,
        size: t.errors.too_large, disabled: t.errors.disabled, malformed: t.errors.malformed,
        network: t.errors.network } as Record<string, string>)[mode] ?? t.uncertain
      expect(el.querySelector("[role=alert]")?.textContent).toContain(expected)
      expect(el.textContent).not.toContain("private")
      if (mode === "rate") expect(el.textContent).toContain("42")
      if (mode === "origin") expect(el.querySelector("a")?.hostname).toBe("ux-clash.amllamojha.com")
      expect(radio.checked).toBe(true)
      expect([...el.querySelectorAll("select")].map(s => s.value)).toEqual(["45", "5"])
      expect(el.querySelector("button")!.disabled).toBe(false)
    }
    await act(async () => vi.advanceTimersByTimeAsync(60000).then(() => {}))
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(push).not.toHaveBeenCalled()
  })

it("accepts only a valid host view with matching code and redirects once", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ ok: true, code: host.code, view: host }, { status: 201 }))
  await render(h(HostForm, { challenges: [source] }))
  await act(async () => el.querySelector("button")!.click())
  expect(push).toHaveBeenCalledExactlyOnceWith("/clase/ABC234")
})

it("maps every server code and drops untrusted fields and messages", async () => {
  for (const [code, [status]] of Object.entries(ROOM_ERRORS)) {
    vi.stubGlobal("fetch", async () => Response.json({ error: code, message: "private", field: "private" }, { status }))
    const error = await roomsApi.get(room.code).catch(e => e)
    expect(error).toBeInstanceOf(RoomError)
    expect(error).toMatchObject({ status, code, field: undefined })
    expect(error.kind).not.toBe("unknown")
    expect(JSON.stringify(error)).not.toContain("private")
    for (const t of Object.values(roomMessages)) expect(t.errors[(error as RoomError).kind]).toBeTruthy()
  }
})

it("rejects malformed read and mutation responses before rendering", async () => {
  vi.stubGlobal("fetch", async () => Response.json({ ok: true, ...room, seats: [null], submissions: [{}] }))
  for (const request of [roomsApi.get(room.code), roomsApi.gallery(room.code), roomsApi.join(room.code, "Ana"),
    roomsApi.start(room.code), roomsApi.submit(room.code, draft), roomsApi.vote(room.code, "id")]) {
    await expect(request).rejects.toMatchObject({ kind: "malformed" })
  }
})

it("switches mid-draft without changing the deadline, template, or guest submission path", async () => {
  const end = new Date(Date.now() + 5000).toISOString()
  const editor = h(RoomEditor, { room: { ...room, submit_until: end }, skewMs: 0 })
  const fetcher = vi.fn(async () => Response.json({ error: "no_seat" }, { status: 401 }))
  vi.stubGlobal("fetch", fetcher)
  await render(editor)
  expect(el.querySelector("#edit")?.textContent).toBe(challenge.template_html)
  act(() => el.querySelector<HTMLButtonElement>("[aria-expanded]")!.click())
  expect(el.textContent).toContain(revision.en.objective)
  expect(el.textContent).toContain(revision.en.starter)
  act(() => el.querySelector<HTMLButtonElement>("#edit")!.click())
  await render(editor, "es")
  expect(el.textContent).toContain(source.objective)
  await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
  expect(JSON.parse(localStorage.getItem("uxclash:room:ABC234")!)).toEqual(draft)
  await render(editor)
  expect(el.querySelector("#edit")?.textContent).toBe(draft.html)
  const submit = [...el.querySelectorAll("button")].find(b => b.textContent === "Submit my design")!
  await act(async () => submit.click())
  await act(async () => document.querySelector<HTMLButtonElement>('[data-slot="alert-dialog-action"]')!.click())
  expect(fetcher).toHaveBeenCalledExactlyOnceWith("/api/rooms/ABC234/submit",
    expect.objectContaining({ body: JSON.stringify(draft), credentials: "same-origin", cache: "no-store" }))
  expect(account).not.toHaveBeenCalled()
  expect(el.querySelector("a")?.textContent).toBe(roomMessages.en.rejoin)
  expect(submit.disabled).toBe(false)
  await act(async () => { await vi.advanceTimersByTimeAsync(4000) })
  expect(submit.disabled).toBe(true)
  expect(el.textContent).toContain(roomMessages.en.zero)
  await render(h(RoomEditor, { room: { ...room, challenge: { ...challenge, objective: "Custom" } }, skewMs: 0 }))
  expect(el.textContent).toContain("Original text")
  expect(el.textContent).toContain("Custom")
})

it("localizes the public editor while retaining the signed-out GitHub gate", async () => {
  account.mockReturnValue({ auth: { getUser: async () => ({ data: { user: null } }), signInWithOAuth: oauth } })
  const editor = h(EditorArena, { challenge: {
    ...source, type: "daily", id: "public", active: true, starts_at: null, ends_at: null, created_at: room.now,
  } })
  await render(editor, "es")
  act(() => el.querySelector<HTMLButtonElement>("#edit")!.click())
  await render(editor)
  expect(el.textContent).toContain(revision.en.title)
  expect(el.querySelector("#edit")?.textContent).toBe(draft.html)
  await act(async () => [...el.querySelectorAll("button")].find(b => b.textContent === "Submit")!.click())
  expect(oauth).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ provider: "github" }))
  expect(localStorage.getItem("uxclash:room:ABC234")).toBeNull()
})

it("denies anonymous public submissions and likes before any database access", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "local-test")
  const fetcher = vi.fn()
  vi.stubGlobal("fetch", fetcher)
  const id = "00000000-0000-4000-8000-000000000001"
  for (const [handler, body] of [[like, { submission_id: id }], [publish, { challenge_id: id, ...draft }]] as const) {
    const response = await handler(new Request("http://127.0.0.1/", { method: "POST", body: JSON.stringify(body) }))
    expect(response.status).toBe(401)
  }
  expect(fetcher).not.toHaveBeenCalled()
})

function votingRoom(): RoomView {
  const mine = { id: "1", nickname: "Ana", updated_at: room.now, voted: false, mine: true, votes: null, rank: null }
  const other = { ...mine, mine: false, nickname: "Bea", id: "2" }
  const submissions = [mine, other]
  return {
    ...room, phase: "voting", submissions, seat_count: 2,
    seats: submissions.map(({ id, nickname }) => ({ id, nickname, submitted: true })),
    my_submission: { ...draft, updated_at: room.now },
    starts_at: new Date(Date.now() - 600000).toISOString(), submit_until: room.now,
    voting_until: new Date(Date.now() + 120000).toISOString(),
  }
}

for (const locale of ["en", "es"] as const) {
  for (const phase of ["open", "voting"] as const) {
    it.each([null, undefined, "invalid", "2099-02-30T00:00:00Z"])(
      locale + " " + phase + " blocks invalid deadlines (%s) on load and after polling", async invalid => {
        const view = phase === "open" ? room : votingRoom()
        const field = phase === "open" ? "submit_until" : "voting_until"
        const end = new Date(Date.now() + 10000).toISOString()
        let deadline: string | null | undefined = invalid
        const writes: string[] = []
        vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
          if (init?.method === "POST") {
            writes.push(path)
            return Response.json({ ok: true, voted: true, updated_at: new Date().toISOString() })
          }
          if (path.endsWith("/gallery")) return Response.json({
            phase, submissions: view.submissions.map(s => ({ ...s, ...draft })),
          })
          return Response.json({ ...view, now: new Date().toISOString(), [field]: deadline })
        })
        const t = roomMessages[locale]
        const controls = () => [...el.querySelectorAll("button")].filter(b =>
          phase === "open" ? b.textContent === t.sendDesign : b.hasAttribute("aria-pressed"))
        const confirm = () => document.querySelector<HTMLButtonElement>('[data-slot="alert-dialog-action"]')
        const tick = async (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
        async function recover() {
          expect(el.querySelector("[role=alert]")?.textContent).toContain(t.errors.malformed)
          const retry = locale === "en" ? "Try again" : "Intentar de nuevo"
          deadline = end
          await act(async () => [...el.querySelectorAll("button")].find(b => b.textContent === retry)!.click())
          expect(el.textContent).not.toContain(t.errors.malformed)
          expect(controls()).toHaveLength(phase === "open" ? 2 : 1)
          expect(controls().every(b => !b.disabled)).toBe(true)
        }
        await render(h(RoomClient, { code: room.code }), locale)
        expect(controls().filter(b => !b.disabled)).toHaveLength(0)
        await recover()
        const buttons = controls()
        if (phase === "open") {
          act(() => el.querySelector<HTMLButtonElement>("#edit")!.click())
          await act(async () => buttons[0].click())
          expect(confirm()).toBeTruthy()
        }
        deadline = invalid
        await tick(3000)
        expect(controls().every(b => b.disabled)).toBe(true)
        await act(async () => buttons.forEach(b => b.click()))
        expect(confirm()).toBeNull()
        await recover()
        expect(confirm()).toBeNull()
        if (phase === "open") {
          expect(el.querySelector("#edit")?.textContent).toBe(draft.html)
          expect(JSON.parse(localStorage.getItem("uxclash:room:ABC234")!)).toEqual(draft)
        }
        expect(writes).toEqual([])
        if (invalid === null) {
          await act(async () => buttons.at(-1)!.click())
          if (phase === "open") await act(async () => confirm()!.click())
          await tick(3000)
          expect(writes).toEqual(["/api/rooms/ABC234/" + (phase === "open" ? "submit" : "vote")])
          return
        }
        await tick(7000)
        expect(buttons.every(b => b.disabled)).toBe(true)
        await act(async () => buttons.forEach(b => b.click()))
        expect(confirm()).toBeNull()
        expect(writes).toEqual([])
      })
  }
}

it("keeps roles separate and hides live tallies while switching languages during voting", async () => {
  const voting = votingRoom()
  const { submissions } = voting
  const gallery = submissions.map(s => ({ ...s, ...draft, votes: 47 }))
  let view: RoomView = { ...room, phase: "lobby", role: "none", me: null }
  const fetcher = vi.fn(async (path: string) => Response.json(path.endsWith("/gallery")
    ? { phase: view.phase, submissions: gallery } : view))
  vi.stubGlobal("fetch", fetcher)
  const client = h(RoomClient, { code: room.code })
  const tick = async () => act(async () => { await vi.advanceTimersByTimeAsync(3000) })
  await render(client)
  expect(el.querySelector("#nickname")).toBeTruthy()
  expect(el.textContent).not.toMatch(/GitHub|Start|Bea/)
  view = { ...room, submit_until: new Date(Date.now() + 600000).toISOString() }
  await tick()
  expect(el.querySelector("#edit")).toBeTruthy()
  view = voting
  await tick()
  expect(el.querySelector('[aria-label="Vote for Bea"]')).toBeTruthy()
  expect(el.querySelector('[aria-label="Vote for Ana"]')).toBeNull()
  expect(el.textContent).not.toMatch(/47|Close room/)
  const calls = fetcher.mock.calls.length
  await render(client, "es")
  expect(el.querySelector('[aria-label="Votar a Bea"]')).toBeTruthy()
  expect(fetcher).toHaveBeenCalledTimes(calls)
  view = { ...view, phase: "closed", submissions: submissions.map((s, i) => ({ ...s, rank: i + 1, votes: 2 - i })) }
  await tick()
  expect(el.querySelector('[aria-label="Podio"]')?.textContent).toContain("2 votos")
  expect(el.querySelector("[aria-pressed]")).toBeNull()
  view = { ...room, role: "host", me: null, phase: "lobby" }
  await tick()
  expect(el.textContent).toContain("Empezar")
  expect(el.querySelector("#nickname")).toBeNull()
  expect(el.textContent).not.toContain("GitHub")
})

for (const locale of ["en", "es"] as const) {
  for (const failedRefresh of [false, true]) {
    it(`${locale} keeps a recorded vote when an older poll answers late (failed refresh: ${failedRefresh})`, async () => {
      const view = votingRoom()
      let serverVoted = false
      let reads = 0
      let release: (() => void) | undefined
      let fail = false
      vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          serverVoted = !serverVoted
          fail = failedRefresh
          return Response.json({ ok: true, voted: serverVoted })
        }
        if (path.endsWith("/gallery")) return Response.json({
          phase: "voting", submissions: view.submissions.map(s => ({ ...s, ...draft })),
        })
        reads++
        if (fail) throw Error("down")
        const body = { ...view, now: new Date().toISOString(),
          submissions: view.submissions.map(s => s.mine ? s : { ...s, voted: serverVoted }) }
        if (reads === 2) return new Promise<Response>(res => { release = () => res(Response.json(body)) })
        return Response.json(body)
      })
      const t = roomMessages[locale]
      const vote = () => [...el.querySelectorAll("button")].find(b => b.hasAttribute("aria-pressed"))!
      await render(h(RoomClient, { code: room.code }), locale)
      await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
      expect(release).toBeTruthy()
      expect(vote().getAttribute("aria-pressed")).toBe("false")
      const stale = release!
      await act(async () => vote().click())
      expect(serverVoted).toBe(true)
      await act(async () => { stale() })
      await act(async () => { await vi.advanceTimersByTimeAsync(0) })
      expect(vote().getAttribute("aria-pressed"), t.voted).toBe("true")
      expect(vote().textContent).toContain(t.voted)
    })
  }

  for (const phase of ["open", "voting"] as const) {
    it.each(["0", "2099-02-30T00:00:00Z", "2026-01-01"])(
      `${locale} ${phase} fails closed on a malformed server time (%s)`, async bad => {
        const view = phase === "open" ? room : votingRoom()
        const field = phase === "open" ? "submit_until" : "voting_until"
        let now: string | undefined = bad
        const writes: string[] = []
        vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
          if (init?.method === "POST") { writes.push(path); return Response.json({ ok: true, voted: true }) }
          if (path.endsWith("/gallery")) return Response.json({
            phase, submissions: view.submissions.map(s => ({ ...s, ...draft })),
          })
          return Response.json({ ...view, [field]: new Date(Date.now() - 1000).toISOString(), now: now ?? new Date().toISOString() })
        })
        const t = roomMessages[locale]
        const controls = () => [...el.querySelectorAll("button")].filter(b =>
          phase === "open" ? b.textContent === t.sendDesign : b.hasAttribute("aria-pressed"))
        await render(h(RoomClient, { code: room.code }), locale)
        expect(controls().filter(b => !b.disabled)).toHaveLength(0)
        expect(el.querySelector("[role=alert]")?.textContent).toContain(t.errors.malformed)
        now = undefined
        await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
        expect(controls().filter(b => !b.disabled)).toHaveLength(0)
        expect(writes).toEqual([])
      })
  }
}
