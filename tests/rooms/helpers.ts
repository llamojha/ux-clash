/* eslint-disable @typescript-eslint/no-explicit-any */
process.env.UXC_ROOMS_ENABLED = "true"
process.env.UXC_ROOMS_STORE = "memory"

import { expect } from "vitest"
import { POST as create } from "@/app/api/rooms/route"

export const HOST = "ux.test"
export type Handler = (req: Request, ctx: { params: Promise<{ code: string }> }) => Promise<Response>

export class Browser {
  jar = new Map<string, string>()
  constructor(public ip = "10.0.0.1") {}
  async call(h: Handler, code: string, method: "GET" | "POST", body?: unknown, over: Record<string, string> = {}) {
    const headers: Record<string, string> = {
      host: HOST, "x-forwarded-for": this.ip,
      cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "),
      ...(method === "POST" ? { origin: `https://${HOST}`, "content-type": "application/json" } : {}),
      ...over,
    }
    const req = new Request(`https://${HOST}/api/rooms/${code}`, {
      method, headers, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body ?? {})) : undefined,
    })
    const res = await h(req, { params: Promise.resolve({ code }) })
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";")
      const i = kv.indexOf("=")
      this.jar.set(kv.slice(0, i), kv.slice(i + 1))
    }
    return { res, json: (await res.json()) as any, setCookie: res.headers.getSetCookie() }
  }
}

export const challenge = {
  title: "Pagos", scenario: "s", objective: "o", constraints: "", viewport: "desktop",
  template_html: "<p onclick=\"x()\">hi</p><script>alert(1)</script>", template_css: "@import url(x.css); p{color:red}",
}

export async function newRoom(b: Browser, extra: Record<string, unknown> = {}) {
  const r = await b.call(create as unknown as Handler, "-", "POST", { challenge, ...extra })
  expect(r.res.status).toBe(201)
  return r.json.code as string
}

let n = 0
export const ip = () => `10.1.${Math.floor(n / 250)}.${++n % 250}`

