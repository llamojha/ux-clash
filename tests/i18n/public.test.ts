// @vitest-environment jsdom
import { act, createElement as h } from "react"
import { createRoot } from "react-dom/client"
import { expect, it, vi } from "vitest"
import { catalog, localizeChallenge } from "@/lib/i18n/challenges"
import { localeCookie, resolveLocale } from "@/lib/i18n/locale"
import { LocaleProvider } from "@/lib/i18n/provider"
import { guestCode, messages } from "@/lib/i18n/public"
import { SiteHeader } from "@/components/site-header"
import { parseChallenge } from "@/lib/rooms/service"

const router = vi.hoisted(() => ({ refresh: vi.fn(), path: "/" }))
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => router.path }))
vi.mock("@/components/user-menu", () => ({ UserMenu: () => "GitHub" }))
vi.mock("@/components/theme-toggle", () => ({ ThemeToggle: () => null }))

it("defaults to Spanish and persists an explicit locale for a year", () => {
  expect([undefined, "es", "EN", "fr", "en"].map(resolveLocale)).toEqual(["es", "es", "es", "es", "en"])
  expect(localeCookie("en", "https:")).toBe("uxclash-locale=en; Path=/; Max-Age=31536000; SameSite=Lax; Secure")
  expect(localeCookie("es", "http:")).not.toContain("Secure")
  expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.es).sort())
})

it("refreshes in place, retains focus and omits account prompts in class", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  const host = document.body.appendChild(document.createElement("div"))
  const root = createRoot(host)
  const render = (locale: "es" | "en") => act(() => {
    root.render(h(LocaleProvider, { locale, children: h(SiteHeader) }))
  })
  try {
    await render("es")
    expect(host.textContent).toContain("GitHub")
    const select = host.querySelector("select")!
    expect(select.getAttribute("aria-label")).toBe("Idioma")
    expect(Array.from(select.options, o => o.text)).toEqual(["English", "Español"])
    select.focus()
    select.value = "en"
    await act(async () => { select.dispatchEvent(new Event("change", { bubbles: true })) })
    expect(document.cookie).toContain("uxclash-locale=en")
    expect(router.refresh).toHaveBeenCalledOnce()
    await render("en")
    expect(document.activeElement).toBe(select)
    expect(select.value).toBe("en")
    expect(select.getAttribute("aria-label")).toBe("Language")
    for (router.path of ["/clase/new", "/clase/ABC234"]) {
      await render("en")
      expect(host.textContent).not.toContain("GitHub")
    }
  } finally {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  }
})

it("accepts room codes and same-origin links only", () => {
  const parse = (input: string) => guestCode(input, "https://example.org")
  expect(parse(" abc234 ")).toBe("ABC234")
  expect(parse("https://example.org/clase/abc234?x=1")).toBe("ABC234")
  for (const bad of ["ABC123", "https://other.org/clase/ABC234", "/clase/new", "/clase/ABC234/edit"])
    expect(parse(bad)).toBeNull()
})

it("covers the public listing and exact frozen room snapshots without editing templates", () => {
  const expected = "analytics-dashboard-w2 app-landing-w3 contact-form-d16 creative-404-d19 fitness-stats-d13 landing-hero-d15 music-login-d1 music-login-d22 music-login-d29 music-login-d8 notification-banner-d25 notification-banner-d4 onboarding-screen-d21 onboarding-screen-d28 onboarding-screen-d7 payment-confirm-d11 product-card-d10 product-card-d24 product-card-d3 recipe-card-d17 saas-pricing-w1 saas-pricing-w4 search-filters-d12 settings-panel-d18 task-list-d20 task-list-d27 task-list-d6 testimonials-d14 travel-nav-d2 travel-nav-d23 travel-nav-d30 travel-nav-d9 user-profile-d26 user-profile-d5".split(" ")
  expect(catalog.map(r => r.source.slug).sort()).toEqual(expected)
  for (const { source } of catalog) {
    const { slug, ...snapshot } = source
    const room = Object.freeze({ ...snapshot, source_slug: slug,
      template_html: snapshot.template_html ?? "", template_css: snapshot.template_css ?? "" })
    const en = localizeChallenge(room, "en")
    expect(localizeChallenge(parseChallenge(room), "en"), slug).toEqual(en)
    expect(en.original, slug).toBe(false)
    expect(en).not.toHaveProperty("template_html")
    expect(en).not.toHaveProperty("template_css")
    if (source.template_html) expect(en.starter).toBeTruthy()
    for (const key of ["title", "scenario", "objective", "constraints"] as const) {
      expect(localizeChallenge(source, "es")[key]).toBe(source[key])
      expect(en[key], slug).toBeTruthy()
      expect(en[key], slug).not.toBe(source[key])
    }
    for (const key of Object.keys(room)) {
      const changed = { ...room, [key]: "custom" }
      expect(localizeChallenge(changed, "en")).toMatchObject({ original: true, title: changed.title, starter: null })
    }
    expect(localizeChallenge(snapshot, "en").original).toBe(true)
  }
})
