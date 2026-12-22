"use client"

import { useMessages } from "@/lib/i18n/provider"
import { useState, useRef, useEffect, useLayoutEffect } from "react"
import { Monitor, Smartphone } from "lucide-react"
import { buildSrcdoc } from "@/lib/srcdoc"

type Viewport = "mobile" | "desktop"

const VIEWPORT_WIDTH: Record<Viewport, number> = {
  mobile: 375,
  desktop: 1280,
}

export function PreviewPanel({
  html,
  css,
  defaultViewport,
}: {
  html: string
  css: string
  defaultViewport: "mobile" | "desktop" | "both"
}) {
  const t = useMessages()
  const [viewport, setViewport] = useState<Viewport>(
    defaultViewport === "both" ? "desktop" : defaultViewport,
  )
  const [debouncedDoc, setDebouncedDoc] = useState(() => buildSrcdoc(html, css))
  const timer = useRef<ReturnType<typeof setTimeout>>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState({ w: 0, h: 0 })

  // Track the stage size so the fixed-width iframe can be scaled to fit.
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setStage({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const logicalW = VIEWPORT_WIDTH[viewport]
  const scale = stage.w > 0 ? Math.min(1, stage.w / logicalW) : 1
  const logicalH = stage.h > 0 ? stage.h / scale : 0

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setDebouncedDoc(buildSrcdoc(html, css)), 300)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [html, css])

  return (
    <div className="flex h-full flex-col">
      <div className="border-border/50 flex items-center gap-1 border-b px-3 py-1.5">
        <span className="text-muted-foreground mr-auto text-xs font-medium">
          {t.preview}
        </span>
        <button
          onClick={() => setViewport("mobile")}
          className={`focus-visible:ring-ring rounded p-1 outline-none focus-visible:ring-2 ${viewport === "mobile" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}
          aria-label={t.mobileView}
          aria-pressed={viewport === "mobile"}
        >
          <Smartphone className="size-3.5" />
        </button>
        <button
          onClick={() => setViewport("desktop")}
          className={`focus-visible:ring-ring rounded p-1 outline-none focus-visible:ring-2 ${viewport === "desktop" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}
          aria-label={t.desktopView}
          aria-pressed={viewport === "desktop"}
        >
          <Monitor className="size-3.5" />
        </button>
      </div>
      <div ref={stageRef} className="min-h-0 flex-1 overflow-hidden bg-neutral-800">
        <div
          className="mx-auto"
          style={{ width: logicalW * scale, height: stage.h }}
        >
          <iframe
            srcDoc={debouncedDoc}
            suppressHydrationWarning /* nonce differs between SSR and client; the document is self-consistent */
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            className="block border-0 bg-white"
            style={{
              width: logicalW,
              height: logicalH || "100%",
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
            title={t.preview}
          />
        </div>
      </div>
    </div>
  )
}
