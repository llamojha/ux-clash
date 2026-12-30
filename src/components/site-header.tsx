"use client"

import { useMessages } from "@/lib/i18n/provider"
import { LanguageSelector } from "./language-selector"
import { usePathname } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { UserMenu } from "@/components/user-menu"
import { ThemeToggle } from "@/components/theme-toggle"

export function SiteHeader() {
  const t = useMessages()
  const path = usePathname()
  return (
    <header className="border-border/50 border-b">
      <a
        href="#main-content"
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:z-50 focus-visible:bg-background focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm"
      >
        {t.skip}
      </a>
      <div className="mx-auto flex min-h-14 flex-wrap gap-2 py-2 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-6">
          <Link href="/" aria-label="UX Clash" className="flex items-center gap-2 text-lg font-bold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg">
            <Image src="/logo.svg" alt="" width={24} height={24} className="text-foreground" />
            <span className="hidden sm:inline">UX Clash</span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/challenges"
              className="text-muted-foreground hover:text-accent rounded text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {t.challenges}
            </Link>
            <Link
              href="/leaderboard"
              className="text-muted-foreground hover:text-accent rounded text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Leaderboard
            </Link>
          </nav>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <LanguageSelector />
          <ThemeToggle />
          {!path.startsWith("/clase/") && path !== "/clase" && <UserMenu />}
        </div>
      </div>
    </header>
  )
}
