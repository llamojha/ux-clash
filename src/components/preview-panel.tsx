"use client"

import { useState, useRef, useEffect, useLayoutEffect } from "react"
import { Monitor, Smartphone } from "lucide-react"
import { sanitizeHtml, sanitizeCss } from "@/lib/sanitize"

type Viewport = "mobile" | "desktop"

const VIEWPORT_WIDTH: Record<Viewport, number> = {
  mobile: 375,
  desktop: 1280,
}

function buildSrcdoc(html: string, css: string) {
  const safe = sanitizeHtml(html)
  const safeCss = sanitizeCss(css)
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://unpkg.com/@tailwindcss/browser@4"><\/script>
<style>${safeCss}</style>
</head>
<body style="background:#fff">${safe}</body>
</html>`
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
          Preview
        </span>
        <button
          onClick={() => setViewport("mobile")}
          className={`focus-visible:ring-ring rounded p-1 outline-none focus-visible:ring-2 ${viewport === "mobile" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}
          aria-label="Vista móvil"
          aria-pressed={viewport === "mobile"}
        >
          <Smartphone className="size-3.5" />
        </button>
        <button
          onClick={() => setViewport("desktop")}
          className={`focus-visible:ring-ring rounded p-1 outline-none focus-visible:ring-2 ${viewport === "desktop" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"}`}
          aria-label="Vista escritorio"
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
            sandbox="allow-scripts"
            className="block border-0 bg-white"
            style={{
              width: logicalW,
              height: logicalH || "100%",
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
            title="Vista previa"
          />
        </div>
      </div>
    </div>
  )
}
