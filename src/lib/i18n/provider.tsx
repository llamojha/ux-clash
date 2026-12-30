"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { Locale } from "./locale"
import { messages } from "./public"

const LocaleContext = createContext<Locale>("es")

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  return useContext(LocaleContext)
}

export function useMessages() {
  return messages[useLocale()]
}
