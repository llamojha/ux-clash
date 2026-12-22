export type Locale = "en" | "es"
export const LOCALE_COOKIE = "uxclash-locale"

export function resolveLocale(value?: string): Locale {
  return value === "en" ? "en" : "es"
}

export function localeCookie(locale: Locale, protocol: string) {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${protocol === "https:" ? "; Secure" : ""}`
}

export const formats = { es: "es-ES", en: "en-US" } as const
