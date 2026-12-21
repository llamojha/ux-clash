import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const SRC = path.resolve(__dirname, "../../src")

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx|js|jsx|mjs)$/.test(f) ? [p] : []
  })
}
const files = walk(SRC).map((p) => ({ rel: path.relative(SRC, p), text: readFileSync(p, "utf8") }))

describe("service-role key stays on the server", () => {
  it("is referenced only by src/lib/supabase/service.ts, and never as NEXT_PUBLIC_", () => {
    const users = files.filter((f) => f.text.includes("SUPABASE_SERVICE_ROLE_KEY")).map((f) => f.rel)
    expect(users).toEqual([path.join("lib", "supabase", "service.ts")])
    expect(files.filter((f) => /NEXT_PUBLIC_\w*SERVICE/i.test(f.text))).toEqual([])
  })

  it("service client is server-only and imported only by the rooms store factory", () => {
    const svc = files.find((f) => f.rel === path.join("lib", "supabase", "service.ts"))!
    expect(svc.text).toMatch(/^import "server-only"/m)
    const importers = files.filter((f) => /from "@\/lib\/supabase\/service"/.test(f.text)).map((f) => f.rel)
    expect(importers).toEqual([path.join("lib", "rooms", "store.ts")])
  })

  it('no "use client" file imports server rooms code, the service client or the Supabase admin API', () => {
    const forbidden = /from "@\/lib\/(rooms\/(store|service|route|memory-store|supabase-store|http|crypto)|supabase\/service)"/
    const bad = files
      .filter((f) => /^\s*["']use client["']/.test(f.text))
      .filter((f) => forbidden.test(f.text))
      .map((f) => f.rel)
    expect(bad).toEqual([])
  })

  it("everything under src/lib/rooms except types is server-side (no react / use client)", () => {
    for (const f of files.filter((x) => x.rel.startsWith(path.join("lib", "rooms")))) {
      expect(f.text).not.toMatch(/["']use client["']/)
    }
  })
})
