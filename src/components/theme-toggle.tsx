"use client"

import { useMessages } from "@/lib/i18n/provider"
import { useSyncExternalStore } from "react"
import { Moon, Sun } from "lucide-react"

const KEY = "uxclash-theme"

// The <html> class is the source of truth (set before paint by the inline script in layout.tsx).
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
  return () => obs.disconnect()
}
const isLight = () => document.documentElement.classList.contains("light")

export function ThemeToggle() {
  const t = useMessages()
  const light = useSyncExternalStore(subscribe, isLight, () => false)

  const toggle = () => {
    const next = light ? "dark" : "light"
    const el = document.documentElement
    el.classList.toggle("light", next === "light")
    el.classList.toggle("dark", next === "dark")
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // storage blocked: the choice just won't persist
    }
  }

  const Icon = light ? Moon : Sun
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={light ? t.dark : t.light}
      className="text-muted-foreground hover:text-accent inline-flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  )
}
