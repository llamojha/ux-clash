import { spawn } from "node:child_process"
import { once } from "node:events"
import { createServer, type Server } from "node:http"
import { type AddressInfo } from "node:net"
import { expect, it } from "vitest"

async function listen(server: Server) {
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  return (server.address() as AddressInfo).port
}

// Run explicitly after a clean standalone build with no Supabase environment.
for (const flags of [[], ["--no-experimental-require-module"]]) {
  it.runIf(process.env.UXC_TEST_BUILD === "1")(`standalone guest API: ${flags[0] ?? "default"}`, async () => {
    let hits = 0
    const rooms = new Map()
    const db = createServer(async (req, res) => {
      const url = new URL(req.url!, "http://127.0.0.1")
      res.setHeader("Content-Type", "application/json")
      let body = ""
      for await (const chunk of req) body += chunk
      switch (url.pathname) {
        case "/rest/v1/rpc/uxclash_room_hit":
          return res.end(JSON.stringify(++hits <= 5))
        case "/rest/v1/uxclash_rooms":
          if (req.method === "POST") {
            const row = JSON.parse(body)
            rooms.set(row.code, { ...row, phase: "lobby", expires_at: "2099-01-01T00:00:00Z" })
            return res.writeHead(201).end()
          }
          return res.end(JSON.stringify([rooms.get(url.searchParams.get("code")?.slice(3))]))
        case "/rest/v1/uxclash_room_seats":
          return res.end("[]")
        default:
          return res.writeHead(404).end()
      }
    })
    const dbPort = await listen(db)
    try {
      for (const mode of ["enabled", "disabled", "missing"]) {
        const socket = createServer()
        const port = await listen(socket)
        await new Promise<void>(resolve => socket.close(() => resolve()))
        const origin = `http://127.0.0.1:${port}`
        const child = spawn(process.execPath, [...flags, ".next/standalone/server.js"], {
          env: {
            NODE_ENV: "production", HOSTNAME: "127.0.0.1", PORT: String(port), NEXT_TELEMETRY_DISABLED: "1",
            UXC_ROOMS_ENABLED: String(mode !== "disabled"),
            NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${dbPort}`,
            NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon",
            SUPABASE_SERVICE_ROLE_KEY: mode === "missing" ? "" : "local-test",
          },
          stdio: ["ignore", "pipe", "inherit"],
          timeout: 15000,
        })
        try {
          for await (const chunk of child.stdout.iterator({ destroyOnReturn: false })) {
            if (chunk.toString().includes("Ready")) break
          }
          child.stdout.resume()
          const api = origin + "/api/"
          const headers = { origin, "content-type": "application/json" }
          const challenge = {
            title: "Pagos", scenario: "Compra", objective: "Pagar", viewport: "desktop",
            template_html: '<p onclick="x()">Pagar</p><script>x()</script><iframe></iframe>' +
              '<img onerror="x()"><svg onload="x()"></svg><a href="javascript:x()">Ir</a><form></form>',
          }
          const body = JSON.stringify({ challenge })
          const post = (data = body, h: HeadersInit = headers) =>
            fetch(api + "rooms", { method: "POST", headers: h, body: data })
          for (let pass = 0; pass < 2; pass++) {
            for (const path of ["rooms", "submissions", "likes"]) {
              expect((await fetch(api + path)).status).toBe(405)
            }
            for (const path of ["rooms/invalid", "rooms/invalid/gallery"]) {
              const invalid = await fetch(api + path)
              expect(invalid.status).toBe(mode === "missing" ? 500 : 404)
              expect((await invalid.json()).error).toBe(
                mode === "missing" ? "server_error" : mode === "disabled" ? "rooms_disabled" : "room_not_found",
              )
            }
            if (mode !== "enabled") continue
            const created = await post()
            expect(created.status).toBe(201)
            const { code, view } = await created.json()
            expect(view.role).toBe("host")
            const html = rooms.get(code).challenge.template_html
            expect(html).toContain("<p>Pagar</p>")
            expect(html).not.toMatch(/script|onerror|onclick|onload|iframe|<form/i)
            const cookie = created.headers.get("set-cookie")!
            expect(cookie).toContain("HttpOnly")
            expect(cookie).toContain("Secure")
            const reload = await fetch(api + "rooms/" + code, { headers: { cookie: cookie.split(";")[0] } })
            expect(await reload.json()).toMatchObject({ role: "host", challenge: { template_html: html } })
          }
          if (mode !== "enabled") continue
          const submission = await fetch(api + "submissions", {
            method: "POST", headers, body: JSON.stringify({ challenge_id: "00000000-0000-4000-8000-000000000001", html: "<p>Hi</p>" }),
          })
          expect(submission.status).toBe(401)
          async function rejected(response: Response, status: number, error: string) {
            expect(response.status).toBe(status)
            expect((await response.json()).error).toBe(error)
          }
          await rejected(await post(body, {}), 403, "bad_origin")
          await rejected(await post(body, { ...headers, origin: "https://foreign.test" }), 403, "bad_origin")
          await rejected(await post(body, { origin }), 415, "bad_content_type")
          await rejected(await post("x".repeat(102401)), 413, "too_large")
          for (let i = 0; i < 3; i++) await rejected(await post("{}"), 400, "invalid_input")
          await rejected(await post(), 429, "rate_limited")
          expect(rooms.size).toBe(2)
        } finally {
          if (child.exitCode === null && child.signalCode === null) {
            child.kill()
            await once(child, "exit")
          }
        }
      }
    } finally {
      db.close()
    }
  }, 30000)
}
