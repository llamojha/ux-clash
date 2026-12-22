"use client"

import { useMessages } from "@/lib/i18n/provider"
import { useState, useRef, useCallback } from "react"
import dynamic from "next/dynamic"

const Editor = dynamic(() => import("@monaco-editor/react").then((m) => m.default), {
  ssr: false,
  loading: function EditorLoading() {
    const t = useMessages()
    return (
    <div className="flex h-full items-center justify-center">
      <p className="text-muted-foreground text-sm">{t.editorLoading}</p>
    </div>
    )
  },
})

type Tab = "html" | "css"

const TAB_CONFIG: Record<Tab, { label: string; language: string; path: string }> = {
  html: { label: "HTML", language: "html", path: "file:///index.html" },
  css: { label: "CSS", language: "css", path: "file:///style.css" },
}

export function CodeEditor({
  defaultHtml = "",
  defaultCss = "",
  onChange,
}: {
  defaultHtml?: string
  defaultCss?: string
  onChange: (code: { html: string; css: string }) => void
}) {
  const t = useMessages()
  const [tab, setTab] = useState<Tab>("html")
  const htmlRef = useRef(defaultHtml)
  const cssRef = useRef(defaultCss)

  const handleChange = useCallback(
    (value: string | undefined) => {
      const v = value ?? ""
      if (tab === "html") htmlRef.current = v
      else cssRef.current = v
      onChange({ html: htmlRef.current, css: cssRef.current })
    },
    [tab, onChange],
  )

  const config = TAB_CONFIG[tab]

  return (
    <div className="flex h-full flex-col">
      <div role="tablist" aria-label={t.files} className="border-border/50 flex items-center gap-1 border-b px-3 py-1.5">
        {(Object.keys(TAB_CONFIG) as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`focus-visible:ring-ring rounded px-2 py-0.5 text-xs font-medium outline-none focus-visible:ring-2 ${
              tab === t
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {TAB_CONFIG[t].label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={config.label} className="min-h-0 flex-1">
        <Editor
          loading={t.editorLoading}
          theme="uxclash"
          beforeMount={(monaco) => {
            monaco.editor.defineTheme("uxclash", {
              base: "vs-dark",
              inherit: true,
              rules: [],
              colors: {
                "editor.background": "#0b0c0e",
                "editorGutter.background": "#0b0c0e",
                "editor.lineHighlightBackground": "#14161a",
                "editorLineNumber.foreground": "#4b5160",
                "editorCursor.foreground": "#4cc26a",
                "editor.selectionBackground": "#4cc26a33",
              },
            })
          }}
          path={config.path}
          defaultLanguage={config.language}
          defaultValue={tab === "html" ? defaultHtml : defaultCss}
          onChange={handleChange}
          options={{
            minimap: { enabled: false },
            fontSize: typeof window !== "undefined" && window.innerWidth < 768 ? 13 : 14,
            wordWrap: "on",
            scrollBeyondLastLine: false,
            padding: { top: 12 },
          }}
        />
      </div>
    </div>
  )
}
