"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { CodeEditor } from "@/components/code-editor"
import { PreviewPanel } from "@/components/preview-panel"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { CountdownTimer, isChallengeEnded } from "@/components/countdown-timer"
import { roomsApi } from "@/components/rooms/rooms-api"
import { RoomTimeAnnouncer } from "@/components/rooms/room-time-announcer"
import { ERROR_COPY, errorKind } from "@/components/rooms/types"
import type { Database } from "@/lib/database.types"

type Challenge = Database["public"]["Tables"]["uxclash_challenges"]["Row"]

/** Class mode: submit goes to the room (no login), drafts are keyed by room code. */
export interface EditorRoom {
  code: string
  /** The player's already-submitted design, used when there is no local draft. */
  initial: { html: string; css: string } | null
}

export function EditorArena({ challenge, room }: { challenge: Challenge; room?: EditorRoom }) {
  const [code, setCode] = useState({
    html: room?.initial?.html ?? challenge.template_html ?? "",
    css: room?.initial?.css ?? challenge.template_css ?? "",
  })
  const draftKey = room ? `uxclash:room:${room.code}` : `uxclash:draft:${challenge.slug}`
  const [editorKey, setEditorKey] = useState(0)
  const [resetOpen, setResetOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [briefOpen, setBriefOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [splitPct, setSplitPct] = useState(50)
  const [mobileTab, setMobileTab] = useState<"code" | "preview">("code")
  const dragging = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)
  // In a room the deadline must flip the UI by itself, not only on the next poll.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!room) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [room])
  const ended = room
    ? challenge.ends_at != null && Date.parse(challenge.ends_at) <= now
    : isChallengeEnded(challenge.ends_at)
  const codeRef = useRef(code)

  const [isDragging, setIsDragging] = useState(false)

  const onDividerDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    dragging.current = true
    setIsDragging(true)
    document.body.style.cursor = "col-resize"
    document.body.style.userSelect = "none"
  }, [])

  const onDividerKey = useCallback((e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2
    const clamp = (n: number) => Math.min(80, Math.max(20, n))
    if (e.key === "ArrowLeft") setSplitPct((p) => clamp(p - step))
    else if (e.key === "ArrowRight") setSplitPct((p) => clamp(p + step))
    else if (e.key === "Home") setSplitPct(20)
    else if (e.key === "End") setSplitPct(80)
    else return
    e.preventDefault()
  }, [])

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragging.current || !containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const pct = ((e.clientX - rect.left) / rect.width) * 100
      setSplitPct(Math.min(80, Math.max(20, pct)))
    }
    const resetBody = () => {
      document.body.style.cursor = ""
      document.body.style.userSelect = ""
    }
    const onUp = () => {
      if (!dragging.current) return
      dragging.current = false
      setIsDragging(false)
      resetBody()
    }
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
    return () => {
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
      resetBody()
    }
  }, [])

  // Restore a saved draft (localStorage is only readable on the client, after hydration).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey)
      if (!raw) return
      const d = JSON.parse(raw)
      if (typeof d?.html !== "string" || typeof d?.css !== "string") return
      // A draft equal to what is already submitted changes nothing.
      codeRef.current = d
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCode(d)
      setEditorKey((k) => k + 1)
    } catch {
      // corrupt or blocked storage: start from the template
    }
  }, [draftKey])

  const saveDraft = useCallback(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify(codeRef.current))
    } catch {
      // storage full or blocked: drafts are best effort
    }
  }, [draftKey])

  const saveTimer = useRef<ReturnType<typeof setTimeout>>(null)
  const handleChange = useCallback(
    (c: { html: string; css: string }) => {
      setCode(c)
      codeRef.current = c
      if (room) setSubmitted(false)
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(saveDraft, 500)
    },
    [saveDraft, room],
  )

  const doReset = useCallback(() => {
    const t = { html: challenge.template_html ?? "", css: challenge.template_css ?? "" }
    if (saveTimer.current) clearTimeout(saveTimer.current)
    try {
      localStorage.removeItem(draftKey)
    } catch {}
    codeRef.current = t
    setCode(t)
    setEditorKey((k) => k + 1)
    setResetOpen(false)
    toast.success("Plantilla restablecida")
  }, [challenge.template_html, challenge.template_css, draftKey])

  const doSubmit = useCallback(async () => {
    setConfirmOpen(false)
    const { html, css } = codeRef.current

    setSubmitting(true)
    try {
      if (room) {
        await roomsApi.submit(room.code, { html, css })
        setSubmitted(true)
        toast.success("Diseño enviado. Puedes mejorarlo y reenviarlo hasta que acabe el tiempo.")
        return
      }
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge_id: challenge.id, html, css }),
      })

      if (res.status === 401) {
        const supabase = createClient()
        supabase.auth.signInWithOAuth({
          provider: "github",
          options: {
            redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(window.location.pathname)}`,
          },
        })
        return
      }

      if (res.status === 403) {
        toast.error("Este reto ya ha finalizado")
        return
      }

      if (res.status === 409) {
        toast.error("Ya enviaste una solución para este reto")
        setSubmitted(true)
        return
      }

      if (!res.ok) {
        toast.error("Algo salió mal. Inténtalo de nuevo.")
        return
      }

      const { id } = await res.json()
      setSubmitted(true)
      try {
        localStorage.removeItem(draftKey)
      } catch {}
      window.location.href = `/submission/${id}`
    } catch (e) {
      toast.error(room ? ERROR_COPY[errorKind(e)] : "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.")
    } finally {
      setSubmitting(false)
    }
  }, [challenge.id, draftKey, room])

  const handleSubmit = useCallback(async () => {
    if (ended) return

    const supabase = createClient()
    const {
      data: { user },
    } = room ? { data: { user: true } } : await supabase.auth.getUser()

    if (!user) {
      supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(window.location.pathname)}`,
        },
      })
      return
    }

    const { html, css } = codeRef.current
    if (!html.trim() && !css.trim()) {
      toast.error("Escribe algo antes de enviar")
      return
    }

    setConfirmOpen(true)
  }, [ended, room])

  // Ctrl/Cmd+S only saves the draft (never submits).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault()
        saveDraft()
        toast.success("Borrador guardado")
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [saveDraft])

  const buttonLabel = ended
    ? room ? "Tiempo agotado" : "Reto finalizado"
    : submitted
      ? "Enviado"
      : submitting
        ? "Enviando…"
        : room ? "Enviar mi diseño" : "Enviar"

  const Chevron = briefOpen ? ChevronUp : ChevronDown

  return (
    <>
      <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      {/* Brief bar */}
      <div className="border-border/50 border-b">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
          <button
            onClick={() => setBriefOpen(!briefOpen)}
            className="text-muted-foreground hover:text-accent flex shrink-0 items-center gap-1.5 transition-colors"
            aria-expanded={briefOpen}
            aria-label="Ver detalles del reto"
          >
            <Chevron className="size-4" />
            <h1 className="text-foreground text-sm font-semibold">
              {challenge.title}
            </h1>
          </button>
          <Badge variant="outline" className="shrink-0 text-xs">
            {challenge.viewport === "mobile" ? "Móvil" : challenge.viewport === "desktop" ? "Escritorio" : "Ambos"}
          </Badge>
          <Badge variant="secondary" className="shrink-0 text-xs">
            {room ? "Clase" : challenge.type === "daily" ? "Diario" : "Semanal"}
          </Badge>
          {challenge.ends_at && (
            <CountdownTimer endsAt={challenge.ends_at} />
          )}
          {room && challenge.ends_at && <RoomTimeAnnouncer endsAt={challenge.ends_at} />}
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground ml-auto shrink-0"
            onClick={() => setResetOpen(true)}
            disabled={(submitted && !room) || ended}
          >
            <RotateCcw className="size-3.5" />
            <span className="hidden sm:inline">Restablecer plantilla</span>
            <span className="sr-only sm:hidden">Restablecer plantilla</span>
          </Button>
          <Button
            size="sm"
            className="hidden shrink-0 md:inline-flex"
            onClick={handleSubmit}
            disabled={submitting || submitted || ended}
          >
            {buttonLabel}
          </Button>
        </div>

        {/* Expanded brief */}
        {briefOpen && (
          <div className="border-border/50 bg-muted/30 grid max-h-[40dvh] gap-4 overflow-auto border-t px-4 py-3 sm:grid-cols-3">
            <div>
              <h2 className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                Escenario
              </h2>
              <p className="text-sm leading-relaxed">{challenge.scenario}</p>
            </div>
            <div>
              <h2 className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                Objetivo
              </h2>
              <p className="text-sm leading-relaxed">{challenge.objective}</p>
            </div>
            {challenge.constraints && (
              <div>
                <h2 className="text-muted-foreground mb-1 text-xs font-semibold uppercase tracking-wide">
                  Restricciones
                </h2>
                <p className="text-sm leading-relaxed">
                  {challenge.constraints}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mobile: one pane at a time */}
      <div className="border-border/50 border-b px-3 py-2 md:hidden">
        <div role="tablist" aria-label="Panel" className="bg-muted grid grid-cols-2 gap-1 rounded-md p-1">
          {(["code", "preview"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={mobileTab === t}
              onClick={() => setMobileTab(t)}
              className={`focus-visible:ring-ring rounded px-3 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 ${
                mobileTab === t ? "bg-accent text-accent-foreground" : "text-muted-foreground"
              }`}
            >
              {t === "code" ? "Código" : "Vista previa"}
            </button>
          ))}
        </div>
        <p className="text-muted-foreground mt-1.5 text-center text-xs">
          Funciona en móvil, pero se edita mejor en escritorio.
        </p>
      </div>

      {/* Editor + Preview */}
      <div ref={containerRef} className={`flex min-h-0 flex-1${isDragging ? " [&>*]:pointer-events-none" : ""}`}>
        <div
          className={`${mobileTab === "code" ? "block" : "hidden"} w-full min-w-0 overflow-hidden md:block md:w-[var(--split)]`}
          style={{ "--split": `${splitPct}%` } as React.CSSProperties}
        >
          <CodeEditor
            key={editorKey}
            defaultHtml={code.html}
            defaultCss={code.css}
            onChange={handleChange}
          />
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Redimensionar editor y vista previa"
          aria-valuemin={20}
          aria-valuemax={80}
          aria-valuenow={Math.round(splitPct)}
          tabIndex={0}
          onMouseDown={onDividerDown}
          onKeyDown={onDividerKey}
          className="border-border/50 hover:bg-accent/50 focus-visible:ring-ring group relative w-1.5 shrink-0 cursor-col-resize border-x outline-none transition-colors focus-visible:ring-2"
        >
          <div className="bg-muted-foreground/40 group-hover:bg-accent-foreground/60 absolute top-1/2 left-1/2 h-8 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full" />
        </div>
        <div className={`${mobileTab === "preview" ? "block" : "hidden"} w-full min-w-0 flex-1 md:block`}>
          <PreviewPanel
            html={code.html}
            css={code.css}
            defaultViewport={challenge.viewport}
          />
        </div>
      </div>

      {/* Mobile sticky submit */}
      <div className="border-border/50 bg-background flex items-center gap-3 border-t px-4 py-2 md:hidden">
        {challenge.ends_at && <CountdownTimer endsAt={challenge.ends_at} />}
        <Button
          className="ml-auto"
          onClick={handleSubmit}
          disabled={submitting || submitted || ended}
        >
          {buttonLabel}
        </Button>
      </div>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Restablecer la plantilla?</AlertDialogTitle>
            <AlertDialogDescription>
              Perderás tu código actual y volverás al punto de partida del reto.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doReset}>Restablecer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Enviar tu solución?</AlertDialogTitle>
            <AlertDialogDescription>
              {room
                ? "Podrás volver a enviar una versión mejor hasta que se acabe el tiempo."
                : "Una vez enviada, no podrás editarla. Asegúrate de que estás conforme con tu diseño antes de continuar."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={doSubmit}>Enviar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </>
  )
}
