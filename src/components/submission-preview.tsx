"use client"

import { useMessages } from "@/lib/i18n/provider"
import { useState, useRef, useEffect, useMemo } from "react"
import { buildSrcdoc } from "@/lib/srcdoc"
import { Dialog, DialogContent, DialogClose } from "@/components/ui/dialog"
import { XIcon, Monitor, Smartphone } from "lucide-react"

const IFRAME_SIZE = {
  mobile: "h-[812px] w-[375px] scale-[0.25]",
  desktop: "h-[800px] w-[1280px] scale-[0.2]",
}

export function SubmissionPreview({ html, css, viewport = "desktop" }: { html: string; css: string; viewport?: string }) {
  const t = useMessages()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<"mobile" | "desktop">(viewport === "mobile" ? "mobile" : "desktop")
  const size = viewport === "mobile" ? IFRAME_SIZE.mobile : IFRAME_SIZE.desktop
  // Memoised: every call builds a fresh nonce, and a changed srcDoc would reload the iframe on each render.
  const doc = useMemo(() => buildSrcdoc(html, css), [html, css])
  const thumbRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [loaded, setLoaded] = useState(false)

  // Mount the thumbnail iframe only once it is near the viewport.
  useEffect(() => {
    const el = thumbRef.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          io.disconnect()
        }
      },
      { rootMargin: "100px" },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <>
      <div
        ref={thumbRef}
        role="button"
        tabIndex={0}
        aria-label={t.expand}
        className="bg-muted focus-visible:ring-ring relative h-32 w-full cursor-zoom-in overflow-hidden rounded-md outline-none focus-visible:ring-2"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true) }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setOpen(true) }
        }}
      >
        {!loaded && <div className="bg-muted-foreground/10 absolute inset-0 motion-safe:animate-pulse" aria-hidden="true" />}
        {visible && (
          <iframe
            srcDoc={doc}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            className={`pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 origin-top ${size}`}
            title={t.preview}
            tabIndex={-1}
          />
        )}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="border-border bg-background flex flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl h-[85vh]">
          <div className="flex items-center justify-between border-b border-border/50 px-3 py-2">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setView("mobile")}
                className={`rounded p-1 ${view === "mobile" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}
                aria-label={t.mobileView}
              >
                <Smartphone className="size-3.5" />
              </button>
              <button
                onClick={() => setView("desktop")}
                className={`rounded p-1 ${view === "desktop" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}
                aria-label={t.desktopView}
              >
                <Monitor className="size-3.5" />
              </button>
            </div>
            <DialogClose className="text-muted-foreground hover:text-foreground rounded p-1 transition-colors">
              <XIcon className="size-4" />
              <span className="sr-only">{t.close}</span>
            </DialogClose>
          </div>
          <div className="flex-1 overflow-auto p-2">
            <iframe
              srcDoc={doc}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              className={view === "mobile" ? "mx-auto h-[812px] w-[375px] border border-border rounded-md" : "h-[800px] w-full"}
              title={t.interactive}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
